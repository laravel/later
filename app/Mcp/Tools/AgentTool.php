<?php

namespace App\Mcp\Tools;

use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\JsonSchema\Types\Type;
use Illuminate\Support\Arr;
use Laravel\Ai\Contracts\Tool as AiTool;
use Laravel\Ai\Tools\Request as AiRequest;
use Laravel\Ai\Tools\ToolNameResolver;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tool;

/**
 * An MCP tool that runs one of the agent's tools, so an AI app such as Claude or ChatGPT changes the same to-dos
 * the agent does, with the same name, description, input and checks.
 */
abstract class AgentTool extends Tool
{
    /**
     * The arguments of the agent's tool that only mean something in a chat thread, which MCP clients neither see nor send.
     *
     * @var list<string>
     */
    protected array $threadArguments = [];

    /**
     * Get the agent's tool, working for the given user.
     */
    abstract protected function agentTool(User $user): AiTool;

    /**
     * Get the tool's name, the same as the agent's.
     */
    public function name(): string
    {
        return ToolNameResolver::resolve($this->agentTool(new User));
    }

    /**
     * Get the tool's description, the same as the agent's.
     */
    public function description(): string
    {
        return (string) $this->agentTool(new User)->description();
    }

    /**
     * Get the tool's input schema: the agent's, without the thread arguments, and with each nullable field only optional, since some MCP clients refuse a type list such as ["string", "null"] and the agent's tools treat a missing field as null.
     *
     * @return array<string, Type>
     */
    public function schema(JsonSchema $schema): array
    {
        return array_map(
            fn (Type $type) => $type->nullable(false),
            Arr::except($this->agentTool(new User)->schema($schema), $this->threadArguments),
        );
    }

    /**
     * Run the agent's tool for the signed-in user, and return what it returns to the agent, with the time where the user is, since every time the tools take and return is in the user's timezone.
     */
    public function handle(Request $request): Response|ResponseFactory
    {
        /** @var User $user */
        $user = $request->user();

        $result = $this->agentTool($user)->handle(new AiRequest(Arr::except($request->all(), $this->threadArguments)));

        return Response::make([
            Response::text((string) $result),
            Response::text("It is now {$user->localNow()->format('l, Y-m-d H:i')} in {$user->timezone}, where the person is."),
        ]);
    }
}
