export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/**
 * A timezone Intl accepts, which the one on the user is not guaranteed to be.
 */
export function safeTimeZone(timeZone: string | undefined): string | undefined {
    try {
        new Intl.DateTimeFormat('en', { timeZone }).format();

        return timeZone;
    } catch {
        return undefined;
    }
}

/**
 * A calendar day as "Y-m-d" in a timezone.
 */
export function dayIn(moment: Date, timeZone: string | undefined): string {
    return moment.toLocaleDateString('en-CA', { timeZone });
}

/**
 * The clock time as "H:i" in a timezone, such as "21:40".
 */
export function timeIn(moment: Date, timeZone: string | undefined): string {
    return moment.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone,
    });
}

/**
 * The weekday in a timezone, such as "Sunday".
 */
export function weekdayIn(moment: Date, timeZone: string | undefined): string {
    return moment.toLocaleDateString('en-GB', { weekday: 'long', timeZone });
}

/**
 * What part of the day an hour belongs to.
 */
export function partOfDay(hour: number): PartOfDay {
    if (hour >= 5 && hour < 12) {
        return 'morning';
    }

    if (hour >= 12 && hour < 18) {
        return 'afternoon';
    }

    return hour >= 18 && hour < 23 ? 'evening' : 'night';
}

/**
 * How many days after today a to-do can be due, until midnight of the last one. Matches
 * `Todo::MAX_DAYS_AHEAD` on the server.
 */
export const MAX_DAYS_AHEAD = 7;

/**
 * The "Y-m-d" day the given number of days after another.
 */
export function addDays(day: string, days: number): string {
    return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000)
        .toISOString()
        .slice(0, 10);
}

/**
 * Minutes from one "H:i" time to another, on the same day.
 */
export function minutesBetween(from: string, to: string): number {
    const minutes = (time: string) => {
        const [hours, rest] = time.split(':').map(Number);

        return hours * 60 + rest;
    };

    return minutes(to) - minutes(from);
}
