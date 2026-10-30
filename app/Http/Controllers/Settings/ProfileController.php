<?php

namespace App\Http\Controllers\Settings;

use App\Enums\Platform;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('settings/profile', [
            'profile' => [
                'name' => $user->name,
                'timezone' => $user->timezone,
                'deliver_to' => $user->deliver_to?->map(fn (Platform $platform) => $platform->value)->values() ?? [],
                'digest_at' => $user->digest_at === null ? null : substr($user->digest_at, 0, 5),
                'tips_hidden' => $user->tips_hidden_at !== null,
            ],
            'canStartOver' => $user->canStartOver(),
            'deliveryOptions' => collect(Platform::deliverable())->map(fn (Platform $platform) => [
                'value' => $platform->value,
                'label' => $platform->label(),
                'connected' => $user->connectedAccounts()->where('platform', $platform)->exists(),
            ]),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's account, with their to-dos, attachments and conversations.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $request->user();

        Auth::logout();

        $user->deleteAccount();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return to_route('home');
    }
}
