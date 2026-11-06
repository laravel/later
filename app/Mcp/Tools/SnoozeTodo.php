<?php

namespace App\Mcp\Tools;

use App\Enums\Snooze;
use App\Mcp\Resources\YourDayApp;
use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\JsonSchema\Types\Type;
use Illuminate\Validation\Rule;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Attributes\RendersApp;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Laravel\Mcp\Server\Ui\Enums\Visibility;

#[Name('snooze_todo')]
#[Description('Snooze one open to-do from the Your day app: in an hour, tomorrow at 9:00, or next Monday at 9:00. Returns the day again.')]
#[IsDestructive(false)]
#[RendersApp(resource: YourDayApp::class, visibility: [Visibility::App])]
class SnoozeTodo extends Tool
{
    /**
     * Snooze the to-do, then return the signed-in user's day.
     */
    public function handle(Request $request): Response|ResponseFactory
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'todo_id' => ['required', 'integer'],
            'snooze' => ['required', Rule::enum(Snooze::class)],
        ]);

        $todo = $user->todos()->open()->whereKey($validated['todo_id'])->first();

        if ($todo === null) {
            return Response::error('This to-do is done or deleted already.');
        }

        $todo->snooze(Snooze::from($validated['snooze']));

        return Response::structured(ShowYourDay::dayOf($user));
    }

    /**
     * Get the tool's input schema.
     *
     * @return array<string, Type>
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'todo_id' => $schema->integer()->required(),
            'snooze' => $schema->string()->enum(Snooze::class)->required(),
        ];
    }
}
