import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * An outlined pill, 36px tall with a 44px hit area, for suggestions and quick replies.
 */
export const chipClassName =
    'relative inline-flex min-h-9 items-center gap-1.5 rounded-full border border-input px-3.5 py-1.5 text-[13px] text-soft transition-colors duration-(--motion-fast) ease-out before:absolute before:inset-x-0 before:-inset-y-1 before:content-[""] hover:border-soft/50 hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-45';

export default function Chip({
    className,
    ...props
}: ComponentProps<'button'>) {
    return (
        <button
            type="button"
            className={cn(chipClassName, className)}
            {...props}
        />
    );
}
