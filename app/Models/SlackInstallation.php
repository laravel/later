<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A Slack workspace that added Later, with the bot token Slack issued for it.
 *
 * @property int $id
 * @property string $team_id
 * @property string|null $team_name
 * @property string $bot_user_id
 * @property string $bot_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['team_id', 'team_name', 'bot_user_id', 'bot_token'])]
#[Hidden(['bot_token'])]
class SlackInstallation extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'bot_token' => 'encrypted',
        ];
    }

    /**
     * Get the bot token of the given workspace, if Later is installed there.
     */
    public static function tokenFor(string $teamId): ?string
    {
        return static::query()->where('team_id', $teamId)->first()?->bot_token;
    }
}
