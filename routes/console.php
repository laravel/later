<?php

use Illuminate\Support\Facades\Schedule;
use Laravel\Converse\Models\Thread;
use Laravel\Converse\Models\ThreadEvent;

Schedule::command('todos:deliver')->everyMinute()->withoutOverlapping();

Schedule::command('todos:digest')->everyFifteenMinutes()->withoutOverlapping();

Schedule::command('github:sync-installations')->hourly()->withoutOverlapping();

Schedule::command('model:prune', [
    '--model' => [ThreadEvent::class, Thread::class],
])->daily();
