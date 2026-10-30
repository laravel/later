<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TipsController extends Controller
{
    /**
     * Show the tips that explain how Later is built again.
     */
    public function store(Request $request): RedirectResponse
    {
        $request->user()->update(['tips_hidden_at' => null]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Tips are back. Look for the question marks in your day.')]);

        return back();
    }

    /**
     * Hide every tip, on every device, until the user shows them again.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->user()->update(['tips_hidden_at' => now()]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Tips hidden. Bring them back anytime in Settings.')]);

        return back();
    }
}
