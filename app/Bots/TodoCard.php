<?php

namespace App\Bots;

use App\Enums\Snooze;
use App\Models\Todo;
use App\Models\User;
use Laravel\Converse\Cards\Actions;
use Laravel\Converse\Cards\Button;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Cards\Field;
use Laravel\Converse\Cards\Fields;
use Laravel\Converse\Cards\LinkButton;
use Laravel\Converse\Cards\Select;
use Laravel\Converse\Cards\Table;
use Laravel\Converse\Cards\Text;

class TodoCard
{
    /**
     * Build the card that delivers a due to-do.
     */
    public static function due(Todo $todo, int $newMessages = 0): Card
    {
        $timezone = $todo->user->timezone;
        $savedOn = $todo->created_at->setTimezone($timezone)->format('l');

        $catchUp = match (true) {
            $todo->sourceThread() === null => null,
            $newMessages === 0 => 'Nothing new since you saved it.',
            default => trim(($newMessages === 1 ? '1 new message.' : "{$newMessages} new messages.").($todo->summary === null ? '' : " **TL;DR:** {$todo->summary}")),
        };

        $snooze = array_reduce(
            Snooze::cases(),
            fn (Select $select, Snooze $snooze) => $select->option($snooze->label(), "{$todo->id}:{$snooze->value}"),
            Select::make(LaterBot::SNOOZE_ACTION)->withPlaceholder('Snooze until…'),
        );

        return Card::make($todo->title)
            ->withChildren(...array_filter([
                Fields::make(...array_filter([
                    Field::make('Saved from', $todo->sourceLabel()),
                    $todo->due_at === null ? null : Field::make('Due', $todo->due_at->setTimezone($timezone)->format('D H:i')),
                ])),
                Text::make("You saved it on {$savedOn}."),
                $todo->notes === null ? null : Text::make($todo->notes),
                $catchUp === null ? null : Text::make($catchUp),
                Actions::make(...array_filter([
                    $todo->source_url === null ? null : LinkButton::make('Open', $todo->source_url),
                    $snooze,
                    Button::make(LaterBot::DONE_ACTION)->withLabel('Done')->withValue((string) $todo->id)->primary(),
                ])),
            ]))
            ->withFallback("To-do: {$todo->title}".($catchUp === null ? '' : " · {$catchUp}"));
    }

    /**
     * Build the card that lists the user's open to-dos due today, soonest first, including overdue ones.
     */
    public static function today(User $user): Card
    {
        $now = $user->localNow();

        $todos = $user->todos()
            ->open()
            ->whereNotNull('due_at')
            ->where('due_at', '<=', $now->endOfDay()->utc())
            ->orderBy('due_at')
            ->limit(Table::MAX_ROWS)
            ->get();

        $rows = $todos->map(function (Todo $todo) use ($now) {
            $dueAt = $todo->due_at->setTimezone($now->timezone);

            return [$dueAt->isSameDay($now) ? $dueAt->format('H:i') : $dueAt->format('D H:i'), $todo->title];
        });

        if ($rows->isEmpty()) {
            return Card::make('Due today')
                ->withChildren(Text::make('Nothing is due today. Enjoy it.'))
                ->withFallback('Due today: nothing. Enjoy it.');
        }

        return Card::make('Due today')
            ->withChildren(array_reduce(
                $rows->all(),
                fn (Table $table, array $row) => $table->row($row),
                Table::make()->withHeaders(['Time', 'To-do']),
            ))
            ->withFallback("Due today:\n".$rows->map(fn (array $row) => "{$row[0]} · {$row[1]}")->implode("\n"));
    }

    /**
     * Build the card that replaces a delivered to-do once its button was clicked.
     */
    public static function resolved(Todo $todo, string $outcome): Card
    {
        return Card::make($todo->title)
            ->withChildren(Text::make($outcome))
            ->withFallback("{$todo->title}: {$outcome}");
    }
}
