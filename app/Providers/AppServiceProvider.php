<?php

namespace App\Providers;

use App\Bots\Drivers\InstallationAwareGithubDriver;
use App\Bots\Drivers\WorkspaceSlackDriver;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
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
        $this->configureRateLimiting();
    }

    /**
     * Limit OAuth discovery and client registration per IP address, since anyone may call them. Registration adds an OAuth client, so it gets the tight limit; discovery is only metadata, and AI apps such as Claude fetch it from a few shared IPs for all their users.
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('mcp-oauth', fn (Request $request) => $request->routeIs('mcp.oauth.register')
            ? Limit::perMinute(10)->by('register:'.$request->ip())
            : Limit::perMinute(120)->by('discovery:'.$request->ip()));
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
