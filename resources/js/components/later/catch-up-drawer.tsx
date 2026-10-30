import { router } from '@inertiajs/react';
import {
    ExternalLink,
    Megaphone,
    MessageSquare,
    Paperclip,
    Send,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Tip } from '@/components/later/tips';
import TodoMenu from '@/components/later/todo-menu';
import { moveTodo } from '@/components/later/your-day';
import type { AskLater } from '@/components/later/todo-menu';
import SectionLabel from '@/components/later/section-label';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import { formatTime, formatWhen, isDone, sourceLabels } from '@/lib/todos';
import { cn } from '@/lib/utils';
import { deliver } from '@/routes/todos';
import type { Todo, SnoozeOption } from '@/types';

/**
 * The short version of a thread, set apart on the ground colour.
 */
export function Tldr({
    label = 'TL;DR since you saved it',
    className,
    children,
}: {
    label?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'flex flex-col gap-2 rounded-card bg-background p-5',
                className,
            )}
        >
            <SectionLabel>{label}</SectionLabel>
            <div className="font-serif text-[19px] leading-[1.5]">
                {children}
            </div>
        </div>
    );
}

/**
 * What happened to a to-do, newest first: a time column and a line each.
 */
export function WhatChanged({
    events,
    today,
    action,
}: {
    events: { at: string; summary: string }[];
    today: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
                <SectionLabel>What changed</SectionLabel>
                {action}
            </div>
            <ol className="flex flex-col gap-2.5">
                {events.map((event) => (
                    <li
                        key={`${event.at}-${event.summary}`}
                        className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 text-[15px] leading-snug"
                    >
                        <span className="text-sm text-muted-foreground tabular-nums">
                            {formatTime(event.at, today).replace(
                                /^Late · /,
                                '',
                            )}
                        </span>
                        <span>{event.summary}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

/**
 * Everything about one to-do in a drawer on the right: its TL;DR, what changed, and what Later can do with
 * it. "Catch me up" keeps the drawer open while Later reads the thread, and the TL;DR updates in place.
 */
export default function CatchUpDrawer({
    todo,
    open,
    onOpenChange,
    today,
    now,
    snoozes,
    isWorking,
    onAsk,
}: {
    todo: Todo | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    today: string;
    now: string;
    snoozes: SnoozeOption[];
    isWorking: boolean;
    onAsk: AskLater;
}) {
    const [catchingUp, setCatchingUp] = useState<number | null>(null);

    if (!todo) {
        return null;
    }

    const done = isDone(todo);
    const hasThread = todo.can_wait_for_replies;
    const canNudge =
        hasThread && (todo.source === 'github' || todo.source === 'slack');
    const isCatchingUp = isWorking && catchingUp === todo.id;

    function ask(prompt?: string) {
        onOpenChange(false);
        onAsk(todo!, prompt);
    }

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                className="w-full gap-0 p-0 sm:max-w-[32rem]"
                onOpenAutoFocus={(event) => event.preventDefault()}
            >
                <div className="flex flex-col gap-3 px-6 pt-6 pr-28 sm:px-8 sm:pt-8 sm:pr-28">
                    <SectionLabel className={cn(hasThread && 'text-soft')}>
                        {hasThread ? 'Catch-up' : 'To-do'}
                    </SectionLabel>
                    <SheetTitle
                        className={cn(
                            'font-serif text-[28px] leading-tight font-normal break-words',
                            done && 'text-muted-foreground line-through',
                        )}
                    >
                        {todo.title}
                    </SheetTitle>
                    <SheetDescription className="text-sm leading-relaxed text-muted-foreground">
                        {done
                            ? `Done${todo.completed_reason ? ` · ${todo.completed_reason}` : ''}`
                            : formatWhen(todo, today)}
                        {' · '}saved from{' '}
                        {todo.source === 'web'
                            ? 'the web'
                            : sourceLabels[todo.source]}{' '}
                        on{' '}
                        {new Date(
                            `${todo.saved_at.replace(' ', 'T')}Z`,
                        ).toLocaleDateString('en-GB', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            timeZone: 'UTC',
                        })}
                    </SheetDescription>
                    {todo.unless_replied && !done && (
                        <p className="flex items-center gap-2 text-sm text-soft">
                            <span
                                aria-hidden
                                className="size-1.5 rounded-full bg-listening"
                            />
                            Stays quiet if someone replies first.
                        </p>
                    )}
                    {todo.source_url && (
                        <a
                            href={todo.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm text-primary underline decoration-primary/40 underline-offset-4 hover:text-primary-hover"
                        >
                            Open the thread
                            <ExternalLink className="size-3.5" />
                        </a>
                    )}
                </div>

                <div className="absolute top-4 right-16">
                    <TodoMenu
                        todo={todo}
                        snoozes={snoozes}
                        now={now}
                        onAsk={(item, prompt) => {
                            onOpenChange(false);
                            onAsk(item, prompt);
                        }}
                    />
                </div>

                <div className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto px-6 py-6 sm:px-8">
                    {todo.summary ? (
                        <Tldr
                            className={cn(
                                isCatchingUp && 'motion-safe:animate-pulse',
                            )}
                        >
                            {todo.summary}
                        </Tldr>
                    ) : hasThread ? (
                        <Tldr label="TL;DR">
                            <span className="text-muted-foreground italic">
                                {isCatchingUp
                                    ? 'Reading the thread…'
                                    : 'Nothing yet. Ask Later to read the thread and catch you up.'}
                            </span>
                        </Tldr>
                    ) : null}

                    {todo.notes && (
                        <div className="flex flex-col gap-2">
                            <SectionLabel>Notes</SectionLabel>
                            <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap text-soft">
                                {todo.notes}
                            </p>
                        </div>
                    )}

                    {todo.attachment_url &&
                        (todo.attachment_is_image ? (
                            <a
                                href={todo.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="block overflow-hidden rounded-card"
                            >
                                <img
                                    src={todo.attachment_url}
                                    alt={`Attachment for ${todo.title}`}
                                    className="max-h-64 w-full object-cover"
                                />
                            </a>
                        ) : (
                            <a
                                href={todo.attachment_url}
                                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-input px-4 text-sm text-soft hover:bg-accent hover:text-foreground"
                            >
                                <Paperclip className="size-4" /> The attachment
                            </a>
                        ))}

                    {todo.history && todo.history.length > 0 && (
                        <WhatChanged events={todo.history} today={today} />
                    )}

                    <div className="flex flex-wrap items-center gap-1">
                        {canNudge && !done && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    ask(
                                        `Nudge the thread of to-do #${todo.id}: ask whoever I'm waiting on for an update.`,
                                    )
                                }
                            >
                                <Megaphone /> Nudge the thread
                            </Button>
                        )}
                        {hasThread && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => ask()}
                            >
                                <MessageSquare /> Ask about it
                            </Button>
                        )}
                        {!done && (
                            <Button
                                variant="ghost"
                                size="sm"
                                title="Send it to your Telegram or Slack now, with its card and TL;DR"
                                onClick={() => {
                                    onOpenChange(false);
                                    router.post(
                                        deliver.url(todo.id),
                                        {},
                                        {
                                            preserveScroll: true,
                                            only: ['todos', 'flash'],
                                        },
                                    );
                                }}
                            >
                                <Send /> Deliver now
                            </Button>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 border-t border-border px-6 py-5 sm:px-8">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        {!done && (
                            <Button
                                onClick={() => {
                                    onOpenChange(false);
                                    moveTodo(todo.id, 'shipped', today, now);
                                }}
                            >
                                Mark it done
                            </Button>
                        )}
                        {hasThread ? (
                            <Button
                                variant="outline"
                                disabled={isCatchingUp}
                                onClick={() => {
                                    setCatchingUp(todo.id);
                                    onAsk(
                                        todo,
                                        `Catch me up on to-do #${todo.id}.`,
                                    );
                                }}
                            >
                                {isCatchingUp ? 'Catching up…' : 'Catch me up'}
                            </Button>
                        ) : (
                            <Button variant="outline" onClick={() => ask()}>
                                Ask Later about it
                            </Button>
                        )}
                    </div>
                    {hasThread && (
                        <Tip
                            id="catch_up"
                            className="size-11 shrink-0 justify-center"
                        />
                    )}
                </div>
            </SheetContent>
        </Sheet>
    );
}
