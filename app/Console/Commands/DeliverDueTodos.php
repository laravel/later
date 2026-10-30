<?php

namespace App\Console\Commands;

use App\Jobs\DeliverTodo;
use App\Models\Todo;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('todos:deliver')]
#[Description('Queue the delivery of every to-do that is due')]
class DeliverDueTodos extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $count = 0;

        Todo::query()->due()->lazyById()->each(function (Todo $todo) use (&$count) {
            DeliverTodo::dispatch($todo);

            $count++;
        });

        $this->components->info("Queued {$count} to-dos.");

        return self::SUCCESS;
    }
}
