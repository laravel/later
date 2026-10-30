<?php

namespace App\Support;

use App\Enums\TodoEventType;
use App\Models\Todo;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class StarterTodos
{
    /**
     * Fill a new user's week with to-dos, so their first look at Later shows a real day: a late to-do and the next one today, a few on the coming days, someday and done.
     *
     * The to-dos are saved on Later, not from a thread, so Later never reads or posts in a thread the user is not part of.
     */
    public static function fill(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $now = $user->localNow();
            $today = fn (CarbonImmutable $at) => $at->max($now->startOfDay()->addMinute())->min($now->endOfDay());
            $day = fn (int $days, string $time) => $now->addDays($days)->setTimeFromTimeString($time);

            static::todo($user, [
                'title' => 'Call the dentist to book a check-up',
                'notes' => 'Ask for a morning slot.',
                'due_at' => $today($now->subMinutes(90)),
            ], savedAt: $day(-1, '18:10'));

            static::todo($user, [
                'title' => 'Reply to Sam about the weekend plans',
                'notes' => 'Saturday works. Suggest the place by the river.',
                'due_at' => $today($now->addMinutes(48)),
            ], savedAt: $now->subHours(3));

            static::todo($user, [
                'title' => 'Send the weekly update to the team',
                'due_at' => $day(1, '09:00'),
            ], savedAt: $now->subHours(2));

            static::todo($user, [
                'title' => 'Finish the slides for the presentation',
                'notes' => 'Ten minutes, then questions. Keep it to five slides.',
                'due_at' => $day(2, '14:00'),
            ], savedAt: $day(-3, '21:45'), history: [
                [TodoEventType::Snoozed, 'Snoozed to '.$day(2, '14:00')->format('D H:i'), $day(-1, '10:02')],
            ]);

            static::todo($user, [
                'title' => 'Book a table for Alex\'s birthday dinner',
                'due_at' => $day(3, '11:00'),
            ], savedAt: $day(-1, '16:20'));

            static::todo($user, [
                'title' => 'Renew the car insurance',
                'due_at' => $day(5, '09:30'),
            ], savedAt: $now->subDay());

            static::todo($user, [
                'title' => 'Plan a weekend away',
                'due_at' => null,
            ], savedAt: $day(-4, '23:05'));

            static::todo($user, [
                'title' => 'Learn to make sourdough bread',
                'notes' => 'Start with the starter: flour, water and a week of patience.',
                'due_at' => null,
            ], savedAt: $day(-6, '08:40'));

            static::todo($user, [
                'title' => 'Clear out the garage',
                'due_at' => null,
            ], savedAt: $day(-5, '22:30'));

            $cancelled = $day(-1, '17:00');

            static::todo($user, [
                'title' => 'Cancel the gym membership I never use',
                'due_at' => $cancelled,
                'completed_at' => $cancelled,
            ], savedAt: $day(-2, '11:30'), history: [
                [TodoEventType::Completed, 'Marked done in your day', $cancelled],
            ]);

            $watered = $today($now->subHours(2));

            static::todo($user, [
                'title' => 'Water the plants',
                'due_at' => $watered,
                'completed_at' => $watered,
            ], savedAt: $day(-1, '09:15'), history: [
                [TodoEventType::Completed, 'Marked done in your day', $watered],
            ]);
        });
    }

    /**
     * Fill the user's week again, from their own timezone, while Later has not welcomed them yet.
     */
    public static function refill(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $user->todos()->delete();

            static::fill($user);
        });
    }

    /**
     * Save a to-do as if the user had saved it on Later at the given time, with what happened to it since.
     *
     * @param  array<string, mixed>  $attributes
     * @param  list<array{0: TodoEventType, 1: string, 2: CarbonImmutable}>  $history
     */
    protected static function todo(User $user, array $attributes, CarbonImmutable $savedAt, array $history = []): void
    {
        foreach (['due_at', 'completed_at'] as $time) {
            if (($attributes[$time] ?? null) instanceof CarbonImmutable) {
                $attributes[$time] = $attributes[$time]->utc();
            }
        }

        $todo = Todo::withoutEvents(fn () => $user->todos()->forceCreate([
            ...$attributes,
            'created_at' => $savedAt->utc(),
        ]));

        foreach ([[TodoEventType::Saved, 'Saved on Later', $savedAt], ...$history] as [$type, $summary, $at]) {
            $todo->history()->forceCreate([
                'type' => $type,
                'summary' => $summary,
                'created_at' => $at->utc(),
            ]);
        }
    }
}
