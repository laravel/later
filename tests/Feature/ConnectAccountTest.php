<?php

use App\Enums\Platform;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('the connect page names the chat account by its handle, not its display name', function () {
    $url = URL::temporarySignedRoute('connect-account.create', now()->addMinutes(30), [
        'platform' => Platform::Slack,
        'platformUserId' => 'U0123456789',
        'name' => 'Taylor Otwell',
        'handle' => 'mallory',
    ]);

    $this->actingAs(User::factory()->create())
        ->get($url)
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('auth/connect-account')
            ->where('handle', 'mallory'));
});
