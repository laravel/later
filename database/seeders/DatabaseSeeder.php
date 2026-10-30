<?php

namespace Database\Seeders;

use App\Models\Todo;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $user = User::factory()->create([
            'name' => 'Test User',
        ]);

        Todo::factory()->for($user)->due()->create(['title' => 'Renew the domain']);
        Todo::factory()->for($user)->create(['title' => 'Review the release notes']);
        Todo::factory()->for($user)->someday()->create(['title' => 'Read the AI SDK docs']);
        Todo::factory()->for($user)->fromGitHub()->unlessReplied()->create(['title' => 'Check the null case on laravel/framework#1']);
        Todo::factory()->for($user)->completed()->create(['title' => 'Answer the Converse issue']);
    }
}
