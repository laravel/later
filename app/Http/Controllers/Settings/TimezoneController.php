<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Support\StarterTodos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class TimezoneController extends Controller
{
    /**
     * Save the timezone detected by the browser, while the user still has the default one. A user Later has not welcomed yet gets their week of to-dos again, in their own timezone.
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'timezone' => ['required', 'timezone:all_with_bc'],
        ]);

        $user = $request->user();

        if ($user->timezone === 'UTC') {
            $user->update(['timezone' => $validated['timezone']]);

            if ($user->welcomed_at === null) {
                StarterTodos::refill($user);
            }
        }

        return back();
    }
}
