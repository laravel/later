<?php

namespace App\Mcp\Tools;

use App\Ai\Tools\UpdateTodoTool;
use App\Models\User;
use Laravel\Ai\Contracts\Tool as AiTool;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;

#[IsDestructive(false)]
class UpdateTodo extends AgentTool
{
    /**
     * Get the agent's tool, working for the given user.
     */
    protected function agentTool(User $user): AiTool
    {
        return new UpdateTodoTool($user);
    }

    /**
     * Point MCP clients to show_your_day for an unknown to-do, since the agent's answer names list_todos, which this server does not have.
     */
    public function handle(Request $request): Response|ResponseFactory
    {
        /** @var User $user */
        $user = $request->user();

        if (is_numeric($request->get('todo_id')) && ! $user->todos()->whereKey($request->get('todo_id'))->exists()) {
            return Response::error("The person has no to-do #{$request->get('todo_id')}. Call show_your_day to find it.");
        }

        return parent::handle($request);
    }
}
