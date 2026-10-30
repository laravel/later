<?php

namespace App\Enums;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

enum Snooze: string
{
    case OneHour = 'snooze-1h';
    case Tomorrow = 'tomorrow';
    case NextWeek = 'next-week';

    /**
     * Get the time the to-do is due again, in UTC.
     */
    public function dueAt(string $timezone): CarbonImmutable
    {
        $now = CarbonImmutable::now($timezone);

        $dueAt = match ($this) {
            self::OneHour => $now->addHour(),
            self::Tomorrow => $now->addDay()->setTime(9, 0),
            self::NextWeek => $now->next(CarbonInterface::MONDAY)->setTime(9, 0),
        };

        return $dueAt->utc();
    }

    public function label(): string
    {
        return match ($this) {
            self::OneHour => 'Snooze 1h',
            self::Tomorrow => 'Tomorrow',
            self::NextWeek => 'Next week',
        };
    }
}
