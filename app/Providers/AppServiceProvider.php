<?php

namespace App\Providers;

use App\Bots\Drivers\InstallationAwareGithubDriver;
use App\Bots\Drivers\WorkspaceSlackDriver;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Laravel\Converse\Facades\Converse;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Converse::extend('slack', fn ($app, array $config) => new WorkspaceSlackDriver($config));
        Converse::extend('github', fn ($app, array $config) => new InstallationAwareGithubDriver($config));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );
    }
}
