<?php

namespace App\Models;

use App\Enums\Platform;
use Carbon\CarbonImmutable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\AsEnumCollection;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Converse\Models\Thread;
use Laravel\Passport\Contracts\OAuthenticatable;
use Laravel\Passport\HasApiTokens;
use Laravel\Passport\RefreshToken;
use Laravel\Passport\Token;

/**
 * @property int $id
 * @property string|null $name
 * @property int $github_id
 * @property string $avatar
 * @property string $timezone
 * @property \Illuminate\Support\Collection<int, Platform>|null $deliver_to
 * @property string|null $digest_at
 * @property Carbon|null $digest_sent_on
 * @property Carbon|null $tips_hidden_at
 * @property int $tips_tour_step
 * @property Carbon|null $welcomed_at
 * @property Carbon|null $channels_introduced_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'github_id', 'avatar', 'timezone', 'deliver_to', 'digest_at', 'digest_sent_on', 'tips_hidden_at', 'tips_tour_step', 'welcomed_at', 'channels_introduced_at'])]
#[Hidden(['github_id', 'remember_token'])]
class User extends Authenticatable implements OAuthenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The most to-dos a user may keep open at once.
     */
    public const int MAX_OPEN_TODOS = 100;

    /**
     * The time of the daily digest, in the user's timezone, until they pick another.
     */
    public const string DEFAULT_DIGEST_AT = '09:00';

    /**
     * The GitHub ID of nunomaduro, the only account that can start over in one click.
     */
    public const int START_OVER_GITHUB_ID = 5457236;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'digest_at' => self::DEFAULT_DIGEST_AT,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'github_id' => 'integer',
            'deliver_to' => AsEnumCollection::of(Platform::class),
            'digest_sent_on' => 'date',
            'tips_hidden_at' => 'datetime',
            'tips_tour_step' => 'integer',
            'welcomed_at' => 'datetime',
            'channels_introduced_at' => 'datetime',
        ];
    }

    /**
     * Find the user of the GitHub account, or create one.
     *
     * The user is known by the GitHub account's numeric ID, which never changes,
     * so Later never stores the login. The name comes from GitHub when the user
     * has none, and stays empty when the GitHub account has no name either.
     */
    public static function fromGitHub(int $githubId, ?string $name, ?string $avatar): self
    {
        $user = static::firstOrNew(['github_id' => $githubId]);

        if (blank($user->name)) {
            $user->name = $name;
        }

        $user->fill(['avatar' => $avatar])->save();

        return $user;
    }

    /**
     * Get the user's GitHub photo: the one stored at sign-in, or the public one for their GitHub ID.
     *
     * @return Attribute<string, string|null>
     */
    protected function avatar(): Attribute
    {
        return Attribute::get(fn (?string $value) => $value ?? "https://avatars.githubusercontent.com/u/{$this->github_id}");
    }

    /**
     * Get the name to call the user by in prompts, even when they have none.
     */
    public function displayName(): string
    {
        return $this->name ?? 'this person';
    }

    /**
     * Get the chat accounts the user connected.
     *
     * @return HasMany<ConnectedAccount, $this>
     */
    public function connectedAccounts(): HasMany
    {
        return $this->hasMany(ConnectedAccount::class);
    }

    /**
     * Get every channel Later works in, and whether the user is connected there. GitHub is, once the Later GitHub App is installed on a repository they can see, and lists where.
     *
     * @return list<array{platform: string, label: string, connected: bool, url: string|null, repositories: list<string>}>
     */
    public function channels(): array
    {
        $connected = $this->connectedAccounts()->pluck('platform');
        $repositories = $this->githubRepositories();
        $telegramBot = config('converse.connections.telegram.bot_username');

        $urls = [
            Platform::GitHub->value => config('services.later.github_install_url'),
            Platform::Slack->value => filled(config('services.slack.client_id')) ? route('slack-installation.create') : null,
            Platform::Telegram->value => filled($telegramBot) ? "https://t.me/{$telegramBot}?start={$this->telegramStartToken()}" : null,
        ];

        return array_map(fn (Platform $platform) => [
            'platform' => $platform->value,
            'label' => $platform->label(),
            'connected' => $platform === Platform::GitHub ? $repositories !== null : $connected->contains($platform),
            'url' => $urls[$platform->value] ?: null,
            'repositories' => $platform === Platform::GitHub ? $repositories ?? [] : [],
        ], [Platform::GitHub, Platform::Slack, Platform::Telegram]);
    }

    /**
     * Get the token the Telegram link starts the bot with, so tapping Start connects the Telegram account to the user.
     *
     * Telegram allows up to 64 letters, digits, dashes and underscores, so the token is signed rather than encrypted.
     * It expires on the hour, one to two hours from now, so the link stays the same while the page polls for channels.
     */
    public function telegramStartToken(): string
    {
        $expires = now()->addHours(2)->startOfHour()->getTimestamp();

        return "{$this->id}_{$expires}_".static::telegramStartSignature($this->id, $expires);
    }

    /**
     * Find the user of a Telegram start token, unless it expired or was tampered with.
     */
    public static function fromTelegramStartToken(string $token): ?self
    {
        if (preg_match('/^(\d+)_(\d+)_([a-f0-9]{32})$/', $token, $matches) !== 1) {
            return null;
        }

        [, $id, $expires, $signature] = $matches;

        if ((int) $expires < now()->getTimestamp() || ! hash_equals(static::telegramStartSignature((int) $id, (int) $expires), $signature)) {
            return null;
        }

        return static::find((int) $id);
    }

    /**
     * Sign the user and the expiry of a Telegram start token.
     */
    protected static function telegramStartSignature(int $id, int $expires): string
    {
        return substr(hash_hmac('sha256', "telegram-start:{$id}:{$expires}", (string) config('app.key')), 0, 32);
    }

    /**
     * Get where the Later GitHub App answers the user: each repository, or every repository of an account. Null when it is installed nowhere they can see.
     *
     * @return list<string>|null
     */
    public function githubRepositories(): ?array
    {
        $installations = GitHubInstallation::forUser($this)->orderBy('account_login')->get();

        if ($installations->isEmpty()) {
            return null;
        }

        return array_values($installations
            ->flatMap(fn (GitHubInstallation $installation) => $installation->coversAllRepositories()
                ? ["Every repository of {$installation->account_login}"]
                : $installation->repositories ?? [])
            ->all());
    }

    /**
     * Determine if the Later GitHub App is installed on the user's account, or somewhere they installed it.
     */
    public function hasGitHubInstallation(): bool
    {
        return GitHubInstallation::forUser($this)->exists();
    }

    /**
     * Get the to-dos the user saved.
     *
     * @return HasMany<Todo, $this>
     */
    public function todos(): HasMany
    {
        return $this->hasMany(Todo::class);
    }

    /**
     * Get the current time in the user's timezone.
     */
    public function localNow(): CarbonImmutable
    {
        return CarbonImmutable::now($this->timezone);
    }

    /**
     * Get the latest time a to-do can be due: the last minute of the last day ahead, in the user's timezone.
     */
    public function latestDueAt(): CarbonImmutable
    {
        return $this->localNow()->addDays(Todo::MAX_DAYS_AHEAD)->endOfDay();
    }

    /**
     * Get what Later tells the agent when a time is further out than a to-do can be.
     */
    public function tooFarAheadMessage(): string
    {
        return 'Later can only remind the person up to '.Todo::MAX_DAYS_AHEAD.' days ahead, until '.$this->latestDueAt()->format('l, Y-m-d H:i').'. Save nothing, tell them, and offer a time before then or someday.';
    }

    /**
     * Get the chat accounts the user's to-dos are delivered to.
     *
     * @return Collection<int, ConnectedAccount>
     */
    public function deliveryAccounts(): Collection
    {
        if ($this->deliver_to === null || $this->deliver_to->isEmpty()) {
            return new Collection;
        }

        return $this->connectedAccounts()->whereIn('platform', $this->deliver_to)->get();
    }

    /**
     * Get the names of the platforms of the given accounts, such as "Slack and Telegram".
     *
     * @param  Collection<int, ConnectedAccount>  $accounts
     */
    public static function platformNames(Collection $accounts): string
    {
        return $accounts->map(fn (ConnectedAccount $account) => $account->platform->label())->join(', ', ' and ');
    }

    /**
     * Prompt the agent to send the user's daily digest now, without waiting for its time.
     *
     * Returns the chat accounts it goes to, none when the user has nowhere to deliver it.
     *
     * @return Collection<int, ConnectedAccount>
     */
    public function sendDigestNow(): Collection
    {
        $accounts = $this->deliveryAccounts();

        $accounts->each(fn (ConnectedAccount $account) => $account->directMessageThread()->prompt(
            "Send {$this->displayName()} their daily digest now: what is due today and what waits on someone. When nothing is due, say so in one line.",
            key: "digest:{$this->id}:{$account->platform->value}:now:".now()->timestamp,
        ));

        return $accounts;
    }

    /**
     * Get the AI apps, such as Claude or ChatGPT, that may use Later's MCP server for the user: one per OAuth client with an access token that still works, or a refresh token that can get a new one.
     *
     * @return list<array{id: string, name: string, connected_at: string}>
     */
    public function aiApps(): array
    {
        return array_values($this->tokens()
            ->with('client')
            ->where('revoked', false)
            ->where(fn ($query) => $query
                ->where('expires_at', '>', now())
                ->orWhereHas('refreshToken', fn ($query) => $query->where('revoked', false)->where('expires_at', '>', now())))
            ->oldest()
            ->get()
            ->unique('client_id')
            ->map(fn (Token $token) => [
                'id' => $token->client_id,
                'name' => $token->client->name,
                'connected_at' => $token->created_at->setTimezone($this->timezone)->format('Y-m-d H:i'),
            ])
            ->all());
    }

    /**
     * Stop AI apps from using Later for the user: the one OAuth client given, or every one. Their access and refresh tokens are revoked.
     */
    public function disconnectAiApps(?string $clientId = null): void
    {
        $tokens = $this->tokens()->when($clientId, fn ($query, string $clientId) => $query->where('client_id', $clientId));

        RefreshToken::query()->whereIn('access_token_id', $tokens->clone()->select('id'))->update(['revoked' => true]);

        $tokens->update(['revoked' => true]);
    }

    /**
     * Determine if the user can delete their account and sign in again as a new account, in one click.
     */
    public function canStartOver(): bool
    {
        return $this->github_id === self::START_OVER_GITHUB_ID;
    }

    /**
     * Delete the account, with its to-dos, attachments, conversations and the access of the AI apps it connected.
     */
    public function deleteAccount(): void
    {
        Storage::disk(Todo::attachmentDisk())->deleteDirectory("todos/{$this->id}");

        $this->forgetConversations();

        $this->disconnectAiApps();

        $this->delete();
    }

    /**
     * Forget everything about the user, their to-dos, files, conversations and settings, but keep the account and its connected channels. Later then welcomes them again, like a new account.
     */
    public function startFresh(): void
    {
        DB::transaction(function (): void {
            $this->forgetConversations();

            $this->todos()->delete();

            $this->update([
                'timezone' => 'UTC',
                'deliver_to' => null,
                'digest_at' => self::DEFAULT_DIGEST_AT,
                'digest_sent_on' => null,
                'tips_hidden_at' => null,
                'tips_tour_step' => 0,
                'welcomed_at' => null,
                'channels_introduced_at' => null,
            ]);
        });

        Storage::disk(Todo::attachmentDisk())->deleteDirectory("todos/{$this->id}");
    }

    /**
     * Forget every conversation the user had with Later, and the web chat they had it in.
     *
     * The conversations point at the user by a morph, not a foreign key, so deleting the user leaves them behind.
     */
    public function forgetConversations(): void
    {
        DB::transaction(function (): void {
            $conversations = DB::table(config('ai.conversations.tables.conversations', 'agent_conversations'))
                ->where('participant_type', $this->getMorphClass())
                ->where('participant_id', $this->id);

            $conversationIds = $conversations->pluck('id');

            DB::table(config('ai.conversations.tables.messages', 'agent_conversation_messages'))
                ->whereIn('conversation_id', $conversationIds)
                ->delete();

            $conversations->delete();

            Thread::query()
                ->where('bot', 'later')
                ->where('connection', 'web')
                ->where('channel', $this->getMorphClass().':'.$this->id)
                ->delete();

            Thread::query()
                ->whereIn('agent_conversation_id', $conversationIds)
                ->update(['agent_conversation_id' => null]);
        });
    }

    /**
     * Determine if the user may save another to-do.
     */
    public function canSaveMoreTodos(): bool
    {
        return $this->todos()->whereNull('completed_at')->count() < self::MAX_OPEN_TODOS;
    }
}
