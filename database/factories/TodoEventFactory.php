<?php

namespace Database\Factories;

use App\Enums\TodoEventType;
use App\Models\Todo;
use App\Models\TodoEvent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TodoEvent>
 */
class TodoEventFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'todo_id' => Todo::factory(),
            'type' => TodoEventType::Saved,
            'summary' => 'Saved on the web',
        ];
    }
}
