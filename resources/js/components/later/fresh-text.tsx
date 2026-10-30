import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Text that was just rewritten: when `value` changes after the first render, the new text glows amber for a
 * moment and settles, so a change nobody clicked for still gets noticed.
 */
export default function FreshText({
    value,
    className,
    children,
}: {
    value: string | number | null;
    className?: string;
    children?: ReactNode;
}) {
    const [initial] = useState(value);

    return (
        <span
            key={String(value)}
            className={cn(
                value !== initial && 'motion-safe:animate-text-glow',
                className,
            )}
        >
            {children ?? value}
        </span>
    );
}
