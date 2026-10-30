<?php

namespace App\Ai\Tools;

use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Cache;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class SendDigestTool implements Tool
{
    public function __construct(protected User $user) {}

    /**
     * Get the name of the tool.
     */
    public function name(): string
    {
        return 'send_digest';
    }

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Send the daily digest of the person who talks to you now, in a direct message where Later delivers, without waiting for its time.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        if ($this->user->deliveryAccounts()->isEmpty()) {
            return 'The person has not picked where Later delivers. Ask them to pick a connected platform, then set it with update_settings.';
        }

        if (! Cache::add("digest:{$this->user->id}:now", true, now()->addMinute())) {
            return 'The digest was sent less than a minute ago. Do not send it again.';
        }

        $accounts = $this->user->sendDigestNow();

        return 'The digest is on its way to their '.User::platformNames($accounts).' direct messages.';
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [];
    }
}
