<?php

namespace App\Models;

use App\Enums\Column;
use App\Enums\Platform;
use App\Enums\Snooze;
use App\Enums\TodoEventType;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\TodoFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Thread;

/**
 * @property int $id
 * @property int $user_id
 * @property string $title
 * @property string|null $notes
 * @property Carbon|null $due_at
 * @property bool $unless_replied
 * @property Platform|null $source_platform
 * @property string|null $source_thread
 * @property string|null $source_user_id
 * @property string|null $source_url
 * @property string|null $attachment_path
 * @property string|null $attachment_name
 * @property string|null $attachment_mime_type
 * @property string|null $summary
 * @property Carbon|null $delivered_at
 * @property Carbon|null $completed_at
 * @property string|null $completed_reason
 * @property Carbon $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'title',
    'notes',
    'due_at',
    'unless_replied',
    'source_platform',
    'source_thread',
    'source_user_id',
    'source_url',
    'attachment_path',
    'attachment_name',
    'attachment_mime_type',
    'summary',
    'delivered_at',
    'completed_at',
    'completed_reason',
])]
class Todo extends Model
{
    /** @use HasFactory<TodoFactory> */
    use HasFactory;

    /**
     * Get the disk that stores the attachments of todos: the app's default disk, such as a Laravel Cloud bucket.
     * Attachments are only ever served through the app, so the disk must stay private.
     */
    public static function attachmentDisk(): string
    {
        return config()->string('filesystems.default');
    }

    /**
     * The most messages of the source thread that are read at once.
     */
    public const int MAX_THREAD_MESSAGES = 50;

    /**
     * The most events of the history that your day shows per to-do.
     */
    public const int MAX_HISTORY = 6;

    /**
     * How many days after today a to-do can be due, until midnight of the last one.
     */
    public const int MAX_DAYS_AHEAD = 7;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'due_at' => 'datetime',
            'unless_replied' => 'boolean',
            'source_platform' => Platform::class,
            'delivered_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    /**
     * Bootstrap the model and its traits.
     */
    protected static function booted(): void
    {
        static::created(function (Todo $todo) {
            $todo->record(TodoEventType::Saved, $todo->source_platform === null
                ? 'Saved on Later'
                : "Saved from {$todo->source_platform->label()}");
        });

        static::deleted(function (Todo $todo) {
            if ($todo->attachment_path !== null) {
                Storage::disk(self::attachmentDisk())->delete($todo->attachment_path);
            }
        });
    }

    /**
     * Get the user who saved the to-do.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get what happened to the to-do, such as its deliveries and the approvals of tools on it.
     *
     * @return HasMany<TodoEvent, $this>
     */
    public function history(): HasMany
    {
        return $this->hasMany(TodoEvent::class);
    }

    /**
     * Record a moment in the history of the to-do.
     */
    public function record(TodoEventType $type, string $summary): void
    {
        $this->history()->create([
            'type' => $type,
            'summary' => $summary,
        ]);
    }

    /**
     * Scope the query to the open to-dos that are due, including snoozed ones that were delivered before.
     *
     * @param  Builder<Todo>  $query
     */
    #[Scope]
    protected function due(Builder $query): void
    {
        $query->whereNull('completed_at')
            ->whereNotNull('due_at')
            ->where('due_at', '<=', now())
            ->where(fn (Builder $query) => $query->whereNull('delivered_at')->orWhereColumn('delivered_at', '<', 'due_at'));
    }

    /**
     * Scope the query to the open to-dos.
     *
     * @param  Builder<Todo>  $query
     */
    #[Scope]
    protected function open(Builder $query): void
    {
        $query->whereNull('completed_at');
    }

    public function isDue(): bool
    {
        return $this->completed_at === null
            && $this->due_at !== null
            && $this->due_at->lte(now())
            && ($this->delivered_at === null || $this->delivered_at->lt($this->due_at));
    }

    public function column(): Column
    {
        return Column::for($this, $this->user->timezone);
    }

    /**
     * Move the to-do to the given tab of your day, which changes its time.
     *
     * Today keeps a time that is already today, and a finished to-do opened again
     * keeps its time even when that day has passed, so it shows as late. Otherwise
     * Today means 17:00 today, or in an hour once that has passed, but never past
     * midnight. Someday keeps a time that is after today, and clears any other.
     */
    public function moveTo(Column $column): void
    {
        $now = $this->user->localNow();
        $wasOpen = $this->completed_at === null;

        $this->fill(match ($column) {
            Column::Today => [
                'due_at' => match (true) {
                    ! $wasOpen && $this->due_at?->lte($now->endOfDay()) => $this->due_at,
                    $this->due_at?->setTimezone($now->timezone)->isSameDay($now) => $this->due_at,
                    $now->setTime(17, 0)->isPast() => $now->addHour()->min($now->endOfDay())->utc(),
                    default => $now->setTime(17, 0)->utc(),
                },
                'completed_at' => null,
                'completed_reason' => null,
            ],
            Column::Someday => [
                'due_at' => $this->due_at?->gt($now->endOfDay()) ? $this->due_at : null,
                'completed_at' => null,
                'completed_reason' => null,
            ],
            Column::Shipped => [
                'completed_at' => $this->completed_at ?? now(),
                'completed_reason' => $this->completed_reason,
            ],
        })->save();

        if ($column === Column::Shipped && $wasOpen) {
            $this->record(TodoEventType::Completed, 'Marked done in your day');
        }
    }

    /**
     * Remind the user again later.
     */
    public function snooze(Snooze $snooze): void
    {
        $this->dueAt($snooze->dueAt($this->user->timezone));

        $this->record(TodoEventType::Snoozed, 'Snoozed to '.$this->due_at->setTimezone($this->user->timezone)->format('D H:i'));
    }

    /**
     * Reschedule the to-do, or move it to someday without a time.
     */
    public function dueAt(?CarbonImmutable $dueAt): void
    {
        $this->update([
            'due_at' => $dueAt?->utc(),
            'completed_at' => null,
            'completed_reason' => null,
        ]);
    }

    /**
     * Choose whether the to-do is skipped when someone replies in its thread first.
     * Such a to-do needs a time to check at, so it gets tomorrow 09:00 when it has none.
     */
    public function waitForReplies(bool $waits): void
    {
        $waits = $waits && $this->source_thread !== null;

        $this->update([
            'unless_replied' => $waits,
            'due_at' => $waits && $this->due_at === null
                ? Snooze::Tomorrow->dueAt($this->user->timezone)
                : $this->due_at,
        ]);
    }

    public function complete(?string $reason = null): void
    {
        $this->update([
            'completed_at' => now(),
            'completed_reason' => $reason,
        ]);

        $this->record(TodoEventType::Completed, $reason ?? 'Marked done');
    }

    /**
     * Get the thread the to-do was saved from.
     */
    public function sourceThread(): ?Thread
    {
        return $this->source_thread === null ? null : Thread::decode($this->source_thread, bot: 'later');
    }

    /**
     * Get the messages of the source thread since the to-do was saved, newest first.
     *
     * @return Collection<int, Message>
     */
    public function messagesSinceSaved(): Collection
    {
        $thread = $this->sourceThread();

        if ($thread === null) {
            return collect();
        }

        return collect($thread->messages(limit: self::MAX_THREAD_MESSAGES))
            ->filter(fn (Message $message) => $message->sentAt() > $this->created_at)
            ->values();
    }

    /**
     * Get the newest reply in the source thread from someone other than the user, or a bot.
     */
    public function replyFromSomeoneElse(): ?Message
    {
        return $this->messagesSinceSaved()->first(fn (Message $message) => ! $message->user()->isBot()
            && ! $message->user()->isSelf()
            && ! $message->user()->isAnonymous()
            && $message->user()->id() !== $this->source_user_id);
    }

    /**
     * Get a short name of the place the to-do was saved from.
     */
    public function sourceLabel(): string
    {
        $thread = $this->sourceThread();

        return match ($this->source_platform) {
            Platform::GitHub => $thread->channel()->id().'#'.strtok((string) $thread->id(), ':'),
            Platform::Slack => 'a Slack thread',
            Platform::Telegram => 'a Telegram chat',
            null => 'Later',
        };
    }

    /**
     * Get the web URL of the given GitHub thread, or null for other platforms.
     */
    public static function sourceUrlFor(Thread $thread): ?string
    {
        if (Platform::fromConnection($thread->connection()) !== Platform::GitHub || $thread->id() === null) {
            return null;
        }

        $repository = $thread->channel()->id();
        $segments = explode(':', $thread->id());

        if (count($segments) === 3 && $segments[1] === 'review_thread') {
            return "https://github.com/{$repository}/pull/{$segments[0]}#discussion_r{$segments[2]}";
        }

        return "https://github.com/{$repository}/issues/{$segments[0]}";
    }

    /**
     * @return array{id: int, title: string, notes: string|null, column: string, due_at: string|null, due_in: string|null, unless_replied: bool, source: string, source_url: string|null, summary: string|null, has_attachment: bool, can_wait_for_replies: bool, saved_at: string, completed_at: string|null, completed_reason: string|null}
     */
    public function toSummary(): array
    {
        $timezone = $this->user->timezone;

        return [
            'id' => $this->id,
            'title' => $this->title,
            'notes' => $this->notes,
            'column' => $this->column()->value,
            'due_at' => $this->due_at?->setTimezone($timezone)->format('Y-m-d H:i'),
            'due_in' => $this->completed_at === null
                ? $this->due_at?->diffForHumans(['parts' => 1, 'options' => CarbonInterface::ROUND])
                : null,
            'unless_replied' => $this->unless_replied,
            'source' => $this->source_platform->value ?? 'web',
            'source_url' => $this->source_url,
            'summary' => $this->summary,
            'has_attachment' => $this->attachment_path !== null,
            'can_wait_for_replies' => $this->source_thread !== null,
            'saved_at' => $this->created_at->setTimezone($timezone)->format('Y-m-d H:i'),
            'completed_at' => $this->completed_at?->setTimezone($timezone)->format('Y-m-d H:i'),
            'completed_reason' => $this->completed_reason,
        ];
    }
}
