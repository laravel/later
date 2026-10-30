import { useSyncExternalStore } from 'react';

const WIDE_BREAKPOINT = 1280;

const mql =
    typeof window === 'undefined'
        ? undefined
        : window.matchMedia(`(min-width: ${WIDE_BREAKPOINT}px)`);

function subscribe(callback: (event: MediaQueryListEvent) => void) {
    if (!mql) {
        return () => {};
    }

    mql.addEventListener('change', callback);

    return () => mql.removeEventListener('change', callback);
}

/**
 * Whether the screen is wide enough for the column of your day beside the conversation.
 */
export function useIsWideScreen(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => mql?.matches ?? false,
        () => false,
    );
}
