<?php

namespace App\Http\Controllers\Concerns;

use App\Models\GitHubInstallation;
use App\Models\User;
use App\Support\StarterTodos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

trait LogsInGitHubUsers
{
    /**
     * Log the user in, fill a new user's week with to-dos, catch up on where they installed the Later GitHub App, and send them to their day.
     */
    protected function login(Request $request, User $user): RedirectResponse
    {
        if ($user->wasRecentlyCreated) {
            StarterTodos::fill($user);
        }

        Auth::login($user, remember: true);

        if (! $user->hasGitHubInstallation()) {
            GitHubInstallation::sync();
        }

        $request->session()->regenerate();

        return redirect()->intended(route('day', absolute: false));
    }
}
