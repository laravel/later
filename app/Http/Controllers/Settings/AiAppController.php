<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class AiAppController extends Controller
{
    /**
     * Stop an AI app from using Later's MCP server for the user.
     */
    public function destroy(Request $request, string $client): RedirectResponse
    {
        $request->user()->disconnectAiApps($client);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Disconnected. It can no longer use Later for you.')]);

        return to_route('connected-accounts.index');
    }
}
