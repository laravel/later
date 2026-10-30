<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Ai\Transcription;

class TranscriptionController extends Controller
{
    /**
     * Turn a voice note from the composer into text.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'audio' => ['required', 'file', 'mimetypes:audio/*,video/webm,video/mp4,application/ogg', 'max:10240'],
        ]);

        $text = Transcription::fromUpload($validated['audio'])->generate()->text;

        return response()->json(['text' => trim($text)]);
    }
}
