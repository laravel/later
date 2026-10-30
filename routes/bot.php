<?php

use App\Ai\Agents\LaterAgent;
use App\Bots\LaterBot;
use App\Bots\Middleware\EnsureUserIsConnectedToGitHub;
use App\Bots\Middleware\OptimizeImages;
use App\Bots\Middleware\TranscribeVoiceNotes;
use App\Enums\Platform;
use App\Models\ConnectedAccount;
use App\Models\User;
use Laravel\Converse\BotEvents\Command;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Drivers\Terminal\TerminalDriver;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;

$later = Converse::agent('later', function (?User $participant, Message|Command $message, Thread $thread) {
    $user = $participant ?? ConnectedAccount::userFor($thread, $message->user());

    $platform = Platform::fromConnection($thread->connection());

    $isPrivate = $platform === null
        || $message->isDirectMessage()
        || $thread->isDirectMessage();

    return new LaterAgent(
        $user,
        $isPrivate,
        hasClickableCards: $isPrivate && $platform?->hasClickableCards() === true,
        hasQuickReplies: $platform === null && $thread->connection() !== TerminalDriver::CONNECTION,
        attachments: $message instanceof Message ? $message->attachments() : collect(),
    );
})
    ->connections(['web', 'slack', 'telegram', 'github'])
    ->handler(LaterBot::class)
    ->middleware([EnsureUserIsConnectedToGitHub::class, OptimizeImages::class, TranscribeVoiceNotes::class]);

if (filled($morningLetter = config('services.later.morning_letter'))) {
    $later->schedule(
        'Write a short morning letter for the people in this channel: what each of them has due today. Post nothing when nothing is due, or when you cannot see their to-dos.',
        'morning-letter',
    )
        ->in('slack', $morningLetter)
        ->weekdays()
        ->dailyAt('09:00');
}
