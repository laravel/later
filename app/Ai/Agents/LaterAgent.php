<?php

namespace App\Ai\Agents;

use App\Ai\Tools\AddTodoTool;
use App\Ai\Tools\AskTool;
use App\Ai\Tools\DeleteTodoTool;
use App\Ai\Tools\ListTodosTool;
use App\Ai\Tools\NudgeTool;
use App\Ai\Tools\RescheduleTodosTool;
use App\Ai\Tools\SendDigestTool;
use App\Ai\Tools\UpdateSettingsTool;
use App\Ai\Tools\UpdateTodoTool;
use App\Models\User;
use Illuminate\Support\Collection;
use Laravel\Ai\Attributes\Provider;
use Laravel\Ai\Concerns\RemembersConversations;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Promptable;
use Laravel\Converse\Attachment;
use Laravel\Converse\Facades\Converse;
use Laravel\Mcp\Client\Primitives\Tool as McpTool;
use Laravel\Mcp\Exceptions\ClientException;
use Laravel\Mcp\Exceptions\JsonRpcException;
use Laravel\Mcp\Facades\Mcp;
use Stringable;

#[Provider([Lab::LaravelCloud->value => 'openai/gpt-6-astra', Lab::OpenAI->value => 'gpt-6-astra'])]
class LaterAgent implements Agent, Conversational, HasTools
{
    use Promptable, RemembersConversations;

    /**
     * @param  bool  $isPrivate  Whether only the user reads the chat: the web, the terminal, or a direct message.
     * @param  bool  $hasClickableCards  Whether the chat renders the buttons of a card, as on Slack and Telegram.
     * @param  bool  $hasQuickReplies  Whether the chat renders the options of the ask tool as buttons, as the web chat does.
     * @param  Collection<int, Attachment>  $attachments  The files of the message Later is answering.
     */
    public function __construct(
        protected ?User $user = null,
        protected bool $isPrivate = true,
        protected bool $hasClickableCards = false,
        protected bool $hasQuickReplies = false,
        protected Collection $attachments = new Collection,
    ) {}

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): Stringable|string
    {
        return view('instructions.later', [
            'user' => $this->user,
            'now' => $this->user?->localNow(),
            'isPrivate' => $this->isPrivate,
            'hasClickableCards' => $this->hasClickableCards,
            'hasQuickReplies' => $this->hasQuickReplies,
        ]);
    }

    /**
     * Get the tools available to the agent.
     *
     * @return list<Agent|Tool|McpTool>
     */
    public function tools(): iterable
    {
        if ($this->user === null) {
            return [];
        }

        return [
            app(AddTodoTool::class, ['user' => $this->user, 'savesThread' => ! $this->isPrivate, 'attachments' => $this->attachments]),
            new ListTodosTool($this->user),
            new UpdateTodoTool($this->user),
            new RescheduleTodosTool($this->user),
            new DeleteTodoTool($this->user),
            new NudgeTool($this->user),
            new UpdateSettingsTool($this->user),
            new SendDigestTool($this->user),
            new CatchUpAgent($this->user),
            ...($this->hasClickableCards ? Converse::tools()->cards() : []),
            ...($this->hasQuickReplies ? [new AskTool] : []),
            ...$this->gitHubTools(),
        ];
    }

    /**
     * Get the read-only tools of the GitHub MCP server, once its token is configured.
     *
     * Without a token, or while GitHub cannot be reached, Later works without them.
     *
     * @return list<McpTool>
     */
    protected function gitHubTools(): array
    {
        if (blank(config('mcp.clients.github.token'))) {
            return [];
        }

        try {
            return array_values(Mcp::client('github')->tools()->all());
        } catch (ClientException|JsonRpcException $exception) {
            report($exception);

            return [];
        }
    }
}
