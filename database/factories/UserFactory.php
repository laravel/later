<?php

namespace Database\Factories;

use App\Enums\Platform;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'github_id' => fake()->unique()->numberBetween(1, 99_999_999),
            'avatar' => null,
            'timezone' => 'UTC',
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the user's to-dos are delivered on the given platforms.
     */
    public function deliversTo(Platform ...$platforms): static
    {
        return $this->state(fn (array $attributes) => [
            'deliver_to' => $platforms,
        ]);
    }
}
