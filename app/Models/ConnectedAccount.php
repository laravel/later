<?php

namespace App\Models;

use App\Enums\Platform;
use App\Support\GitHubUsers;
use Database\Factories\ConnectedAccountFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;
use Laravel\Converse\User as ConverseUser;

/**
 * @property int $id
 * @property int $user_id
 * @property Platform $platform
 * @property string $platform_user_id
 * @property string|null $name
 * @property string|null $direct_message_channel
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['user_id', 'platform', 'platform_user_id', 'name', 'direct_message_channel'])]
class ConnectedAccount extends Model
{
    /** @use HasFactory<ConnectedAccountFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'platform' => Platform::class,
        ];
    }

    /**
     * Get the user who owns the account.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Find the user who sent a message in the given thread.
     *
     * Scheduled and prompted turns have an anonymous sender, so their user is the
     * owner of the direct message the turn runs in. GitHub identifies people by
     * login, which can be renamed and claimed, so the user is found by the
     * numeric ID of the GitHub account that owns the login right now.
     */
    public static function userFor(Thread $thread, ConverseUser $sender): ?User
    {
        $platform = Platform::fromConnection($thread->connection());

        if ($platform === null) {
            return null;
        }

        if ($platform === Platform::GitHub) {
            $githubId = $sender->isAnonymous() ? null : GitHubUsers::idFor($sender->id());

            return $githubId === null ? null : User::query()->firstWhere('github_id', $githubId);
        }

        if ($sender->isAnonymous()) {
            return static::query()
                ->with('user')
                ->where('platform', $platform)
                ->where('direct_message_channel', $thread->channel()->id())
                ->first()
                ?->user;
        }

        return static::query()
            ->with('user')
            ->where('platform', $platform)
            ->where('platform_user_id', $sender->id())
            ->first()
            ?->user;
    }

    /**
     * Connect the chat account to the user, taking it from whoever had it before, and say hello there.
     */
    public static function connect(User $user, Platform $platform, string $platformUserId, ?string $name): static
    {
        $account = static::query()->updateOrCreate(
            ['platform' => $platform, 'platform_user_id' => $platformUserId],
            ['user_id' => $user->id, 'name' => $name],
        );

        rescue(fn () => $account->sayHello());

        return $account;
    }

    /**
     * Open the direct message with the account, and remember its channel for prompted turns.
     */
    public function directMessageThread(): Thread
    {
        $thread = Converse::bot('later')->directMessage($this->platform->connection(), $this->platform_user_id);

        $this->rememberDirectMessageChannel($thread->channel()->id());

        return $thread;
    }

    /**
     * Prompt the agent to say hello in the direct message, right after the account is connected.
     */
    public function sayHello(): void
    {
        $this->directMessageThread()->prompt(
            "{$this->user->displayName()} just connected their {$this->platform->label()} to Later. Say hey in a direct message, by first name. "
            .'In one or two short lines, tell them they can send things here to save for later, such as "Call mom tomorrow at 6pm", and that due to-dos will reach them here.',
            key: "hello:{$this->id}:".now()->timestamp,
        );
    }

    /**
     * Remember the channel of the direct message with the account.
     */
    public function rememberDirectMessageChannel(string $channel): void
    {
        if ($this->direct_message_channel !== $channel) {
            $this->update(['direct_message_channel' => $channel]);
        }
    }
}
