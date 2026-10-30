<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class TipsTourController extends Controller
{
    /**
     * Remember how far the user got in the tips tour, so a refresh picks it up where they left it.
     */
    public function update(Request $request): Response
    {
        $validated = $request->validate([
            'step' => ['required', 'integer', 'min:0', 'max:10'],
        ]);

        $request->user()->update(['tips_tour_step' => $validated['step']]);

        return response()->noContent();
    }
}
