import { router, usePage } from '@inertiajs/react';
import { useEffect, useEffectEvent, useState } from 'react';

type Query = Record<string, string | null>;

/**
 * The query string the page loaded with, read once, such as which drawer was open before a refresh.
 */
export function useInitialQuery(): URLSearchParams {
    const { url } = usePage();
    const [query] = useState(
        () => new URLSearchParams(url.split('?')[1] ?? ''),
    );

    return query;
}

/**
 * Keep what is open in the query string, so a refresh opens it again. A `null` value drops the key. Reloads,
 * such as the poll, can answer with the URL from before, so the query is written again after each one.
 */
export function useQuerySync(query: Query): void {
    const key = JSON.stringify(query);

    const write = useEffectEvent(() => {
        const url = new URL(window.location.href);

        for (const [name, value] of Object.entries(query)) {
            if (value === null) {
                url.searchParams.delete(name);
            } else {
                url.searchParams.set(name, value);
            }
        }

        if (url.href !== window.location.href) {
            router.replace({
                url: url.pathname + url.search + url.hash,
                preserveState: true,
                preserveScroll: true,
            });
        }
    });

    useEffect(() => {
        write();

        return router.on('navigate', () => write());
    }, [key]);
}
