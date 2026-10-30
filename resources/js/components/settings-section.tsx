import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * One group of settings: a serif title, a line on what it is for, then its rows in a raised card. A `danger`
 * group, for what cannot be undone, gets a warm red edge.
 */
export function SettingsSection({
    title,
    description,
    tone = 'default',
    footer,
    className,
    children,
}: {
    title: string;
    description?: string;
    tone?: 'default' | 'danger';
    footer?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section className={cn('flex flex-col gap-4', className)}>
            <header className="flex flex-col gap-1 px-1">
                <h2 className="font-serif text-[26px] leading-tight">
                    {title}
                </h2>
                {description && (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                )}
            </header>

            <div
                className={cn(
                    'overflow-hidden rounded-card border bg-card/50',
                    tone === 'danger' ? 'border-late/30' : 'border-border',
                )}
            >
                <div className="divide-y divide-border">{children}</div>

                {footer && (
                    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-background/40 px-5 py-3.5 sm:px-6">
                        {footer}
                    </div>
                )}
            </div>
        </section>
    );
}

/**
 * One setting: what it is and why on the left, its control on the right. On phones, and for `isStacked` rows
 * whose control needs the full width, the control goes under the label. A `tip` sits inline, beside the label.
 */
export function SettingsRow({
    label,
    description,
    htmlFor,
    labelId,
    isStacked = false,
    tip,
    className,
    children,
}: {
    label: ReactNode;
    description?: ReactNode;
    htmlFor?: string;
    labelId?: string;
    isStacked?: boolean;
    tip?: ReactNode;
    className?: string;
    children?: ReactNode;
}) {
    const labelClassName = 'text-[15px] font-medium text-foreground';

    return (
        <div
            role={labelId ? 'group' : undefined}
            aria-labelledby={labelId}
            className={cn(
                'flex flex-col gap-3 px-5 py-5 sm:px-6',
                !isStacked &&
                    'sm:flex-row sm:items-center sm:justify-between sm:gap-8',
                className,
            )}
        >
            <div className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-2">
                    {htmlFor ? (
                        <label htmlFor={htmlFor} className={labelClassName}>
                            {label}
                        </label>
                    ) : (
                        <span id={labelId} className={labelClassName}>
                            {label}
                        </span>
                    )}
                    {tip}
                </span>
                {description && (
                    <div className="text-[13px] leading-relaxed text-muted-foreground">
                        {description}
                    </div>
                )}
            </div>

            {children && (
                <div
                    className={cn(
                        'min-w-0',
                        !isStacked && 'sm:w-64 sm:shrink-0',
                    )}
                >
                    {children}
                </div>
            )}
        </div>
    );
}
