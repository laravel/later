<?php

namespace App\Ai\Tools;

use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Approvals\Approval;
use Laravel\Ai\Concerns\InteractsWithApprovals;
use Laravel\Ai\Contracts\Approvable;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class DeleteTodoTool implements Approvable, Tool
{
    use InteractsWithApprovals;

    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'delete_todo';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Delete one to-do of the person who talks to you, with its file. The person approves it on a card first, so do not ask for that confirmation yourself. To finish a to-do, use update_todo instead.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'todo_id' => ['required', 'integer'],
        ]);

        $todo = $this->user->todos()->whereKey($validated['todo_id'])->first();

        if ($todo === null) {
            return "The person has no to-do #{$validated['todo_id']}. Call list_todos to find it.";
        }

        $todo->delete();

        return "To-do #{$todo->id} \"{$todo->title}\" was deleted.";
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'todo_id' => $schema->integer()->required(),
        ];
    }

    protected function needsApproval(Request $request): Approval|bool
    {
        $title = $this->user->todos()->whereKey($request['todo_id'] ?? null)->value('title');

        return Approval::required($title === null ? 'Delete this to-do?' : "Delete \"{$title}\"? This cannot be undone.");
    }
}
