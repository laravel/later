<?php

namespace App\Bots\Middleware;

use App\Enums\Platform;
use App\Models\ConnectedAccount;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\URL;
use Laravel\Converse\BotEvents\Action;
use Laravel\Converse\BotEvents\Command;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Cards\Actions;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Cards\LinkButton;
use Laravel\Converse\Cards\Text;
use Laravel\Converse\Contracts\BotEvent;
use Laravel\Converse\Markdown;

class EnsureUserIsConnectedToGitHub
{
    /**
     * Handle an incoming bot event.
     */
    public function handle(BotEvent $event, Closure $next): mixed
    {
        $platform = Platform::fromConnection($event->thread()->connection());

        if ($platform === null || ($event instanceof Message && $event->isScheduled())) {
            return $next($event);
        }

        if ($platform === Platform::Telegram && $event instanceof Command && $event->isDirectMessage() && $event->name() === 'start' && ($owner = User::fromTelegramStartToken($event->text())) !== null) {
            ConnectedAccount::connect($owner, $platform, $event->user()->id(), $event->user()->name() ?? $event->user()->username());

            return null;
        }

        $user = ConnectedAccount::userFor($event->thread(), $event->user());

        if ($user !== null) {
            if ($event->isDirectMessage()) {
                $user->connectedAccounts()
                    ->where('platform', $platform)
                    ->first()
                    ?->rememberDirectMessageChannel($event->thread()->channel()->id());
            }

            return $next($event);
        }

        if (($event instanceof Message || $event instanceof Action || $event instanceof Command) && ! $event->user()->isBot()) {
            $this->askToConnect($event, $platform);
        }

        return null;
    }

    /**
     * Ask the sender to connect their chat account to their GitHub account.
     */
    protected function askToConnect(BotEvent $event, Platform $platform): void
    {
        if ($platform === Platform::GitHub) {
            if (Cache::add("later:sign-in-note:{$event->user()->id()}", true, now()->addDay())) {
                $event->thread()->send(Markdown::make(
                    "{$event->thread()->mention($event->user())} Sign in once at ".route('login').' so I know who you are, then mention me again.'
                ));
            }

            return;
        }

        $url = URL::temporarySignedRoute('connect-account.create', now()->addMinutes(30), [
            'platform' => $platform,
            'platformUserId' => $event->user()->id(),
            'name' => $event->user()->name() ?? $event->user()->username(),
            'handle' => $event->user()->username() ?? $event->user()->id(),
        ]);

        $card = Card::make('You do not have a Later account yet')
            ->withChildren(
                Text::make("Create one with GitHub. It takes a few seconds, and then I will know you here on {$platform->label()}. Already have one? The same button connects it."),
                Actions::make(LinkButton::make('Create an account', $url)),
            )
            ->withFallback("You do not have a Later account yet. Create one with GitHub: {$url}");

        if ($event->isDirectMessage()) {
            $event->thread()->send($card);

            return;
        }

        $event->thread()->forChannel()->sendEphemeral($card, $event->user());
    }
}
