<?php

namespace App\Http\Controllers;

use App\Models\Todo;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TodoAttachmentController extends Controller
{
    /**
     * The images the browser may show in the page. Any other file is downloaded.
     */
    public const array INLINE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    /**
     * Serve the to-do's file from the private disk, sandboxed so it can never run scripts on Later's domain.
     */
    public function show(Todo $todo): StreamedResponse
    {
        abort_if($todo->attachment_path === null, 404);

        $isInline = in_array($todo->attachment_mime_type, self::INLINE_MIME_TYPES, true);

        return Storage::disk(Todo::attachmentDisk())->response(
            $todo->attachment_path,
            $todo->attachment_name,
            [
                'Content-Type' => $isInline ? $todo->attachment_mime_type : 'application/octet-stream',
                'Content-Security-Policy' => "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
                'X-Content-Type-Options' => 'nosniff',
            ],
            $isInline ? 'inline' : 'attachment',
        );
    }
}
