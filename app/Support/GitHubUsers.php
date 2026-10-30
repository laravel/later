<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class GitHubUsers
{
    /**
     * The pattern every GitHub login matches.
     */
    protected const string LOGIN_PATTERN = '/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i';

    /**
     * Get the numeric ID of the GitHub account that currently owns the login.
     *
     * Converse identifies GitHub users by login, and a login can be renamed and then
     * claimed by someone else. The numeric ID never changes, so compare it with
     * the ID the user signed in with before trusting a login.
     */
    public static function idFor(string $login): ?int
    {
        return static::find($login)['id'] ?? null;
    }

    /**
     * Get the public profile of the GitHub account that currently owns the login.
     *
     * @return array{id: int, login: string, name: string|null, avatar: string|null}|null
     */
    public static function find(string $login): ?array
    {
        if (preg_match(self::LOGIN_PATTERN, $login) !== 1) {
            return null;
        }

        return Cache::remember('github-users:'.Str::lower($login), now()->addDay(), function () use ($login): ?array {
            $response = Http::acceptJson()
                ->withUserAgent((string) config('app.name'))
                ->when(filled(config('services.github.api_token')), fn ($request) => $request->withToken((string) config('services.github.api_token')))
                ->timeout(10)
                ->get('https://api.github.com/users/'.rawurlencode($login));

            if (! $response->successful() || ! is_int($response->json('id')) || ! is_string($response->json('login'))) {
                return null;
            }

            return [
                'id' => $response->json('id'),
                'login' => $response->json('login'),
                'name' => $response->json('name'),
                'avatar' => $response->json('avatar_url'),
            ];
        });
    }
}
