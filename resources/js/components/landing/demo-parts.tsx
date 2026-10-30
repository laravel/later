import { Check, Paperclip } from 'lucide-react';
import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    typingDuration,
    usePrefersReducedMotion,
    useSequence,
    useTyping,
} from '@/components/landing/motion';
import { Mark } from '@/components/later/mark';
import SectionLabel from '@/components/later/section-label';
import { ToolChip } from '@/components/later/tool-chip';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const enterClassName =
    'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300';

/**
 * Keeps a beat of a scene in the layout from the start, and shows it once its time has come.
 */
export function Reveal({
    show,
    className,
    children,
}: {
    show: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            aria-hidden={!show}
            className={cn(
                'transition-[opacity,translate] duration-(--motion-ui) ease-out motion-reduce:transition-none',
                show
                    ? 'translate-y-0 opacity-100'
                    : 'invisible translate-y-1.5 opacity-0',
                className,
            )}
        >
            {children}
        </div>
    );
}

/**
 * The frame of a conversation somewhere else: a GitHub issue, a Slack thread or a Telegram chat.
 */
export function Window({
    icon: Icon,
    title,
    meta,
    className,
    children,
}: {
    icon: LucideIcon;
    title: ReactNode;
    meta?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'flex min-w-0 flex-col rounded-card bg-card',
                className,
            )}
        >
            <div className="flex min-w-0 items-center gap-2.5 border-b border-border px-4 py-3">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate text-[13px] font-semibold">
                    {title}
                </span>
                {meta && (
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                        {meta}
                    </span>
                )}
            </div>
            <div className="flex min-w-0 flex-col gap-4 p-4">{children}</div>
        </div>
    );
}

/**
 * One message in a thread, with who sent it.
 */
export function Message({
    author,
    note,
    isBot = false,
    className,
    children,
}: {
    author: string;
    note?: string;
    isBot?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('flex min-w-0 gap-3', className)}>
            <span
                aria-hidden
                className={cn(
                    'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold uppercase',
                    isBot ? 'bg-background' : 'bg-accent text-soft',
                )}
            >
                {isBot ? <Mark className="text-[17px]" /> : author.slice(0, 1)}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                        {author}
                    </span>
                    {note && <span> · {note}</span>}
                </span>
                <div className="min-w-0 text-sm leading-relaxed break-words text-soft">
                    {children}
                </div>
            </div>
        </div>
    );
}

/**
 * A message the visitor watches being typed, with a blinking caret while it is.
 */
export function TypedText({ text, active }: { text: string; active: boolean }) {
    const reduced = usePrefersReducedMotion();
    const { typed, isTyping } = useTyping(text, active, reduced);

    return (
        <span className="text-sm text-foreground">
            <span className="sr-only">{text}</span>
            <span aria-hidden>
                {highlightMention(typed)}
                {isTyping && (
                    <span className="ml-0.5 inline-block h-3.5 w-px animate-pulse bg-primary align-middle" />
                )}
                {!active && <span>&nbsp;</span>}
            </span>
        </span>
    );
}

function highlightMention(text: string): ReactNode {
    if (!text.startsWith('@later')) {
        return text;
    }

    return (
        <>
            <span className="font-semibold text-primary-hover">
                {text.slice(0, 6)}
            </span>
            {text.slice(6)}
        </>
    );
}

/**
 * A quiet line where time passes between saving and delivery.
 */
export function TimeDivider({ label, note }: { label: string; note: string }) {
    return (
        <div className="flex items-center gap-4 py-1">
            <span className="h-px flex-1 bg-border" />
            <span className="flex flex-col items-center gap-1.5 text-center">
                <span className="font-serif text-[22px] leading-none italic">
                    {label}
                </span>
                <SectionLabel>{note}</SectionLabel>
            </span>
            <span className="h-px flex-1 bg-border" />
        </div>
    );
}

/**
 * The agent at work: which tools it is calling right now, or that it has finished.
 */
export function ToolStatus({
    tools,
    done,
    note,
}: {
    tools: string[];
    done: boolean;
    note?: string;
}) {
    return (
        <div
            className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
            role="status"
        >
            <ToolChip
                state={done ? 'done' : 'running'}
                className="bg-background font-mono"
            >
                {tools.join(' · ')}
            </ToolChip>
            {note && (
                <span className="text-xs text-muted-foreground">{note}</span>
            )}
        </div>
    );
}

export type CardAction = 'open' | 'snooze' | 'tomorrow' | 'done';

const cardActions: { action: CardAction; label: string }[] = [
    { action: 'open', label: 'Open' },
    { action: 'snooze', label: 'Snooze 1h' },
    { action: 'tomorrow', label: 'Tomorrow' },
];

/**
 * The card Later sends when something is due, with buttons that really respond.
 */
export function DeliveryCard({
    source,
    savedOn,
    via,
    title,
    newComments,
    tldr,
    attachment,
    outcomes,
    autoAction,
}: {
    source: string;
    savedOn: string;
    via: string;
    title: string;
    newComments?: string;
    tldr: string;
    attachment?: string;
    outcomes: Record<CardAction, string>;
    autoAction?: CardAction | null;
}) {
    const [chosen, setChosen] = useState<CardAction | null>(null);
    const action = chosen ?? autoAction ?? null;
    const isDone = action === 'done';

    return (
        <div className="flex flex-col gap-4 rounded-card border border-border bg-background p-4 sm:p-5">
            <div className="flex flex-col gap-1.5">
                <SectionLabel>
                    Delivered via {via} · saved from {source}, {savedOn}
                </SectionLabel>
                <span
                    className={cn(
                        'text-[17px] leading-snug font-semibold break-words transition-colors duration-(--motion-ui)',
                        isDone && 'text-muted-foreground line-through',
                    )}
                >
                    {title}
                </span>
                {newComments && (
                    <span className="text-[13px] text-muted-foreground">
                        {newComments}
                    </span>
                )}
            </div>

            <p className="font-serif text-[17px] leading-[1.5] text-soft">
                {tldr}
            </p>

            {attachment && (
                <span className="flex w-fit items-center gap-1.5 rounded-full border border-input px-3 py-1 text-xs text-soft">
                    <Paperclip className="size-3" />
                    {attachment}
                </span>
            )}

            <div className="flex flex-wrap gap-2">
                <Button
                    size="sm"
                    aria-pressed={isDone}
                    onClick={() => setChosen('done')}
                >
                    {isDone && <Check />}
                    Done
                </Button>
                {cardActions.map(({ action: value, label }) => (
                    <Button
                        key={value}
                        size="sm"
                        variant="outline"
                        aria-pressed={action === value}
                        className={cn(
                            action === value && 'border-soft/60 bg-accent',
                        )}
                        onClick={() => setChosen(value)}
                    >
                        {label}
                    </Button>
                ))}
            </div>

            <p
                className="min-h-5 text-xs text-muted-foreground"
                aria-live="polite"
            >
                {action
                    ? outcomes[action]
                    : 'Try the buttons. They run plain PHP, no AI.'}
            </p>
        </div>
    );
}

/**
 * A short exchange in the DM after delivery: the visitor's reply, the tools it triggers and the answer.
 */
export function FollowUp({
    reply,
    tools,
    answer,
    autoStart,
}: {
    reply: string;
    tools: string[];
    answer: string;
    autoStart: boolean;
}) {
    const reduced = usePrefersReducedMotion();
    const [clicked, setClicked] = useState(false);
    const started = clicked || autoStart;
    const beat = useSequence(started, [typingDuration(reply), 1300], reduced);

    if (!started) {
        return (
            <button
                type="button"
                onClick={() => setClicked(true)}
                className="flex min-h-11 w-fit items-center rounded-full border border-input px-4 text-[13px] text-soft transition-colors hover:bg-accent hover:text-foreground"
            >
                Reply “{reply}”
            </button>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <div className="ml-auto max-w-[85%] rounded-[20px] bg-accent px-4 py-2.5">
                <TypedText text={reply} active />
            </div>
            <Reveal show={beat >= 1}>
                <ToolStatus
                    tools={tools}
                    done={beat >= 2}
                    note="memory: this thread"
                />
            </Reveal>
            <Reveal show={beat >= 2}>
                <Message author="later" isBot>
                    {answer}
                </Message>
            </Reveal>
        </div>
    );
}

/**
 * What Later asks before it posts anything in your name.
 */
export function ApprovalSlip({
    destination,
    draft,
    decision,
    onDecide,
}: {
    destination: string;
    draft: string;
    decision: 'approved' | 'rejected' | null;
    onDecide: (decision: 'approved' | 'rejected') => void;
}) {
    return (
        <div className="flex flex-col gap-4 rounded-card border border-border bg-background p-4 sm:p-5">
            <div className="flex items-center gap-2">
                <SectionLabel>Needs your OK</SectionLabel>
                {decision && (
                    <span
                        className={cn(
                            'ml-auto flex items-center gap-1.5 text-xs font-medium',
                            decision === 'approved'
                                ? 'text-listening'
                                : 'text-muted-foreground',
                            enterClassName,
                        )}
                    >
                        <span
                            aria-hidden
                            className={cn(
                                'size-1.5 rounded-full',
                                decision === 'approved'
                                    ? 'bg-listening'
                                    : 'border border-muted-foreground',
                            )}
                        />
                        {decision === 'approved' ? 'Approved' : 'Rejected'}
                    </span>
                )}
            </div>
            <p className="font-serif text-[19px] leading-[1.5] text-soft">
                Shall I post this in{' '}
                <span className="text-foreground">{destination}</span> for you?
            </p>
            <p className="rounded-2xl bg-card px-4 py-3 text-sm">{draft}</p>
            <div className="flex gap-2">
                <Button
                    size="sm"
                    disabled={decision !== null}
                    onClick={() => onDecide('approved')}
                >
                    Approve
                </Button>
                <Button
                    size="sm"
                    variant="outline"
                    disabled={decision !== null}
                    onClick={() => onDecide('rejected')}
                >
                    Not now
                </Button>
            </div>
        </div>
    );
}
