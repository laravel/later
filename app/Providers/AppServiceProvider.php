<?php

namespace App\Providers;

use App\Bots\Drivers\InstallationAwareGithubDriver;
use App\Bots\Drivers\WorkspaceSlackDriver;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;
use Laravel\Converse\Facades\Converse;
use Laravel\Passport\Passport;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // AI apps sign in with the authorization code grant only, so Passport registers no device code routes.
        Passport::$deviceCodeGrantEnabled = false;
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Converse::extend('slack', fn ($app, array $config) => new WorkspaceSlackDriver($config));
        Converse::extend('github', fn ($app, array $config) => new InstallationAwareGithubDriver($config));

        $this->configurePassport();
    }

    /**
     * Configure the OAuth server that AI apps, such as Claude or ChatGPT, sign in to before they use Later's MCP server.
     */
    protected function configurePassport(): void
    {
        Passport::tokensExpireIn(now()->addDays(15));
        Passport::refreshTokensExpireIn(now()->addDays(30));

        Passport::authorizationView(fn (array $parameters) => Inertia::render('auth/authorize', [
            'platform' => $parameters['client']->name,
            'user' => [
                'name' => $parameters['user']->name,
                'avatar' => $parameters['user']->avatar,
            ],
            'redirectHost' => parse_url((string) $parameters['request']->query('redirect_uri'), PHP_URL_HOST) ?: null,
            'authToken' => $parameters['authToken'],
            'csrfToken' => csrf_token(),
            'approveUrl' => route('passport.authorizations.approve'),
            'denyUrl' => route('passport.authorizations.deny'),
        ])->toResponse($parameters['request']));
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
