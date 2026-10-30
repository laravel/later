<?php

namespace App\Jobs;

use App\Ai\Agents\CatchUpAgent;
use App\Bots\LaterBot;
use App\Bots\TodoCard;
use App\Enums\TodoEventType;
use App\Models\Todo;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Laravel\Converse\Attachment;
use Laravel\Converse\Thread;
use RuntimeException;
use Throwable;

class DeliverTodo implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    /**
     * The number of times the job may be attempted.
     */
    public int $tries = 3;

    /**
     * The seconds to wait before each retry, so a platform that is briefly down gets the to-do a bit later.
     *
     * @var list<int>
     */
    public array $backoff = [60, 300];

    /**
     * The seconds the to-do stays locked to this job, so a lost job never blocks its delivery for good.
     */
    public int $uniqueFor = 900;

    /**
     * Delete the job when the to-do was deleted before it ran.
     */
    public bool $deleteWhenMissingModels = true;

    public function __construct(public Todo $todo) {}

    /**
     * Get the unique ID of the job, so a to-do is delivered once at a time.
     */
    public function uniqueId(): string
    {
        return (string) $this->todo->id;
    }

    /**
     * Skip the to-do when someone replied, or catch up on its thread and send it to the user.
     */
    public function handle(): void
    {
        $todo = $this->todo->fresh('user');

        if ($todo === null || ! $todo->isDue()) {
            return;
        }

        if ($todo->unless_replied && ($reply = $todo->replyFromSomeoneElse()) !== null) {
            $todo->update(['delivered_at' => now()]);
            $todo->complete(($reply->user()->username() ?? $reply->user()->name() ?? 'Someone').' replied');

            return;
        }

        $newMessages = $todo->messagesSinceSaved()
            ->reject(fn ($message) => $message->user()->isBot() || $message->user()->isSelf())
            ->count();

        if ($newMessages > 0) {
            $todo->update(['summary' => $this->catchUp($todo)]);
        }

        $accounts = $todo->user->deliveryAccounts();
        $delivered = 0;

        foreach ($accounts as $account) {
            try {
                $this->send($account->directMessageThread(), $todo, $newMessages);
            } catch (Throwable $exception) {
                report($exception);

                continue;
            }

            $todo->record(TodoEventType::Delivered, "Delivered to {$account->platform->label()}");

            $delivered++;
        }

        if ($accounts->isNotEmpty() && $delivered === 0) {
            throw new RuntimeException("To-do #{$todo->id} reached none of the places it is delivered to.");
        }

        $todo->update(['delivered_at' => now()]);
    }

    /**
     * Mark the to-do as delivered once every attempt failed, so the scheduler stops queueing it every minute.
     */
    public function failed(?Throwable $exception): void
    {
        $this->todo->update(['delivered_at' => now()]);
    }

    /**
     * Ask the catch-up agent for a TL;DR of the to-do's thread.
     */
    protected function catchUp(Todo $todo): ?string
    {
        try {
            return (new CatchUpAgent($todo->user))->prompt("Catch up on to-do #{$todo->id}.")->text;
        } catch (Throwable $exception) {
            report($exception);

            return null;
        }
    }

    /**
     * Send the to-do card, and remember which to-do it is so a ✅ reaction on it can finish the to-do.
     */
    protected function send(Thread $thread, Todo $todo, int $newMessages): void
    {
        $sent = $thread->send(TodoCard::due($todo, $newMessages));

        LaterBot::rememberDelivery($thread, $sent->id(), $todo);

        if ($todo->attachment_path !== null) {
            $thread->sendAttachment(Attachment::fromStorage($todo->attachment_path, Todo::attachmentDisk(), $todo->attachment_name));
        }
    }
}
