<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Concerns\LogsInGitHubUsers;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class StartOverController extends Controller
{
    use LogsInGitHubUsers;

    /**
     * Delete the account, then sign in again with the same GitHub account, as a new account.
     */
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        abort_unless($user->canStartOver(), 403);

        $githubId = $user->github_id;
        $name = $user->name;
        $avatar = $user->getRawOriginal('avatar');

        Auth::logout();

        $user->deleteAccount();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $this->login($request, User::fromGitHub($githubId, $name, $avatar));
    }
}
