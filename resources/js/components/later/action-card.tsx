import type { ReactNode } from 'react';
import SectionLabel from '@/components/later/section-label';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Action = {
    label: string;
    onClick?: () => void;
    disabled?: boolean;
};

/**
 * Something Later needs a decision on, inline in the conversation: what it asks, one amber primary button,
 * one outlined secondary button, and room for a quiet extra such as a code peek.
 */
export default function ActionCard({
    label,
    primary,
    secondary,
    extra,
    className,
    children,
}: {
    label?: ReactNode;
    primary: Action;
    secondary?: Action;
    extra?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'flex flex-col gap-4 motion-safe:animate-fade-up',
                className,
            )}
        >
            {label && <SectionLabel>{label}</SectionLabel>}
            <div className="font-serif text-[21px] leading-[1.5] text-soft sm:text-[22px]">
                {children}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={primary.onClick} disabled={primary.disabled}>
                    {primary.label}
                </Button>
                {secondary && (
                    <Button
                        variant="outline"
                        onClick={secondary.onClick}
                        disabled={secondary.disabled}
                    >
                        {secondary.label}
                    </Button>
                )}
                {extra && <span className="ml-auto">{extra}</span>}
            </div>
        </div>
    );
}
