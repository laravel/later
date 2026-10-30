import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ToolState = 'running' | 'done' | 'failed' | 'declined';

/**
 * What Later is doing, or did, with one of its tools: a quiet pill with a state dot. A live chip, one Later
 * is using right now, pops in, and so does its check once the tool is done.
 */
export function ToolChip({
    state,
    count = 1,
    action,
    isLive = false,
    className,
    children,
}: {
    state: ToolState;
    count?: number;
    action?: ReactNode;
    isLive?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex min-h-8 max-w-full items-center gap-2 rounded-full bg-card px-3 py-1 text-xs transition-colors duration-(--motion-ui) ease-out',
                isLive && 'motion-safe:animate-pop-in',
                state === 'running' && 'text-foreground',
                state === 'done' && 'text-muted-foreground',
                state === 'failed' && 'text-late',
                state === 'declined' && 'text-muted-foreground',
                className,
            )}
        >
            <span
                key={state}
                className={cn(
                    'flex size-3 shrink-0 items-center justify-center',
                    isLive && 'motion-safe:animate-pop-in',
                )}
            >
                {state === 'running' && (
                    <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
                )}
                {state === 'done' && (
                    <Check className="size-3 text-listening" />
                )}
                {state === 'failed' && (
                    <span className="size-1.5 rounded-full bg-late" />
                )}
                {state === 'declined' && (
                    <span className="size-1.5 rounded-full border border-muted-foreground" />
                )}
            </span>
            <span className="truncate">
                {children}
                {state === 'running' && '…'}
            </span>
            {count > 1 && (
                <span
                    key={count}
                    className={cn(
                        'text-muted-foreground tabular-nums',
                        isLive && 'motion-safe:animate-pop-in',
                    )}
                >
                    ×{count}
                </span>
            )}
            {action}
        </span>
    );
}

/**
 * A to-do Later saved or changed, as "Dentist · Tue 10:00". Pressing it opens the to-do.
 */
export function TodoChip({
    title,
    when,
    outcome,
    isDone = false,
    onOpen,
}: {
    title: string;
    when: string;
    outcome: string;
    isDone?: boolean;
    onOpen?: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onOpen}
            title={`${outcome}: open the to-do`}
            className="relative inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-input px-3.5 py-1.5 text-left text-[13px] font-medium transition-colors duration-(--motion-fast) ease-out before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] hover:border-soft/50 hover:bg-accent motion-safe:animate-fade-up"
        >
            <span className="sr-only">{outcome}: </span>
            <span
                className={cn(
                    'truncate',
                    isDone && 'text-muted-foreground line-through',
                )}
            >
                {title}
            </span>
            <span aria-hidden className="text-muted-foreground">
                ·
            </span>
            <span className="shrink-0 text-muted-foreground">
                {isDone ? 'Done' : when}
            </span>
        </button>
    );
}
