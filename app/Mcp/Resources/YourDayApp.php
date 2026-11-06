<?php

namespace App\Mcp\Resources;

use App\Enums\Snooze;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\AppResource;
use Laravel\Mcp\Server\Attributes\AppMeta as AppMetaAttribute;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Title;
use Laravel\Mcp\Server\Ui\AppMeta;
use Laravel\Mcp\Server\Ui\Csp;
use Laravel\Mcp\Server\Ui\Enums\Library;

#[Title('Your day')]
#[Description('The person\'s day in Later, with buttons to finish or snooze each to-do.')]
#[AppMetaAttribute(libraries: [Library::Alpine], prefersBorder: false)]
class YourDayApp extends AppResource
{
    /**
     * Let the frame also load Later's own stylesheet and fonts, from the app's origin, which an attribute cannot name.
     */
    public function appMeta(): AppMeta
    {
        $origin = rtrim(url('/'), '/');

        return parent::appMeta()->csp(Csp::make()->resourceDomains([$origin])->baseUriDomains([$origin]));
    }

    /**
     * Render the app: one page that the AI app shows in a frame.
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
