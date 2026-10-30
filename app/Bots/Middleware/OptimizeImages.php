<?php

namespace App\Bots\Middleware;

use Closure;
use Illuminate\Support\Facades\Image;
use Laravel\Converse\Attachment;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Contracts\BotEvent;
use Throwable;

class OptimizeImages
{
    /**
     * The longest side an image keeps, in pixels. Models scale larger images down to about this size anyway.
     */
    protected const int MAX_SIDE = 1568;

    /**
     * The images that are made smaller. A GIF keeps its frames, so it is left as it is.
     */
    protected const array MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    /**
     * Make each large photo in the message upright and smaller before Later reads it, in place, so the agent, the saved to-do and the chat all get the same file.
     */
    public function handle(BotEvent $event, Closure $next): mixed
    {
        if ($event instanceof Message) {
            $event->attachments()
                ->filter(fn (Attachment $attachment): bool => $attachment->isStored() && in_array($attachment->mediaType(), self::MEDIA_TYPES, true))
                ->each($this->optimize(...));
        }

        return $next($event);
    }

    /**
     * Turn the image upright, scale it down to the longest side in its own format, and write it over the stored file. A small image stays untouched.
     */
    protected function optimize(Attachment $attachment): void
    {
        try {
            $image = Image::fromStorage((string) $attachment->path(), $attachment->disk());

            if (max($image->dimensions()) <= self::MAX_SIDE) {
                return;
            }

            $image->orient()
                ->scale(self::MAX_SIDE, self::MAX_SIDE)
                ->optimize($image->extension(), quality: 82)
                ->storeAs((string) $attachment->path(), disk: $attachment->disk());
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}
