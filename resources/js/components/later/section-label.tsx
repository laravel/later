import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * A small uppercase label over a section, such as "Today" or "Needs your OK".
 */
export default function SectionLabel({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase',
                className,
            )}
        >
            {children}
        </span>
    );
}
