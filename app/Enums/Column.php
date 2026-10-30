<?php

namespace App\Enums;

use App\Models\Todo;

enum Column: string
{
    case Today = 'today';
    case Someday = 'someday';
    case Shipped = 'shipped';

    /**
     * Get the column of the to-do, in the given timezone.
     */
    public static function for(Todo $todo, string $timezone): self
    {
        return match (true) {
            $todo->completed_at !== null => self::Shipped,
            $todo->due_at !== null && $todo->due_at->lte(now($timezone)->endOfDay()) => self::Today,
            default => self::Someday,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Today => 'Today',
            self::Someday => 'Someday',
            self::Shipped => 'Shipped',
        };
    }
}
