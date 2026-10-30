<?php

namespace App\Ai\Tools;

use App\Models\Todo;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\Collection;
use Laravel\Ai\Approvals\Approval;
use Laravel\Ai\Concerns\InteractsWithApprovals;
use Laravel\Ai\Contracts\Approvable;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class RescheduleTodosTool implements Approvable, Tool
{
    use InteractsWithApprovals;

    /**
     * The most to-dos that are moved without the person approving it first.
     */
    public const int MAX_WITHOUT_APPROVAL = 3;

    /**
     * The most to-dos that are moved at once.
     */
    public const int MAX_TODOS = 50;

    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'reschedule_todos';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Move several open to-dos of the person who talks to you to the same time at once, such as "push everything from today to tomorrow". Returns the moved to-dos; any ID missing from the result was not found or is already done. When it moves more than '.self::MAX_WITHOUT_APPROVAL.', the person approves it on a card first, so do not ask for that confirmation yourself.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'todo_ids' => ['required', 'array', 'min:1', 'max:'.self::MAX_TODOS],
            'todo_ids.*' => ['integer'],
            'due_at' => ['required', 'date_format:Y-m-d H:i'],
        ]);

        $todos = $this->openTodos($validated['todo_ids']);

        if ($todos->isEmpty()) {
            return 'None of these to-dos are open to-dos of the person. Call list_todos to find them.';
        }

        $dueAt = CarbonImmutable::createFromFormat('Y-m-d H:i', $validated['due_at'], $this->user->timezone);

        if ($dueAt->gt($this->user->latestDueAt())) {
            return $this->user->tooFarAheadMessage();
        }

        return json_encode($todos->map(function (Todo $todo) use ($dueAt) {
            $todo->dueAt($dueAt);

            return $todo->refresh()->toSummary();
        })->values()->all(), JSON_THROW_ON_ERROR);
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'todo_ids' => $schema->array()->items($schema->integer())->min(1)->max(self::MAX_TODOS)->description('The IDs of the to-dos to move, from list_todos.')->required(),
            'due_at' => $schema->string()->description("The new time of every to-do as \"Y-m-d H:i\" in the person's timezone.")->required(),
        ];
    }

    /**
     * Determine whether the tool needs approval for the given request.
     */
    protected function needsApproval(Request $request): Approval|bool
    {
        $count = $this->openTodos((array) ($request['todo_ids'] ?? []))->count();

        if ($count <= self::MAX_WITHOUT_APPROVAL) {
            return false;
        }

        $dueAt = CarbonImmutable::canBeCreatedFromFormat($request['due_at'] ?? '', 'Y-m-d H:i')
            ? CarbonImmutable::createFromFormat('Y-m-d H:i', $request['due_at'], $this->user->timezone)->format('D H:i')
            : null;

        return Approval::required($dueAt === null ? "Move {$count} to-dos?" : "Move {$count} to-dos to {$dueAt}?");
    }

    /**
     * Get the open to-dos of the user with the given IDs.
     *
     * @param  array<int, mixed>  $ids
     * @return Collection<int, Todo>
     */
    protected function openTodos(array $ids): Collection
    {
        return $this->user->todos()
            ->open()
            ->whereKey(array_filter($ids, is_numeric(...)))
            ->limit(self::MAX_TODOS)
            ->get();
    }
}
