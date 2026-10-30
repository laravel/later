<?php

namespace App\Ai\Tools;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class UpdateTodoTool implements Tool
{
    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'update_todo';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Change one to-do of the person who talks to you: reschedule it, rename it, mark it done, or reopen it.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'todo_id' => ['required', 'integer'],
            'action' => ['required', 'in:reschedule,rename,complete,reopen'],
            'due_at' => ['nullable', 'date_format:Y-m-d H:i'],
            'title' => ['required_if:action,rename', 'nullable', 'string', 'max:255'],
            'unless_replied' => ['nullable', 'boolean'],
        ]);

        $todo = $this->user->todos()->whereKey($validated['todo_id'])->first();

        if ($todo === null) {
            return "The person has no to-do #{$validated['todo_id']}. Call list_todos to find it.";
        }

        $dueAt = isset($validated['due_at'])
            ? CarbonImmutable::createFromFormat('Y-m-d H:i', $validated['due_at'], $this->user->timezone)
            : null;

        if ($dueAt?->gt($this->user->latestDueAt())) {
            return $this->user->tooFarAheadMessage();
        }

        match ($validated['action']) {
            'reschedule' => $todo->dueAt($dueAt),
            'rename' => $todo->update(['title' => $validated['title']]),
            'complete' => $todo->complete(),
            default => $todo->dueAt($dueAt ?? $todo->due_at?->toImmutable()),
        };

        if (isset($validated['unless_replied'])) {
            $todo->waitForReplies($validated['unless_replied']);
        }

        return json_encode($todo->refresh()->toSummary(), JSON_THROW_ON_ERROR);
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'todo_id' => $schema->integer()->required(),
            'action' => $schema->string()->enum(['reschedule', 'rename', 'complete', 'reopen'])->required(),
            'due_at' => $schema->string()->description("For reschedule and reopen: the new time as \"Y-m-d H:i\" in the person's timezone. Leave it out to move the to-do to someday.")->nullable(),
            'title' => $schema->string()->description('For rename: the new title.')->nullable(),
            'unless_replied' => $schema->boolean()->description('True to remind the person only if nobody answers in the source thread, false to always remind them.')->nullable(),
        ];
    }
}
