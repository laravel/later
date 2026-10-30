<?php

namespace Database\Factories;

use App\Enums\Platform;
use App\Models\ConnectedAccount;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ConnectedAccount>
 */
class ConnectedAccountFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'platform' => Platform::Slack,
            'platform_user_id' => 'U'.fake()->unique()->bothify('########'),
            'name' => fake()->name(),
        ];
    }

    /**
     * Indicate that the account is on Telegram, where the direct message chat ID equals the user ID.
     */
    public function telegram(): static
    {
        return $this->state(function (array $attributes) {
            $id = (string) fake()->unique()->numberBetween(10_000_000, 99_999_999);

            return [
                'platform' => Platform::Telegram,
                'platform_user_id' => $id,
                'direct_message_channel' => $id,
            ];
        });
    }
}
