import { useRef, useState } from 'react';
import FreshText from '@/components/later/fresh-text';
import { Button } from '@/components/ui/button';
import { useFlip } from '@/hooks/use-flip';
import { cn } from '@/lib/utils';

type DemoRow = {
    id: number;
    time: string;
    title: string;
};

const rewrites = [
    { time: '11:00', title: 'Reply to the RFC' },
    { time: '15:30', title: 'Reply to the RFC, with the benchmark' },
    { time: '17:00', title: 'Reply to the RFC' },
];

const initialRows: DemoRow[] = [
    { id: 1, ...rewrites[0] },
    { id: 2, time: '14:00', title: 'Forward the invoice' },
    { id: 3, time: '16:30', title: 'Check the deploy logs' },
];

/**
 * A tiny list of to-dos whose state changes on its own, the way a poll or Later would change it: rows glide to their
 * new place, new ones fade up, a nudge glows once, and rewritten text glows and settles.
 */
export default function MotionDemo() {
    const [rows, setRows] = useState(initialRows);
    const [rewrite, setRewrite] = useState(0);
    const [nextId, setNextId] = useState(4);
    const [nudged, setNudged] = useState<{ id: number; count: number } | null>(
        null,
    );
    const list = useRef<HTMLUListElement>(null);

    useFlip(list, rows);

    function sorted(next: DemoRow[]): DemoRow[] {
        return [...next].sort((a, b) => a.time.localeCompare(b.time));
    }

    function rewriteFirst() {
        const next = (rewrite + 1) % rewrites.length;

        setRewrite(next);
        setRows((current) =>
            sorted(
                current.map((row) =>
                    row.id === 1 ? { ...row, ...rewrites[next] } : row,
                ),
            ),
        );
    }

    function add() {
        setRows((current) =>
            sorted([
                ...current,
                {
                    id: nextId,
                    time: '12:30',
                    title: `Saved from the chat #${nextId}`,
                },
            ]),
        );
        setNextId(nextId + 1);
    }

    function nudge() {
        const target = rows.at(-1);

        if (target) {
            setNudged({ id: target.id, count: (nudged?.count ?? 0) + 1 });
        }
    }

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={rewriteFirst}>
                    Reschedule and rewrite
                </Button>
                <Button variant="outline" size="sm" onClick={add}>
                    Add one
                </Button>
                <Button variant="outline" size="sm" onClick={nudge}>
                    Nudge
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRows((current) => current.slice(0, -1))}
                    disabled={rows.length === 0}
                >
                    Remove one
                </Button>
            </div>

            <ul
                ref={list}
                className="relative flex max-w-md flex-col gap-1 rounded-card bg-card p-2"
            >
                {rows.map((row) => (
                    <li
                        key={
                            nudged?.id === row.id
                                ? `${row.id}-${nudged.count}`
                                : row.id
                        }
                        data-flip-id={row.id}
                        className={cn(
                            'grid grid-cols-[3.25rem_1fr] gap-3 rounded-2xl px-3 py-2.5',
                            nudged?.id === row.id && 'motion-safe:animate-glow',
                        )}
                    >
                        <span className="text-[13px] text-soft tabular-nums">
                            <FreshText value={row.time} />
                        </span>
                        <span className="text-[15px]">
                            <FreshText value={row.title} />
                        </span>
                    </li>
                ))}
                {rows.length === 0 && (
                    <li
                        data-flip-id="empty"
                        data-flip-enter="fade"
                        className="px-3 py-2.5 font-serif text-[17px] text-muted-foreground italic"
                    >
                        Nothing here yet.
                    </li>
                )}
            </ul>
        </div>
    );
}
