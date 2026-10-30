<?php

namespace App\Http\Controllers;

use App\Enums\Platform;
use App\Models\ConnectedAccount;
use App\Models\SlackInstallation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Inertia;

class SlackInstallationController extends Controller
{
    /**
     * Send the person to Slack to add Later to one of their workspaces.
     */
    public function create(Request $request): RedirectResponse
    {
        $state = Str::random(40);

        $request->session()->put('slack_installation_state', $state);

        return redirect()->away('https://slack.com/oauth/v2/authorize?'.http_build_query([
            'client_id' => config('services.slack.client_id'),
            'scope' => implode(',', config('services.slack.scopes')),
            'redirect_uri' => route('slack-installation.store'),
            'state' => $state,
        ]));
    }

    /**
     * Save the bot token Slack issued for the workspace, connect the person who added Later, then open Later there.
     */
    public function store(Request $request): RedirectResponse
    {
        $state = $request->session()->pull('slack_installation_state');

        if ($request->has('error') || ! is_string($state) || ! hash_equals($state, (string) $request->query('state'))) {
            return $this->failed();
        }

        $response = Http::asForm()->post('https://slack.com/api/oauth.v2.access', [
            'client_id' => config('services.slack.client_id'),
            'client_secret' => config('services.slack.client_secret'),
            'code' => (string) $request->query('code'),
            'redirect_uri' => route('slack-installation.store'),
        ]);

        if ($response->json('ok') !== true) {
            return $this->failed();
        }

        $installation = SlackInstallation::updateOrCreate(
            ['team_id' => $response->json('team.id')],
            [
                'team_name' => $response->json('team.name'),
                'bot_user_id' => $response->json('bot_user_id'),
                'bot_token' => $response->json('access_token'),
            ],
        );

        if (filled($slackUserId = $response->json('authed_user.id'))) {
            ConnectedAccount::connect($request->user(), Platform::Slack, $slackUserId, $this->nameOf($slackUserId, $installation->bot_token));
        }

        return redirect()->away('https://slack.com/app_redirect?'.http_build_query([
            'app' => $response->json('app_id'),
            'team' => $installation->team_id,
        ]));
    }

    /**
     * Get the name of the person in the workspace, if Slack shares it.
     */
    protected function nameOf(string $slackUserId, string $botToken): ?string
    {
        $user = rescue(fn () => Http::withToken($botToken)->asForm()->post('https://slack.com/api/users.info', ['user' => $slackUserId])->json('user'), report: false);

        return data_get($user, 'profile.display_name') ?: data_get($user, 'real_name') ?: data_get($user, 'name');
    }

    /**
     * Go back to the day, saying Slack did not add Later.
     */
    protected function failed(): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => __('Slack did not add Later. Try again.')]);

        return to_route('day');
    }
}
