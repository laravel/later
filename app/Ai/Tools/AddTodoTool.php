<?php

namespace App\Ai\Tools;

use App\Enums\Platform;
use App\Models\Todo;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Laravel\Converse\Attachment;
use Laravel\Converse\Thread;
use Laravel\Converse\ThreadContext;
use Stringable;

class AddTodoTool implements Tool
{
    /**
     * @param  bool  $savesThread  Whether the current thread is the to-do's source, which is false in direct messages and on the web.
     * @param  Collection<int, Attachment>  $attachments  The files of the message Later is answering.
     */
    public function __construct(
        protected User $user,
        protected bool $savesThread,
        protected ThreadContext $context,
        protected Collection $attachments = new Collection,
    ) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'add_todo';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return $this->savesThread
            ? 'Save a to-do about the current thread for the person who talks to you. Later sends it back to them when it is due, with a summary of what happened in this thread meanwhile.'
            : 'Save a to-do for the person who talks to you. Later sends it back to them when it is due.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'due_at' => ['nullable', 'date_format:Y-m-d H:i'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'unless_replied' => ['nullable', 'boolean'],
            'attach_file' => ['nullable', 'boolean'],
        ]);

        if (! $this->user->canSaveMoreTodos()) {
            return 'The person already has '.User::MAX_OPEN_TODOS.' open to-dos. Save nothing, and ask them to finish or delete some first.';
        }

        $dueAt = isset($validated['due_at'])
            ? CarbonImmutable::createFromFormat('Y-m-d H:i', $validated['due_at'], $this->user->timezone)
            : null;

        if ($dueAt?->gt($this->user->latestDueAt())) {
            return $this->user->tooFarAheadMessage();
        }

        $thread = $this->context->thread();

        $todo = $this->user->todos()->create([
            'title' => $validated['title'],
            'notes' => $validated['notes'] ?? null,
            'due_at' => $dueAt?->utc(),
            'unless_replied' => $this->savesThread && ($validated['unless_replied'] ?? false),
            ...$this->source($thread),
        ]);

        if (($validated['attach_file'] ?? false) && $thread !== null) {
            $this->attachNewestFile($todo, $thread);
        }

        return json_encode($todo->toSummary(), JSON_THROW_ON_ERROR);
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'title' => $schema->string()->description('What to remind the person about, in a few words, such as "Reply to the PR about the null case".')->required(),
            'due_at' => $schema->string()->description("When to remind them, as \"Y-m-d H:i\" in the person's timezone, at most ".Todo::MAX_DAYS_AHEAD.' days ahead. Leave it out for someday, when they give no time.')->nullable(),
            'notes' => $schema->string()->description('Details worth keeping, such as a link the person sent.')->nullable(),
            'unless_replied' => $schema->boolean()->description('True when the person wants the to-do only if nobody answers in this thread, such as "ping me tomorrow if nobody answers".')->nullable(),
            'attach_file' => $schema->boolean()->description('True to keep the newest file or screenshot the person sent in this chat with the to-do.')->nullable(),
        ];
    }

    /**
     * Get the source of the todo: the current thread, unless it is private.
     *
     * @return array{source_platform?: Platform, source_thread?: string, source_user_id?: string|null, source_url?: string|null}
     */
    protected function source(?Thread $thread): array
    {
        $platform = $thread === null ? null : Platform::fromConnection($thread->connection());

        if (! $this->savesThread || $thread === null || $platform === null) {
            return [];
        }

        return [
            'source_platform' => $platform,
            'source_thread' => $thread->encode(),
            'source_user_id' => $platform === Platform::GitHub
                ? $thread->user()?->id()
                : $this->user->connectedAccounts()->where('platform', $platform)->value('platform_user_id'),
            'source_url' => Todo::sourceUrlFor($thread),
        ];
    }

    /**
     * Copy a file to the private disk, next to the to-do: the first one of the message Later is answering, or else the
     * newest of the recent messages, so a photo sent just before is kept too. The web chat keeps no such messages.
     */
    protected function attachNewestFile(Todo $todo, Thread $thread): void
    {
        $attachment = $this->attachments->first(fn (Attachment $attachment): bool => $attachment->isStored())
            ?? $thread->attachments(limit: 10)->first();

        if (! $attachment instanceof Attachment) {
            return;
        }

        $path = "todos/{$this->user->id}/".Str::uuid().'-'.Str::slug(pathinfo($attachment->label(), PATHINFO_FILENAME)).'.'.(pathinfo($attachment->label(), PATHINFO_EXTENSION) ?: 'bin');

        $attachment->store($path, Todo::attachmentDisk());

        $todo->update([
            'attachment_path' => $path,
            'attachment_name' => $attachment->label(),
            'attachment_mime_type' => $attachment->mediaType(),
        ]);
    }
}
