<?php

namespace App\Mcp\Resources;

use App\Enums\Snooze;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\AppResource;
use Laravel\Mcp\Server\Attributes\AppMeta;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Title;

#[Title('Your day')]
#[Description('The person\'s day in Later, with buttons to finish or snooze each to-do.')]
#[AppMeta(resourceDomains: ['https://fonts.bunny.net', 'https://cdn.jsdelivr.net'], prefersBorder: false)]
class YourDayApp extends AppResource
{
    /**
     * Render the app: one self-contained page that the AI app shows in a frame.
     */
    public function handle(Request $request): Response
    {
        return Response::view('mcp.your-day-app', [
            'title' => $this->title(),
            'snoozes' => collect(Snooze::cases())->map(fn (Snooze $snooze) => [
                'value' => $snooze->value,
                'label' => $snooze->label(),
            ])->all(),
        ]);
    }
}
