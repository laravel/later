<?php

namespace App\Bots\Middleware;

use Closure;
use Illuminate\Support\Str;
use Laravel\Ai\Transcription;
use Laravel\Converse\Attachment;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Contracts\BotEvent;
use Throwable;

class TranscribeVoiceNotes
{
    /**
     * The media types of a voice note, as Telegram and Slack send them.
     *
     * @var array<int, string>
     */
    protected const array MEDIA_TYPES = ['audio/*', 'application/ogg', 'video/webm'];

    /**
     * Turn the voice notes on a message into its text, so Later reads them like anything typed.
     *
     * The audio itself never reaches the agent: its providers do not accept audio files.
     */
    public function handle(BotEvent $event, Closure $next): mixed
    {
        if (! $event instanceof Message) {
            return $next($event);
        }

        [$voiceNotes, $attachments] = $event->attachments()->partition($this->isVoiceNote(...));

        if ($voiceNotes->isEmpty()) {
            return $next($event);
        }

        $text = collect([$event->text(), ...$voiceNotes->map($this->transcribe(...))])
            ->map(fn (string $text): string => trim($text))
            ->filter()
            ->implode("\n\n");

        return $next($event->withText($text)->withAttachments($attachments, $event->unavailableAttachments()));
    }

    /**
     * Determine if the attachment is a voice note.
     */
    protected function isVoiceNote(Attachment $attachment): bool
    {
        return $attachment->isStored() && Str::is(self::MEDIA_TYPES, $attachment->mediaType(), ignoreCase: true);
    }

    /**
     * Get what was said in the voice note, or a note that it could not be heard.
     */
    protected function transcribe(Attachment $attachment): string
    {
        try {
            return Transcription::fromStorage((string) $attachment->path(), $attachment->disk())->generate()->text;
        } catch (Throwable $exception) {
            report($exception);

            return '(A voice note that could not be transcribed.)';
        }
    }
}
