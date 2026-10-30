<?php

namespace App\Ai\Tools;

use App\Enums\Column;
use App\Models\Todo;
use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Validation\Rule;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class ListTodosTool implements Tool
{
    protected const int MAX_RESULTS = 200;

    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'list_todos';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'List the to-dos of the person who talks to you, the soonest first. Times are in their timezone. Each filter is optional.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'column' => ['nullable', Rule::enum(Column::class)],
            'search' => ['nullable', 'string', 'max:255'],
            'include_done' => ['nullable', 'boolean'],
        ]);

        $column = isset($validated['column']) ? Column::from($validated['column']) : null;

        $todos = $this->user->todos()
            ->with('user')
            ->when(! ($validated['include_done'] ?? false) && $column !== Column::Shipped, fn ($query) => $query->whereNull('completed_at'))
            ->when($validated['search'] ?? null, fn ($query, string $search) => $query->whereAny(['title', 'notes'], 'like', "%{$search}%"))
            ->orderByRaw('due_at is null')
            ->orderBy('due_at')
            ->latest('completed_at')
            ->limit(self::MAX_RESULTS)
            ->get()
            ->map(fn (Todo $todo) => $todo->toSummary());

        if ($column !== null) {
            $todos = $todos->where('column', $column->value)->values();
        }

        return json_encode($todos->all(), JSON_THROW_ON_ERROR);
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'column' => $schema->string()->enum(Column::class)->description('Where it sits in their day: today (due today or overdue), someday (every later or undated to-do), or shipped (done).'),
            'search' => $schema->string()->description('Words in the title or the notes.'),
            'include_done' => $schema->boolean()->description('True to include the to-dos that are done.'),
        ];
    }
}
