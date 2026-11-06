<?php

namespace App\Mcp\Prompts;

use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Prompt;

#[Name('plan_my_day')]
#[Description('Look at my day in Later and help me pick what to do first.')]
class PlanMyDay extends Prompt
{
    /**
     * Get the message the AI app sends for the person.
     */
    public function handle(Request $request): Response
    {
        return Response::text(<<<'PROMPT'
        Call show_your_day to see my day in Later. Then tell me, in a few short lines, what to do first and why: late to-dos before the rest, then what is due soonest. When something can wait, offer to snooze it or move it to someday, and do it only once I say yes.
        PROMPT);
    }
}
