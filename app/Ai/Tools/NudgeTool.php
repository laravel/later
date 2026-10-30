<?php

namespace App\Ai\Tools;

use App\Models\Todo;
use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Approvals\Approval;
use Laravel\Ai\Concerns\InteractsWithApprovals;
use Laravel\Ai\Contracts\Approvable;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Laravel\Converse\Markdown;
use Stringable;

class NudgeTool implements Approvable, Tool
{
    use InteractsWithApprovals;

    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'nudge';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Post a short follow-up, such as "any update?", in the GitHub or Slack thread a to-do was saved from, mentioning one person from that thread. Later posts it as the bot, on behalf of the person who talks to you. The person approves it on a card first, so do not ask for that confirmation yourself.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'todo_id' => ['required', 'integer'],
            'mention' => ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9._-]+$/'],
            'text' => ['required', 'string', 'max:280'],
        ]);

        $todo = $this->user->todos()->whereKey($validated['todo_id'])->first();

        if ($todo === null) {
            return "The person has no to-do #{$validated['todo_id']}.";
        }

        $thread = $todo->sourceThread();

        if ($thread === null || ! $todo->source_platform?->canNudge()) {
            return 'Only to-dos saved from a GitHub or Slack thread can be nudged.';
        }

        $thread->send(Markdown::make(
            "{$thread->mention($validated['mention'])} {$validated['text']}\n\n_Sent by Later on behalf of {$this->onBehalfOf($todo)}._",
        ));

        return "The nudge was posted in {$todo->sourceLabel()}.";
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'todo_id' => $schema->integer()->required(),
            'mention' => $schema->string()->description('The user_id of the person to nudge, from read_saved_thread.')->required(),
            'text' => $schema->string()->description('The follow-up, in one short sentence, such as "any update on this?".')->required(),
        ];
    }

    protected function onBehalfOf(Todo $todo): string
    {
        return $todo->source_user_id === null
            ? $this->user->displayName()
            : (string) $todo->sourceThread()?->mention($todo->source_user_id);
    }

    protected function needsApproval(Request $request): Approval|bool
    {
        return Approval::required('Post this follow-up in the original thread, where everyone can see it?');
    }
}
