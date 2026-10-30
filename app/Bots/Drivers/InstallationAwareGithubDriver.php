<?php

namespace App\Bots\Drivers;

use App\Models\GitHubInstallation;
use Laravel\Converse\Drivers\Github\GithubDriver;
use Laravel\Converse\Exceptions\DriverRequestException;

/**
 * The GitHub driver that keeps track of where the Later GitHub App is installed.
 *
 * GitHub tells the app when an account installs it, removes it, or picks other
 * repositories. The driver saves each change as a GitHub installation, so Later
 * knows the repositories it can answer in, and who installed it there.
 */
class InstallationAwareGithubDriver extends GithubDriver
{
    /**
     * @param  array<string, mixed>  $payload
     * @return iterable<int, mixed>
     */
    public function events(array $payload): iterable
    {
        if (is_string($payload['payload'] ?? null)) {
            $payload = (array) json_decode($payload['payload'], true);
        }

        if (isset($payload['installation']['account'], $payload['action']) && ! isset($payload['repository'])) {
            $this->recordInstallationEvent($payload);

            return [];
        }

        return parent::events($payload);
    }

    /**
     * Save what an "installation" or "installation_repositories" event changed.
     *
     * @param  array<string, mixed>  $payload
     */
    protected function recordInstallationEvent(array $payload): void
    {
        $installation = (array) $payload['installation'];

        if ($payload['action'] === 'deleted') {
            GitHubInstallation::query()->where('installation_id', $installation['id'])->delete();

            return;
        }

        $repositories = GitHubInstallation::query()->firstWhere('installation_id', $installation['id'])->repositories ?? [];

        if (isset($payload['repositories'])) {
            $repositories = $this->fullNames((array) $payload['repositories']);
        }

        if (isset($payload['repositories_added']) || isset($payload['repositories_removed'])) {
            $repositories = array_values(array_diff(
                array_unique([...$repositories, ...$this->fullNames((array) ($payload['repositories_added'] ?? []))]),
                $this->fullNames((array) ($payload['repositories_removed'] ?? [])),
            ));
        }

        if (isset($payload['repository_selection'])) {
            $installation['repository_selection'] = $payload['repository_selection'];
        }

        sort($repositories);

        GitHubInstallation::record($installation, $repositories, data_get($payload, 'sender.id'));
    }

    /**
     * Fetch an installation from GitHub and save it, or forget it when GitHub no longer has it.
     */
    public function refreshInstallation(int $installationId, ?int $installedBy = null): ?GitHubInstallation
    {
        try {
            $installation = (array) $this->sendAsApp('GET', "app/installations/{$installationId}")->json();
        } catch (DriverRequestException $driverRequestException) {
            if ($driverRequestException->response()->status() !== 404) {
                throw $driverRequestException;
            }

            GitHubInstallation::query()->where('installation_id', $installationId)->delete();

            return null;
        }

        $repositories = ($installation['repository_selection'] ?? null) === 'all'
            ? null
            : $this->installationRepositories($installationId);

        return GitHubInstallation::record($installation, $repositories, $installedBy);
    }

    /**
     * Fetch every installation of the app from GitHub and save them, forgetting the ones that are gone.
     *
     * @return list<GitHubInstallation>
     */
    public function refreshInstallations(): array
    {
        $installations = [];

        for ($page = 1; ; $page++) {
            $batch = (array) $this->sendAsApp('GET', 'app/installations', ['per_page' => static::PER_PAGE, 'page' => $page])->json();

            foreach ($batch as $installation) {
                $installations[] = GitHubInstallation::record(
                    $installation,
                    ($installation['repository_selection'] ?? null) === 'all' ? null : $this->installationRepositories((int) $installation['id']),
                );
            }

            if (count($batch) < static::PER_PAGE) {
                break;
            }
        }

        GitHubInstallation::query()
            ->whereNotIn('installation_id', array_map(fn (GitHubInstallation $installation) => $installation->installation_id, $installations))
            ->delete();

        return $installations;
    }

    /**
     * Get the full names of the repositories an installation was given, such as "laravel/framework".
     *
     * @return list<string>
     */
    protected function installationRepositories(int $installationId): array
    {
        $token = (string) $this->sendAsApp('POST', "app/installations/{$installationId}/access_tokens")->json('token', '');
        $repositories = [];

        for ($page = 1; ; $page++) {
            $batch = (array) $this->request('GET', 'installation/repositories', ['per_page' => static::PER_PAGE, 'page' => $page], $token)->json('repositories', []);

            $repositories = [...$repositories, ...$this->fullNames($batch)];

            if (count($batch) < static::PER_PAGE) {
                break;
            }
        }

        sort($repositories);

        return $repositories;
    }

    /**
     * Get the full names of the given repositories.
     *
     * @param  array<int, mixed>  $repositories
     * @return list<string>
     */
    protected function fullNames(array $repositories): array
    {
        return array_values(array_filter(array_map(fn (mixed $repository) => data_get($repository, 'full_name'), $repositories), 'is_string'));
    }
}
