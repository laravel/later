<?php

namespace App\Ai\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class AskTool implements Tool
{
    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'ask';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Show the answers to your question as buttons under your message, so the person answers with one click instead of typing. Their click comes back as their next message.';
    }

    /**
     * Execute the tool.
     *
     * The chat renders the options from the tool call itself, so there is nothing to send.
     */
    public function handle(Request $request): Stringable|string
    {
        $request->validate([
            'options' => ['required', 'array', 'min:2', 'max:4'],
            'options.*' => ['required', 'string', 'max:40'],
        ]);

        return 'The buttons are shown. Write the question in one short line, then end the turn and wait for their answer.';
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'options' => $schema->array()->items($schema->string())->min(2)->max(4)->description('Two to four answers, the best one first. Label each with the answer itself, such as "12:30", "Tomorrow 09:00", "Keep 09:00", "Yes" or "No".')->required(),
        ];
    }
}
