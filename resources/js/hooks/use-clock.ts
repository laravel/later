import { useSyncExternalStore } from 'react';
import { dayIn, partOfDay, timeIn, weekdayIn } from '@/lib/time';
import type { PartOfDay } from '@/lib/time';

export type Clock = {
    day: string;
    time: string;
    hour: number;
    weekday: string;
    partOfDay: PartOfDay;
};

function read(timeZone: string | undefined): Clock {
    const now = new Date();
    const time = timeIn(now, timeZone);
    const hour = Number(time.slice(0, 2));

    return {
        day: dayIn(now, timeZone),
        time,
        hour,
        weekday: weekdayIn(now, timeZone),
        partOfDay: partOfDay(hour),
    };
}

type Store = {
    clock: Clock;
    listeners: Set<() => void>;
    timer: ReturnType<typeof setTimeout> | null;
};

/**
 * One clock per timezone, shared by every part of the page, so the header and your day never disagree.
 */
const stores = new Map<string, Store>();

function storeFor(timeZone: string | undefined): Store {
    const key = timeZone ?? '';
    let store = stores.get(key);

    if (!store) {
        store = { clock: read(timeZone), listeners: new Set(), timer: null };
        stores.set(key, store);
    }

    return store;
}

/**
 * Read the time again, and tell the page only when the minute or the day changed.
 */
function tick(store: Store, timeZone: string | undefined): void {
    const next = read(timeZone);

    if (next.time !== store.clock.time || next.day !== store.clock.day) {
        store.clock = next;
        store.listeners.forEach((listener) => listener());
    }
}

/**
 * Tick right after each minute starts, so the time shown is never a minute behind.
 */
function schedule(store: Store, timeZone: string | undefined): void {
    store.timer = setTimeout(
        () => {
            tick(store, timeZone);
            schedule(store, timeZone);
        },
        60_000 - (Date.now() % 60_000) + 50,
    );
}

function subscribe(timeZone: string | undefined, listener: () => void) {
    const store = storeFor(timeZone);
    const onVisible = () => {
        if (document.visibilityState === 'visible') {
            tick(store, timeZone);
        }
    };

    store.listeners.add(listener);
    document.addEventListener('visibilitychange', onVisible);

    if (store.listeners.size === 1) {
        tick(store, timeZone);
        schedule(store, timeZone);
    }

    return () => {
        store.listeners.delete(listener);
        document.removeEventListener('visibilitychange', onVisible);

        if (store.listeners.size === 0 && store.timer !== null) {
            clearTimeout(store.timer);
            store.timer = null;
        }
    };
}

/**
 * The time of day in the user's timezone, ticking on the minute and when the tab comes back, so "now" stays now.
 */
export function useClock(timeZone: string | undefined): Clock {
    return useSyncExternalStore(
        (listener) => subscribe(timeZone, listener),
        () => storeFor(timeZone).clock,
        () => storeFor(timeZone).clock,
    );
}
