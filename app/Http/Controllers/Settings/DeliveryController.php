<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\DeliveryUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class DeliveryController extends Controller
{
    /**
     * Update where the user's to-dos are delivered, and when the daily digest goes out.
     */
    public function update(DeliveryUpdateRequest $request): RedirectResponse
    {
        $request->user()->update([
            'deliver_to' => $request->validated('deliver_to') ?: null,
            'digest_at' => $request->validated('digest_at'),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Delivery updated.')]);

        return to_route('profile.edit');
    }
}
