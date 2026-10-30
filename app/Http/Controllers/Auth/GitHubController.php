<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Concerns\LogsInGitHubUsers;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\GitHubUsers;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\AbstractProvider;
use Laravel\Socialite\Two\InvalidStateException;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirectResponse;

class GitHubController extends Controller
{
    use LogsInGitHubUsers;

    /**
     * Redirect the user to GitHub. Later asks for no scopes, so it never sees the email address.
     */
    public function redirect(): SymfonyRedirectResponse
    {
        $driver = Socialite::driver('github');

        if ($driver instanceof AbstractProvider) {
            $driver->setScopes([]);
        }

        return $driver->redirect();
    }

    /**
     * Log the user in with the account GitHub returned.
     */
    public function callback(Request $request): RedirectResponse
    {
        if ($request->has('error')) {
            return to_route('login')->withErrors(['github' => __('GitHub did not authorize the login.')]);
        }

        try {
            $githubUser = Socialite::driver('github')->user();
        } catch (InvalidStateException) {
            return to_route('login')->withErrors(['github' => __('The login expired. Try again.')]);
        }

        return $this->login($request, User::fromGitHub(
            (int) $githubUser->getId(),
            $githubUser->getName(),
            $githubUser->getAvatar(),
        ));
    }

    /**
     * Log in as any GitHub account by its login, without OAuth. Only on local machines.
     */
    public function local(Request $request): RedirectResponse
    {
        abort_unless(app()->isLocal(), 404);

        $validated = $request->validate([
            'login' => ['required', 'string', 'max:39'],
        ]);

        $githubUser = GitHubUsers::find($validated['login']);

        if ($githubUser === null) {
            return back()->withErrors(['login' => __('GitHub has no user with this login.')]);
        }

        return $this->login($request, User::fromGitHub(
            $githubUser['id'],
            $githubUser['name'],
            $githubUser['avatar'],
        ));
    }
}
