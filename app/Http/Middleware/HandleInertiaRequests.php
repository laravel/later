<?php

namespace App\Http\Middleware;

use App\Support\Tips;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'channels' => fn () => $request->user()?->channels() ?? [],
            'tips' => Inertia::once(fn () => $request->user() && $request->user()->tips_hidden_at === null ? Tips::all($request->user()) : null)
                ->as($this->tipsKey($request)),
        ];
    }

    /**
     * The key the browser remembers the tips under, so they're highlighted and sent again only when what they show changes.
     */
    protected function tipsKey(Request $request): string
    {
        $user = $request->user();

        if ($user === null || $user->tips_hidden_at !== null) {
            return 'tips:none';
        }

        return 'tips:'.md5($user->id.'|'.$user->digest_at.'|'.$user->timezone);
    }
}
