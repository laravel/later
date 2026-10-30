import { addDays, minutesBetween } from '@/lib/time';
import type { ColumnValue, Todo } from '@/types';

export const sourceLabels: Record<Todo['source'], string> = {
    github: 'GitHub',
    slack: 'Slack',
    telegram: 'Telegram',
    web: 'Web',
};

/**
 * The day of a "Y-m-d H:i" time.
 */
function dayOf(value: string): string {
    return value.split(' ')[0];
}

/**
 * The clock time of a "Y-m-d H:i" time.
 */
export function timeOf(value: string): string {
    return value.split(' ')[1] ?? '';
}

function weekday(day: string): string {
    return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
        weekday: 'short',
        timeZone: 'UTC',
    });
}

/**
 * Format a "Y-m-d H:i" time in the user's timezone, relative to their "today": "Today 17:00", "Tomorrow 09:00",
 * "Mon 09:00", "30 Oct 09:00", or "Late · Wed 17:00".
 */
export function formatTime(value: string, today: string): string {
    const day = dayOf(value);
    const time = timeOf(value);
    const days = Math.round(
        (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
            86_400_000,
    );

    if (days < 0) {
        return `Late · ${weekday(day)} ${time}`;
    }

    if (days === 0) {
        return `Today ${time}`;
    }

    if (days === 1) {
        return `Tomorrow ${time}`;
    }

    if (days < 7) {
        return `${weekday(day)} ${time}`;
    }

    return `${new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })} ${time}`;
}

/**
 * When a to-do comes back, in a few words: "Tue 10:00", or "No date" without a time.
 */
export function formatWhen(todo: Todo, today: string): string {
    return todo.due_at ? formatTime(todo.due_at, today) : 'No date';
}

export function isDone(todo: Todo): boolean {
    return todo.column === 'shipped';
}

/**
 * Whether an open to-do's day has already passed.
 */
export function isLate(todo: Todo, today: string): boolean {
    return !isDone(todo) && todo.due_at !== null && dayOf(todo.due_at) < today;
}

/**
 * Whether the to-do was finished on the given day.
 */
export function isDoneOn(todo: Todo, day: string): boolean {
    return (
        isDone(todo) &&
        todo.completed_at !== null &&
        dayOf(todo.completed_at) === day
    );
}

export type DayPlan = {
    /** Everything of the day, done ones included, in the order of their time. */
    items: Todo[];
    done: number;
    /** The first open to-do of the day: it stays next, even past its time, until it is done. */
    next: Todo | null;
    late: Todo[];
};

/**
 * Sort key: when the to-do is due, or when it was finished.
 */
function momentOf(todo: Todo): string {
    return todo.due_at ?? todo.completed_at ?? todo.saved_at;
}

/**
 * The plan of a day: what is due on it, what was done on it, what comes next, and what is late from before.
 */
export function planFor(todos: Todo[], day: string, today: string): DayPlan {
    const items = todos
        .filter((todo) =>
            isDone(todo)
                ? isDoneOn(todo, day) && day === today
                : todo.due_at !== null && dayOf(todo.due_at) === day,
        )
        .sort((a, b) => momentOf(a).localeCompare(momentOf(b)));
    const open = items.filter((todo) => !isDone(todo));

    return {
        items,
        done: items.length - open.length,
        next: open[0] ?? null,
        late: day === today ? todos.filter((todo) => isLate(todo, today)) : [],
    };
}

/**
 * How long until a time later today, such as "48m" or "2h 10m".
 */
export function countdown(now: string, time: string): string | null {
    const minutes = minutesBetween(now, time);

    if (minutes < 0) {
        return null;
    }

    if (minutes < 60) {
        return `${minutes}m`;
    }

    return minutes % 60 === 0
        ? `${Math.floor(minutes / 60)}h`
        : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/**
 * How far past a time from earlier today it is, such as "17m" or "1h 5m", or null when the time is still ahead.
 */
export function behind(now: string, time: string): string | null {
    return minutesBetween(time, now) > 0 ? countdown(time, now) : null;
}

/**
 * The first open to-do after now: what Later brings back next.
 */
export function nextAfter(
    todos: Todo[],
    today: string,
    now: string,
): Todo | null {
    const moment = `${today} ${now}`;

    return (
        todos
            .filter(
                (todo) =>
                    !isDone(todo) &&
                    todo.due_at !== null &&
                    todo.due_at >= moment,
            )
            .sort((a, b) => a.due_at!.localeCompare(b.due_at!))[0] ?? null
    );
}

/**
 * A clock time a number of minutes after another on the given day, as "Y-m-d H:i", rolling over to the next day.
 */
function minutesAfter(day: string, time: string, minutes: number): string {
    const total = minutesBetween('00:00', time) + minutes;
    const hours = String(Math.floor((total % 1_440) / 60)).padStart(2, '0');
    const rest = String(total % 60).padStart(2, '0');

    return `${addDays(day, Math.floor(total / 1_440))} ${hours}:${rest}`;
}

/**
 * The time a to-do moved onto today without a time of its own gets: 17:00, or an hour from now once 17:00 has
 * passed, before midnight. The same as the server's `Todo::moveTo`.
 */
export function laterToday(today: string, now: string): string {
    if (minutesBetween(now, '17:00') >= 0) {
        return `${today} 17:00`;
    }

    const inAnHour = minutesAfter(today, now, 60);

    return dayOf(inAnHour) === today ? inAnHour : `${today} 23:59`;
}

/**
 * The to-do as the server leaves it after moving it to another column, so the move shows at once. It mirrors
 * `Todo::moveTo`: today keeps a time from today, someday keeps a time after today, and done keeps when it was done.
 */
export function movedTo(
    todo: Todo,
    column: ColumnValue,
    today: string,
    now: string,
): Todo {
    const day = todo.due_at === null ? null : dayOf(todo.due_at);

    if (column === 'shipped') {
        return {
            ...todo,
            column,
            completed_at: todo.completed_at ?? `${today} ${now}`,
        };
    }

    const dueAt =
        column === 'today'
            ? day !== null && (day === today || (isDone(todo) && day <= today))
                ? todo.due_at
                : laterToday(today, now)
            : day !== null && day > today
              ? todo.due_at
              : null;

    return {
        ...todo,
        column,
        due_at: dueAt,
        completed_at: null,
        completed_reason: null,
    };
}

/**
 * The to-do as the server leaves it after a snooze, so it moves at once. It mirrors `App\Enums\Snooze`: an
 * hour from now, tomorrow at 09:00, or next Monday at 09:00.
 */
export function snoozed(
    todo: Todo,
    snooze: string,
    today: string,
    now: string,
): Todo {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const dueAt =
        snooze === 'snooze-1h'
            ? minutesAfter(today, now, 60)
            : snooze === 'tomorrow'
              ? `${addDays(today, 1)} 09:00`
              : `${addDays(today, (8 - weekday) % 7 || 7)} 09:00`;

    return {
        ...todo,
        column: dayOf(dueAt) <= today ? 'today' : 'someday',
        due_at: dueAt,
        completed_at: null,
        completed_reason: null,
    };
}
