<?php

namespace App\Mcp\Tools;

use App\Ai\Tools\AddTodoTool;
use App\Models\User;
use Laravel\Ai\Contracts\Tool as AiTool;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;

#[IsDestructive(false)]
class AddTodo extends AgentTool
{
    /**
     * The arguments of the agent's tool that only mean something in a chat thread, which MCP clients neither see nor send.
     *
     * @var list<string>
     */
    protected array $threadArguments = ['unless_replied', 'attach_file'];

    /**
     * Get the agent's tool, working for the given user.
     */
    protected function agentTool(User $user): AiTool
    {
        return app(AddTodoTool::class, ['user' => $user, 'savesThread' => false]);
    }
}
