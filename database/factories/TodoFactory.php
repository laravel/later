<?php

namespace Database\Factories;

use App\Enums\Platform;
use App\Models\Todo;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Laravel\Converse\Thread;

/**
 * @extends Factory<Todo>
 */
class TodoFactory extends Factory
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
            'title' => fake()->sentence(4),
            'notes' => null,
            'due_at' => now()->addDay(),
            'unless_replied' => false,
        ];
    }

    /**
     * Indicate that the to-do is due now.
     */
    public function due(): static
    {
        return $this->state(fn (array $attributes) => [
            'due_at' => now()->subMinute(),
        ]);
    }

    /**
     * Indicate that the to-do has no time.
     */
    public function someday(): static
    {
        return $this->state(fn (array $attributes) => [
            'due_at' => null,
        ]);
    }

    /**
     * Indicate that the to-do is done.
     */
    public function completed(): static
    {
        return $this->state(fn (array $attributes) => [
            'completed_at' => now(),
        ]);
    }

    /**
     * Indicate that the to-do fires only when nobody replies in its thread.
     */
    public function unlessReplied(): static
    {
        return $this->state(fn (array $attributes) => [
            'unless_replied' => true,
        ]);
    }

    /**
     * Indicate that the to-do was saved from a GitHub issue.
     */
    public function fromGitHub(string $login = 'taylorotwell'): static
    {
        return $this->state(fn (array $attributes) => [
            'source_platform' => Platform::GitHub,
            'source_thread' => (new Thread('github', 'laravel/framework', '1'))->encode(),
            'source_user_id' => $login,
            'source_url' => 'https://github.com/laravel/framework/issues/1',
        ]);
    }
}
