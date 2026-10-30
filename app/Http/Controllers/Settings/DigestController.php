<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DigestController extends Controller
{
    /**
     * Prompt the agent to send the user's daily digest now, without waiting for its time.
     */
    public function store(Request $request): RedirectResponse
    {
        $accounts = $request->user()->sendDigestNow();

        if ($accounts->isEmpty()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Pick where Later delivers first.')]);

            return to_route('profile.edit');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Digest on its way to your :platform.', ['platform' => User::platformNames($accounts)])]);

        return to_route('profile.edit');
    }
}
