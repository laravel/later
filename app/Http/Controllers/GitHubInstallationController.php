<?php

namespace App\Http\Controllers;

use App\Bots\Drivers\InstallationAwareGithubDriver;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Laravel\Converse\Facades\Converse;
use Throwable;

class GitHubInstallationController extends Controller
{
    /**
     * Save the installation GitHub sends the person back with, then show their channels.
     *
     * GitHub opens this page after someone installs the app or changes its repositories.
     * Anyone can open it with any installation ID, so it only saves what GitHub says,
     * and who installed it comes from GitHub's own event, never from this request.
     */
    public function store(Request $request): RedirectResponse
    {
        $installationId = $request->integer('installation_id');
        $driver = Converse::connection('github');

        if ($installationId > 0 && $driver instanceof InstallationAwareGithubDriver) {
            try {
                $driver->refreshInstallation($installationId);
            } catch (Throwable $exception) {
                report($exception);
            }
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('GitHub saved where Later is installed.')]);

        return to_route('connected-accounts.index');
    }
}
