import { cn } from '@/lib/utils';

/**
 * The mark: an italic serif "l" with the amber full stop.
 */
export function Mark({ className }: { className?: string }) {
    return (
        <span
            aria-hidden
            className={cn(
                'font-serif text-[30px] leading-none text-foreground italic select-none',
                className,
            )}
        >
            l<span className="text-primary not-italic">.</span>
        </span>
    );
}

/**
 * The logo: the mark beside the lowercase "later". Its size follows the font size of `className`.
 */
export default function Wordmark({ className }: { className?: string }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-[0.6em] text-[15px] leading-none',
                className,
            )}
        >
            <Mark className="text-[2em]" />
            <span className="font-semibold tracking-tight">later</span>
        </span>
    );
}
