<?php

namespace App\Bots\Drivers;

use App\Models\SlackInstallation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Laravel\Converse\Attachment;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Contracts\BotEvent;
use Laravel\Converse\Drivers\Slack\SlackDriver;
use Laravel\Converse\Markdown;
use Laravel\Converse\SentMessage;
use Laravel\Converse\Thread;

/**
 * The Slack driver for an app that any workspace can add.
 *
 * Slack issues one bot token per workspace. The driver remembers which workspace each
 * channel and person belongs to as events arrive, and calls Slack with that workspace's
 * token. Without an installation, it falls back to the "bot_token" of the connection.
 */
class WorkspaceSlackDriver extends SlackDriver
{
    /**
     * The workspace of the current call, if known.
     */
    protected ?string $teamId = null;

    /**
     * @param  array<string, mixed>  $payload
     * @return iterable<int, BotEvent>
     */
    public function events(array $payload): iterable
    {
        $decoded = isset($payload['payload']) && is_string($payload['payload'])
            ? (array) json_decode($payload['payload'], true)
            : $payload;

        $teamId = (string) (data_get($decoded, 'team_id') ?? data_get($decoded, 'team.id') ?? '');

        if ($teamId !== '') {
            $this->teamId = $teamId;

            foreach ($this->idsIn($decoded) as $id) {
                Cache::forever($this->cacheKeyFor($id), $teamId);
            }
        }

        if (in_array(data_get($decoded, 'event.type'), ['app_uninstalled', 'tokens_revoked'], true)) {
            SlackInstallation::query()->where('team_id', $teamId)->delete();

            return;
        }

        yield from parent::events($payload);
    }

    public function downloadAttachment(Attachment $attachment, int $maxBytes, int $timeout): string
    {
        if (preg_match('#/files-pri/(T[A-Z0-9]+)-#', (string) $attachment->url(), $matches) === 1) {
            $this->teamId = $matches[1];
        }

        return parent::downloadAttachment($attachment, $maxBytes, $timeout);
    }

    public function sendAttachment(Thread $thread, Attachment $attachment, Card|Markdown|string|null $caption = null): SentMessage
    {
        $this->teamId = $this->teamOf($thread->channel()->id());

        return parent::sendAttachment($thread, $attachment, $caption);
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    protected function api(string $method, array $params, bool $asForm = false, bool $retry = true): array
    {
        $id = $params['channel'] ?? $params['channel_id'] ?? $params['users'] ?? $params['user'] ?? null;

        if (is_string($id) && $id !== '') {
            $this->teamId = $this->teamOf($id);
        }

        return parent::api($method, $params, $asForm, $retry);
    }

    protected function token(string $configKey): string
    {
        if ($configKey === 'bot_token' && $this->teamId !== null) {
            return SlackInstallation::tokenFor($this->teamId) ?? parent::token($configKey);
        }

        return parent::token($configKey);
    }

    /**
     * Get the workspace of a channel or a person, asking each installed workspace when it is not known yet.
     */
    protected function teamOf(string $id): ?string
    {
        $teamId = Cache::get($this->cacheKeyFor($id));

        if ($teamId !== null) {
            return $teamId ?: null;
        }

        return $this->discoverTeamOf($id);
    }

    /**
     * Find the workspace that can see the channel or the person, and remember it. A miss is remembered for a few minutes.
     */
    protected function discoverTeamOf(string $id): ?string
    {
        [$method, $parameter] = str_starts_with($id, 'U') || str_starts_with($id, 'W')
            ? ['users.info', 'user']
            : ['conversations.info', 'channel'];

        foreach (SlackInstallation::query()->lazyById() as $installation) {
            $response = Http::withToken($installation->bot_token)
                ->timeout(static::API_TIMEOUT)
                ->asForm()
                ->post("https://slack.com/api/{$method}", [$parameter => $id]);

            if ($response->json('ok') === true) {
                Cache::forever($this->cacheKeyFor($id), $installation->team_id);

                return $installation->team_id;
            }
        }

        Cache::put($this->cacheKeyFor($id), '', now()->addMinutes(10));

        return null;
    }

    /**
     * Get the channels and people a Slack payload mentions.
     *
     * @param  array<string, mixed>  $payload
     * @return list<string>
     */
    protected function idsIn(array $payload): array
    {
        return array_values(array_unique(array_filter([
            data_get($payload, 'event.channel'),
            data_get($payload, 'event.item.channel'),
            data_get($payload, 'event.user'),
            data_get($payload, 'channel.id'),
            data_get($payload, 'container.channel_id'),
            data_get($payload, 'user.id'),
            data_get($payload, 'channel_id'),
            data_get($payload, 'user_id'),
        ], fn (mixed $id): bool => is_string($id) && $id !== '')));
    }

    /**
     * Get the cache key that holds the workspace of a channel or a person.
     */
    protected function cacheKeyFor(string $id): string
    {
        return "slack-team:{$id}";
    }
}
