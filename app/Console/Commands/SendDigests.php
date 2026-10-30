<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

#[Signature('todos:digest')]
#[Description("Prompt the agent to send each user's daily digest once their digest time has passed")]
class SendDigests extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        User::query()
            ->whereNotNull('digest_at')
            ->whereNotNull('deliver_to')
            ->lazyById()
            ->each(function (User $user) {
                $today = $user->localNow();

                if ($user->digest_sent_on?->toDateString() === $today->toDateString() || $today->format('H:i:s') < $this->normalizeTime($user->digest_at)) {
                    return;
                }

                try {
                    foreach ($user->deliveryAccounts() as $account) {
                        $account->directMessageThread()->prompt(
                            "Send {$user->displayName()} their daily digest: what is due today and what waits on someone. Stay silent when nothing is due.",
                            key: "digest:{$user->id}:{$account->platform->value}:{$today->toDateString()}",
                        );
                    }
                } catch (Throwable $exception) {
                    report($exception);

                    return;
                }

                $user->update(['digest_sent_on' => $today->toDateString()]);
            });

        return self::SUCCESS;
    }

    /**
     * Normalize a stored time, such as "09:00", to "09:00:00".
     */
    protected function normalizeTime(string $time): string
    {
        return strlen($time) === 5 ? "{$time}:00" : $time;
    }
}
