<?php

namespace App\Models;

use App\Bots\Drivers\InstallationAwareGithubDriver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Laravel\Converse\Facades\Converse;

use function Illuminate\Support\defer;

/**
 * An account on GitHub, a person or an organization, that installed the Later GitHub App.
 *
 * @property int $id
 * @property int $installation_id
 * @property int $account_id
 * @property string $account_login
 * @property string $account_type
 * @property int|null $installed_by_github_id
 * @property string $repository_selection
 * @property list<string>|null $repositories
 * @property string|null $html_url
 * @property Carbon|null $suspended_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Table('github_installations')]
#[Fillable(['installation_id', 'account_id', 'account_login', 'account_type', 'installed_by_github_id', 'repository_selection', 'repositories', 'html_url', 'suspended_at'])]
class GitHubInstallation extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'repositories' => 'array',
            'suspended_at' => 'datetime',
        ];
    }

    /**
     * Get the installations the user can see: the ones on their own account, and the ones they installed.
     *
     * @return Builder<static>
     */
    public static function forUser(User $user): Builder
    {
        return static::query()->where(fn (Builder $query) => $query
            ->where('account_id', $user->github_id)
            ->orWhere('installed_by_github_id', $user->github_id));
    }

    /**
     * Ask GitHub where the Later GitHub App is installed, at most once every few minutes, for installs Later missed.
     *
     * It calls GitHub once or twice per installation, so it runs after the response is sent, never while someone waits.
     */
    public static function sync(): void
    {
        $driver = Converse::connection('github');

        if ($driver instanceof InstallationAwareGithubDriver && Cache::add('github:sync-installations', true, now()->addMinutes(5))) {
            defer(fn () => rescue(fn () => $driver->refreshInstallations()));
        }
    }

    /**
     * Save an installation as GitHub describes it, with its repositories when only some were picked.
     *
     * @param  array<string, mixed>  $installation
     * @param  list<string>|null  $repositories
     */
    public static function record(array $installation, ?array $repositories, ?int $installedBy = null): self
    {
        $record = static::query()->firstOrNew(['installation_id' => $installation['id']]);

        $record->fill([
            'account_id' => data_get($installation, 'account.id'),
            'account_login' => data_get($installation, 'account.login'),
            'account_type' => data_get($installation, 'account.type', 'User'),
            'repository_selection' => data_get($installation, 'repository_selection', 'selected'),
            'repositories' => data_get($installation, 'repository_selection') === 'all' ? null : $repositories,
            'html_url' => data_get($installation, 'html_url'),
            'suspended_at' => data_get($installation, 'suspended_at'),
        ]);

        $record->installed_by_github_id ??= $installedBy;

        $record->save();

        return $record;
    }

    /**
     * Determine if Later can answer in every repository of the account.
     */
    public function coversAllRepositories(): bool
    {
        return $this->repository_selection === 'all';
    }
}
