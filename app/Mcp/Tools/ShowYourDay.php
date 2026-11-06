<?php

namespace App\Mcp\Tools;

use App\Enums\Column;
use App\Mcp\Resources\YourDayApp;
use App\Models\Todo;
use App\Models\User;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Attributes\RendersApp;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('show_your_day')]
#[Description('Show the person their day in Later: what is due today, what is late, and what waits for someday, with buttons to finish or snooze each to-do. Also returns the current time where they are, which every due_at is relative to.')]
#[IsReadOnly]
#[RendersApp(resource: YourDayApp::class)]
class ShowYourDay extends Tool
{
    /**
     * The most open to-dos the day shows.
     */
    public const int MAX_TODOS = 50;

    /**
     * Show the signed-in user's day.
     */
    public function handle(Request $request): ResponseFactory
    {
        /** @var User $user */
        $user = $request->user();

        return Response::structured(static::dayOf($user));
    }

    /**
     * Get the user's day: the time where they are, and their open to-dos, the soonest first, by where they sit.
     *
     * @return array{name: string|null, now: string, timezone: string, today: array<int, array<string, mixed>>, someday: array<int, array<string, mixed>>}
     */
    public static function dayOf(User $user): array
    {
        $todos = $user->todos()
            ->with('user')
            ->open()
            ->orderByRaw('due_at is null')
            ->orderBy('due_at')
            ->limit(self::MAX_TODOS)
            ->get()
            ->map(fn (Todo $todo) => [...$todo->toSummary(), 'late' => $todo->due_at?->isPast() ?? false]);

        return [
            'name' => $user->name,
            'now' => $user->localNow()->format('Y-m-d H:i'),
            'timezone' => $user->timezone,
            'today' => $todos->where('column', Column::Today->value)->values()->all(),
            'someday' => $todos->where('column', Column::Someday->value)->values()->all(),
        ];
    }
}
