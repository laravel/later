<?php

namespace App\Ai\Tools;

use App\Enums\Platform;
use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Validation\Rule;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class UpdateSettingsTool implements Tool
{
    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'update_settings';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Read or change the settings of the person who talks to you: their timezone, where Later delivers their to-dos, and the time of their daily digest. Leave every field out to only read them.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $validated = $request->validate([
            'timezone' => ['nullable', 'timezone:all_with_bc'],
            'deliver_to' => ['nullable', 'array'],
            'deliver_to.*' => [
                'distinct',
                Rule::enum(Platform::class)->only(Platform::deliverable()),
                Rule::exists('connected_accounts', 'platform')->where('user_id', $this->user->id),
            ],
            'digest_at' => ['nullable', 'string', 'regex:/^(off|([01]\d|2[0-3]):[0-5]\d)$/'],
        ], [
            'deliver_to.*.exists' => 'The person has not connected this platform yet: they connect it by sending the bot a direct message there.',
        ]);

        $this->user->update(array_filter([
            'timezone' => $validated['timezone'] ?? null,
        ]));

        if (isset($validated['deliver_to'])) {
            $this->user->update(['deliver_to' => $validated['deliver_to'] ?: null]);
        }

        if (isset($validated['digest_at'])) {
            $this->user->update(['digest_at' => $validated['digest_at'] === 'off' ? null : $validated['digest_at']]);
        }

        return json_encode([
            'timezone' => $this->user->timezone,
            'local_time' => $this->user->localNow()->format('l, Y-m-d H:i'),
            'deliver_to' => $this->user->deliver_to?->map(fn (Platform $platform) => $platform->value)->values()->all() ?? [],
            'digest_at' => $this->user->digest_at === null ? 'off' : substr($this->user->digest_at, 0, 5),
            'connected_platforms' => $this->user->connectedAccounts()->pluck('platform')->map(fn (Platform $platform) => $platform->value)->all(),
        ], JSON_THROW_ON_ERROR);
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'timezone' => $schema->string()->description('The new timezone, as an IANA name such as "Europe/Lisbon".')->nullable(),
            'deliver_to' => $schema->array()->items($schema->string()->enum(array_map(fn (Platform $platform) => $platform->value, Platform::deliverable())))->description('Every platform where Later delivers to-dos and the digest, in a direct message, such as ["slack", "telegram"]. It replaces the current list; an empty list delivers nowhere. Each platform must be connected.')->nullable(),
            'digest_at' => $schema->string()->description('The time of the daily digest as "H:i" in the person\'s timezone, or "off" to turn it off.')->nullable(),
        ];
    }
}
