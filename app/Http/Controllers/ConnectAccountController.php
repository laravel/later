<?php

namespace App\Http\Controllers;

use App\Enums\Platform;
use App\Models\ConnectedAccount;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ConnectAccountController extends Controller
{
    /**
     * Ask the user to confirm the chat account to connect.
     */
    public function create(Request $request, Platform $platform, string $platformUserId): Response
    {
        abort_unless($platform->canDeliver(), 404);

        return Inertia::render('auth/connect-account', [
            'platform' => $platform->label(),
            'handle' => $request->query('handle', $platformUserId),
            'action' => $request->fullUrl(),
        ]);
    }

    /**
     * Connect the chat account to the user, then carry on with the welcome when the user has not seen the channels yet.
     */
    public function store(Request $request, Platform $platform, string $platformUserId): RedirectResponse
    {
        abort_unless($platform->canDeliver(), 404);

        ConnectedAccount::connect($request->user(), $platform, $platformUserId, $request->query('name'));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __(':platform connected. Later just said hello there.', ['platform' => $platform->label()]),
        ]);

        if ($request->user()->channels_introduced_at === null) {
            return to_route('day');
        }

        return to_route('connected-accounts.index');
    }
}
