<?php

namespace App\Http\Controllers\Settings;

use App\Enums\Platform;
use App\Http\Controllers\Controller;
use App\Models\ConnectedAccount;
use App\Models\GitHubInstallation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ConnectedAccountController extends Controller
{
    /**
     * Show the chat accounts the user connected.
     */
    public function index(Request $request): Response
    {
        if (! $request->user()->hasGitHubInstallation()) {
            GitHubInstallation::sync();
        }

        return Inertia::render('settings/connected-accounts', [
            'accounts' => $request->user()->connectedAccounts()
                ->oldest()
                ->get()
                ->map(fn (ConnectedAccount $account) => [
                    'id' => $account->id,
                    'platform' => $account->platform->label(),
                    'name' => $account->name,
                    'platform_user_id' => $account->platform_user_id,
                    'can_disconnect' => $request->user()->can('delete', $account),
                ]),
            'githubInstallations' => GitHubInstallation::forUser($request->user())
                ->orderBy('account_login')
                ->get()
                ->map(fn (GitHubInstallation $installation) => [
                    'id' => $installation->id,
                    'account' => $installation->account_login,
                    'all_repositories' => $installation->coversAllRepositories(),
                    'repositories' => $installation->repositories ?? [],
                    'suspended' => $installation->suspended_at !== null,
                    'url' => $installation->html_url,
                ]),
            'hasMorningLetter' => filled(config('services.later.morning_letter')),
            'mcpUrl' => route('mcp.later'),
            'aiApps' => $request->user()->aiApps(),
        ]);
    }

    /**
     * Disconnect the chat account from the user.
     */
    public function destroy(ConnectedAccount $connectedAccount): RedirectResponse
    {
        $connectedAccount->delete();

        $user = $connectedAccount->user;

        if ($user->deliver_to?->contains($connectedAccount->platform)) {
            $remaining = $user->deliver_to->reject(fn (Platform $platform) => $platform === $connectedAccount->platform)->values();

            $user->update(['deliver_to' => $remaining->isEmpty() ? null : $remaining]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __(':platform disconnected.', ['platform' => $connectedAccount->platform->label()])]);

        return to_route('connected-accounts.index');
    }
}
