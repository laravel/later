<?php

use App\Mcp\Servers\LaterServer;
use App\Mcp\Tools\AddTodo;
use App\Mcp\Tools\ShowYourDay;
use App\Mcp\Tools\SnoozeTodo;
use App\Mcp\Tools\UpdateTodo;
use App\Models\Todo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Passport\ClientRepository;
use Laravel\Passport\RefreshToken;

uses(RefreshDatabase::class);

test('AI apps must sign in with OAuth before they use the MCP server', function () {
    $this->postJson('/mcp', ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list'])
        ->assertUnauthorized()
        ->assertHeader('WWW-Authenticate', 'Bearer realm="mcp", resource_metadata="'.url('/.well-known/oauth-protected-resource/mcp').'"');

    // Cursor and VS Code send their users back to a custom scheme.

    $this->postJson('/oauth/register', ['client_name' => 'Cursor', 'redirect_uris' => ['cursor://anysphere.cursor-retrieval/oauth/user-later/callback']])
        ->assertSuccessful();
});

test('the MCP tools run the agent tools for the signed-in user only', function () {
    Carbon::setTestNow('2026-11-05 08:00');
    $user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
    $someoneElses = Todo::factory()->create();

    LaterServer::actingAs($user)->tool(AddTodo::class, ['title' => 'Call the bank', 'due_at' => '2026-11-05 18:30'])
        ->assertOk()
        ->assertSee(['"title":"Call the bank"', 'It is now Thursday, 2026-11-05 13:30 in Asia/Kolkata']);

    // 18:30 in Kolkata is 13:00 UTC.
    expect($user->todos()->sole()->due_at->toDateTimeString())->toBe('2026-11-05 13:00:00');

    LaterServer::actingAs($user)->tool(UpdateTodo::class, ['todo_id' => $someoneElses->id, 'action' => 'complete'])
        ->assertHasErrors(["The person has no to-do #{$someoneElses->id}. Call show_your_day to find it."]);

    expect($someoneElses->fresh())->not->toBeNull()->completed_at->toBeNull();
});

test('show your day sorts the open to-dos into today and someday, at the time where the user is', function () {
    Carbon::setTestNow('2026-11-05 20:00');
    $user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
    $late = Todo::factory()->for($user)->create(['title' => 'Late', 'due_at' => now()->subHour()]);
    $someday = Todo::factory()->for($user)->someday()->create(['title' => 'Someday']);
    // 20:00 UTC is 01:30 the next day in Kolkata, so a to-do due in two hours is due today there.
    $today = Todo::factory()->for($user)->create(['title' => 'Today', 'due_at' => now()->addHours(2)]);
    Todo::factory()->for($user)->completed()->create();

    LaterServer::actingAs($user)->tool(ShowYourDay::class)
        ->assertOk()
        ->assertStructuredContent(fn ($day) => $day
            ->where('now', '2026-11-06 01:30')
            ->where('timezone', 'Asia/Kolkata')
            ->where('today.0.id', $late->id)
            ->where('today.0.late', true)
            ->where('today.1.late', false)
            ->where('today.1.id', $today->id)
            ->count('today', 2)
            ->where('someday.0.id', $someday->id)
            ->count('someday', 1)
            ->etc());
});

test('the Your day app snoozes a to-do and gets the day back', function () {
    Carbon::setTestNow('2026-11-05 08:00');
    $user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
    $todo = Todo::factory()->for($user)->due()->create();

    LaterServer::actingAs($user)->tool(SnoozeTodo::class, ['todo_id' => $todo->id, 'snooze' => 'tomorrow'])
        ->assertOk()
        ->assertStructuredContent(fn ($day) => $day->count('today', 0)->where('someday.0.id', $todo->id)->etc());

    // Tomorrow at 9:00 in Kolkata is 03:30 UTC.
    expect($todo->fresh()->due_at->toDateTimeString())->toBe('2026-11-06 03:30:00');
});

test('disconnecting an AI app revokes its tokens', function () {
    $user = User::factory()->create();
    $client = app(ClientRepository::class)->createAuthorizationCodeGrantClient('Claude', ['https://claude.ai/api/mcp/auth_callback']);
    $token = $user->tokens()->make(['id' => 'token-1', 'client_id' => $client->id, 'revoked' => false, 'expires_at' => now()->addDay()]);
    $token->user_id = $user->id;
    $token->save();

    expect($user->aiApps())->toHaveCount(1)->{0}->name->toBe('Claude');

    // Once the access token expires, the app can still get a new one with its refresh token, so it stays listed.
    Carbon::setTestNow(now()->addDays(2));
    $refreshToken = RefreshToken::forceCreate(['id' => 'refresh-1', 'access_token_id' => $token->id, 'revoked' => false, 'expires_at' => now()->addDays(20)]);

    expect($user->aiApps())->toHaveCount(1);

    $this->actingAs($user)
        ->delete(route('ai-apps.destroy', $client->id))
        ->assertRedirect(route('connected-accounts.index'));

    expect($user->aiApps())->toBe([])
        ->and($token->fresh()->revoked)->toBeTrue()
        ->and($refreshToken->fresh()->revoked)->toBeTrue();
});
