<?php

namespace App\Console\Commands;

use App\Bots\Drivers\InstallationAwareGithubDriver;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Laravel\Converse\Facades\Converse;

#[Signature('github:sync-installations')]
#[Description('Save every account and repository where the Later GitHub App is installed, as GitHub lists them')]
class SyncGitHubInstallations extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $driver = Converse::connection('github');

        if (! $driver instanceof InstallationAwareGithubDriver) {
            $this->components->error('The github connection does not use the installation aware driver.');

            return self::FAILURE;
        }

        foreach ($driver->refreshInstallations() as $installation) {
            $this->components->twoColumnDetail(
                $installation->account_login,
                $installation->coversAllRepositories() ? 'All repositories' : implode(', ', $installation->repositories ?? []),
            );
        }

        return self::SUCCESS;
    }
}
