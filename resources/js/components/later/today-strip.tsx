import { ChevronDown, ChevronRight, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import FreshText from '@/components/later/fresh-text';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Clock } from '@/hooks/use-clock';
import {
    behind,
    countdown,
    formatTime,
    isDone,
    planFor,
    sourceLabels,
    timeOf,
} from '@/lib/todos';
import { addDays } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { Todo, SnoozeOption } from '@/types';

type DotState = 'done' | 'late' | 'next' | 'open';

/**
 * How far, in pixels, a drag has to travel before the card moves to the next to-do.
 */
const SWIPE_DISTANCE = 64;

/**
 * Where a to-do came from, in a few words: "saved from Slack", or "saved here" for your day.
 */
function savedFrom(todo: Todo): string {
    return todo.source === 'web'
        ? 'saved here'
        : `saved from ${sourceLabels[todo.source]}`;
}

/**
 * What your day shows at the top: one card for the to-do that matters now, big enough to act on, and a
 * dot for every to-do of the day under it. Late ones come first when nothing is next, and in the evening,
 * once the day is clear, it turns to tomorrow.
 *
 * Drag the card left or right, or press the arrow keys, to see the other to-dos of the day.
 *
 * Done, Snooze and Ask Later show when their handlers are given.
 *
 * With `isCompact`, the card is one line with Done, so the chat has room. Pressing the line calls `onExpand`.
 */
export default function TodayStrip({
    todos,
    today,
    clock,
    snoozes = [],
    onOpen,
    onDone,
    onSnooze,
    onAsk,
    onShowYourDay,
    isCompact = false,
    onExpand,
    className,
}: {
    todos: Todo[];
    today: string;
    clock: Pick<Clock, 'time' | 'hour'>;
    snoozes?: SnoozeOption[];
    onOpen: (id: number) => void;
    onDone?: (todo: Todo) => void;
    onSnooze?: (todo: Todo, snooze: string) => void;
    onAsk?: (todo: Todo) => void;
    onShowYourDay?: () => void;
    isCompact?: boolean;
    onExpand?: () => void;
    className?: string;
}) {
    const plan = planFor(todos, today, today);
    const open = plan.items.filter((todo) => !isDone(todo));
    const tomorrow = planFor(todos, addDays(today, 1), today);
    const showsTomorrow =
        clock.hour >= 18 &&
        open.length === 0 &&
        plan.late.length === 0 &&
        tomorrow.items.length > 0;
    const focus = showsTomorrow
        ? tomorrow.items[0]
        : (plan.next ?? plan.late[0] ?? null);
    const day = showsTomorrow ? tomorrow.items : [...plan.late, ...plan.items];

    const [viewedId, setViewedId] = useState<number | null>(null);
    const shown = day.find((todo) => todo.id === viewedId) ?? focus;
    const shownIndex = shown ? day.indexOf(shown) : -1;
    const isShownFocus = shown !== null && shown.id === focus?.id;
    const isShownDone = shown !== null && isDone(shown);
    const isShownLate = shown !== null && plan.late.includes(shown);
    const time = shown?.due_at ? timeOf(shown.due_at) : null;
    const left =
        shown && !showsTomorrow && !isShownLate && !isShownDone && time
            ? countdown(clock.time, time)
            : null;
    const late =
        shown && !showsTomorrow && !isShownLate && !isShownDone && time && !left
            ? behind(clock.time, time)
            : null;

    const label = isShownDone
        ? 'Done'
        : showsTomorrow
          ? `Tomorrow · ${time}`
          : isShownLate
            ? 'Late'
            : left
              ? `${isShownFocus ? 'Next' : 'Coming up'} · in ${left}`
              : late
                ? `Behind · ${late}`
                : `Due at ${time}`;

    const dots: { id: number; state: DotState }[] = day.map((todo) => ({
        id: todo.id,
        state: isDone(todo)
            ? 'done'
            : plan.late.includes(todo)
              ? 'late'
              : todo.id === focus?.id
                ? 'next'
                : 'open',
    }));
    const total = plan.items.length;
    const summary = showsTomorrow
        ? `All done today · ${tomorrow.items.length} tomorrow`
        : [
              total > 0 && `${plan.done} of ${total} done`,
              plan.late.length > 0 && `${plan.late.length} late`,
          ]
              .filter(Boolean)
              .join(' · ');
    const hasActions =
        !showsTomorrow && !isShownDone && (onDone || onSnooze || onAsk);

    const [offset, setOffset] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [isEntering, setIsEntering] = useState(false);
    const drag = useRef<{ x: number; y: number; isDragging: boolean } | null>(
        null,
    );
    const wasDragged = useRef(false);
    const card = useRef<HTMLDivElement>(null);

    /**
     * While dragging, the card follows the pointer straight through its style, so the strip does not re-render
     * on every pointer move. Releasing hands the position back to React.
     */
    function slideTo(x: number): void {
        if (card.current) {
            card.current.style.transform = `translateX(${x}px)`;
        }
    }

    useEffect(() => {
        if (!isEntering) {
            return;
        }

        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
                setIsEntering(false);
                setOffset(0);
            });
        });

        return () => cancelAnimationFrame(frame);
    }, [isEntering]);

    /**
     * Show the to-do before or after the one on the card, sliding it in from the side it comes from.
     */
    function move(step: -1 | 1): void {
        const target = day[shownIndex + step];

        if (!target) {
            setOffset(0);

            return;
        }

        setViewedId(target.id === focus?.id ? null : target.id);
        setOffset(step * 48);
        setIsEntering(true);
    }

    function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
        const startsOnMenu = (event.target as HTMLElement).closest(
            '[aria-haspopup]',
        );

        if (event.button !== 0 || day.length < 2 || startsOnMenu) {
            return;
        }

        drag.current = {
            x: event.clientX,
            y: event.clientY,
            isDragging: false,
        };
        wasDragged.current = false;
    }

    function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
        const start = drag.current;

        if (!start) {
            return;
        }

        if (event.buttons === 0) {
            handlePointerCancel();

            return;
        }

        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;

        if (!start.isDragging) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
                return;
            }

            if (Math.abs(dy) > Math.abs(dx)) {
                drag.current = null;

                return;
            }

            start.isDragging = true;
            setIsDragging(true);
            event.currentTarget.setPointerCapture(event.pointerId);
            window.getSelection()?.removeAllRanges();
        }

        const isAtEdge =
            (dx > 0 && shownIndex <= 0) ||
            (dx < 0 && shownIndex >= day.length - 1);

        slideTo(isAtEdge ? dx / 4 : dx);
    }

    function handlePointerUp(event: PointerEvent<HTMLDivElement>): void {
        const start = drag.current;
        drag.current = null;

        if (!start?.isDragging) {
            return;
        }

        const dx = event.clientX - start.x;
        wasDragged.current = true;
        setIsDragging(false);
        slideTo(0);

        if (dx <= -SWIPE_DISTANCE) {
            move(1);
        } else if (dx >= SWIPE_DISTANCE) {
            move(-1);
        } else {
            setOffset(0);
        }
    }

    function handlePointerCancel(): void {
        drag.current = null;
        setIsDragging(false);
        slideTo(0);
        setOffset(0);
    }

    function handleClickCapture(event: MouseEvent<HTMLDivElement>): void {
        if (wasDragged.current) {
            wasDragged.current = false;
            event.preventDefault();
            event.stopPropagation();
        }
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (!event.currentTarget.contains(event.target as Node)) {
            return;
        }

        if (event.key === 'ArrowLeft' && shownIndex > 0) {
            event.preventDefault();
            move(-1);
        } else if (event.key === 'ArrowRight' && shownIndex < day.length - 1) {
            event.preventDefault();
            move(1);
        }
    }

    /**
     * Run an action on the to-do, then bring the card back to the one that matters now.
     */
    function act(action: () => void): void {
        action();
        setViewedId(null);
    }

    return (
        <section
            aria-label={showsTomorrow ? 'Tomorrow' : 'Today'}
            className={cn('flex flex-col gap-2', className)}
        >
            {shown && isCompact ? (
                <div className="flex min-h-[52px] items-center gap-2 rounded-full border border-input bg-card py-1 pr-1.5 pl-1 motion-safe:animate-fade-in">
                    <button
                        type="button"
                        onClick={onExpand}
                        aria-label={`Show the to-do: ${shown.title}`}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-3 text-left transition-colors duration-(--motion-fast) ease-out hover:bg-accent"
                    >
                        <span
                            className={cn(
                                'shrink-0 text-[11px] font-semibold tracking-[0.08em] uppercase',
                                isShownDone
                                    ? 'text-muted-foreground'
                                    : isShownLate
                                      ? 'text-late'
                                      : isShownFocus
                                        ? 'text-primary'
                                        : 'text-muted-foreground',
                            )}
                        >
                            {label}
                        </span>
                        <span
                            className={cn(
                                'min-w-0 flex-1 truncate font-serif text-[18px]',
                                isShownDone &&
                                    'text-muted-foreground line-through',
                            )}
                        >
                            {shown.title}
                        </span>
                        <ChevronDown className="size-4 shrink-0 text-soft" />
                    </button>
                    {hasActions && onDone && (
                        <Button
                            size="sm"
                            onClick={() => act(() => onDone(shown))}
                        >
                            <Check strokeWidth={2.6} />
                            Done
                        </Button>
                    )}
                </div>
            ) : shown ? (
                <div
                    key={shown.id}
                    ref={card}
                    role="group"
                    aria-roledescription="to-do"
                    aria-label={
                        day.length > 1
                            ? `${shownIndex + 1} of ${day.length}`
                            : undefined
                    }
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerCancel}
                    onClickCapture={handleClickCapture}
                    onKeyDown={handleKeyDown}
                    style={{ transform: `translateX(${offset}px)` }}
                    className={cn(
                        'flex touch-pan-y flex-col gap-1 rounded-[24px] border border-input bg-card p-4 shadow-[0_24px_48px_-28px_color-mix(in_oklab,var(--primary)_18%,transparent)] motion-safe:animate-fade-up sm:p-5',
                        !isDragging &&
                            !isEntering &&
                            'transition-transform duration-(--motion-travel) ease-out',
                        isDragging && 'select-none',
                    )}
                >
                    <span
                        aria-live="polite"
                        className={cn(
                            'text-[11px] font-semibold tracking-[0.08em] uppercase',
                            isShownDone
                                ? 'text-muted-foreground'
                                : isShownLate
                                  ? 'text-late'
                                  : isShownFocus
                                    ? 'text-primary'
                                    : 'text-muted-foreground',
                        )}
                    >
                        {label}
                    </span>
                    <button
                        type="button"
                        onClick={() => onOpen(shown.id)}
                        className={cn(
                            'w-fit max-w-full text-left font-serif text-[23px] leading-tight break-words transition-colors duration-(--motion-fast) ease-out hover:text-primary-hover sm:text-[28px]',
                            isShownDone && 'text-muted-foreground line-through',
                        )}
                    >
                        <FreshText value={shown.title} />
                    </button>
                    <span className="truncate text-[13px] text-muted-foreground">
                        {shown.due_at &&
                            `${
                                isShownLate || showsTomorrow
                                    ? formatTime(shown.due_at, today)
                                    : time
                            } · `}
                        {savedFrom(shown)}
                        {shown.unless_replied && ' · unless someone replies'}
                    </span>

                    {hasActions && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-3">
                            {onDone && (
                                <Button
                                    size="sm"
                                    onClick={() => act(() => onDone(shown))}
                                >
                                    <Check strokeWidth={2.6} />
                                    Done
                                </Button>
                            )}
                            {onSnooze && snoozes.length > 0 && (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button size="sm" variant="outline">
                                            Snooze
                                            <ChevronDown className="size-3.5" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        align="start"
                                        className="w-48"
                                    >
                                        {snoozes.map((snooze) => (
                                            <DropdownMenuItem
                                                key={snooze.value}
                                                onSelect={() =>
                                                    act(() =>
                                                        onSnooze(
                                                            shown,
                                                            snooze.value,
                                                        ),
                                                    )
                                                }
                                            >
                                                {snooze.label}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                            {onAsk && (
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => onAsk(shown)}
                                >
                                    Ask Later
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            ) : (
                <p className="flex min-h-11 items-center gap-2 px-1 font-serif text-lg text-muted-foreground italic motion-safe:animate-fade-in">
                    {total > 0
                        ? `All ${total} done for today. Enjoy the quiet.`
                        : 'Nothing due today. Enjoy the quiet.'}
                </p>
            )}

            {(dots.length > 0 || onShowYourDay) && (
                <DotsRow
                    dots={dots}
                    shownId={shown?.id ?? null}
                    summary={summary}
                    onShowYourDay={onShowYourDay}
                />
            )}
        </section>
    );
}

/**
 * The day as dots, one per todo: filled when done, red when late, amber around the one that is next,
 * and drawn longer for the one on the card.
 */
function DotsRow({
    dots,
    shownId,
    summary,
    onShowYourDay,
}: {
    dots: { id: number; state: DotState }[];
    shownId: number | null;
    summary: string;
    onShowYourDay?: () => void;
}) {
    const shown = dots.slice(0, 10);
    const content = (
        <>
            <span aria-hidden className="flex shrink-0 items-center gap-1.5">
                {shown.map((dot) => (
                    <span
                        key={`${dot.id}-${dot.state}`}
                        className={cn(
                            'h-2 w-2 rounded-full transition-[width] duration-(--motion-ui) ease-out motion-safe:animate-pop-in',
                            dots.length > 1 && dot.id === shownId && 'w-4',
                            dot.state === 'done' && 'bg-soft',
                            dot.state === 'late' && 'bg-late',
                            dot.state === 'next' &&
                                'border-[1.5px] border-primary',
                            dot.state === 'open' &&
                                'border-[1.5px] border-input',
                        )}
                    />
                ))}
                {dots.length > shown.length && (
                    <span className="text-xs text-muted-foreground">
                        +{dots.length - shown.length}
                    </span>
                )}
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
                {summary}
            </span>
        </>
    );

    if (!onShowYourDay) {
        return (
            <div className="flex min-h-11 items-center gap-3 px-2">
                {content}
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={onShowYourDay}
            className="flex min-h-11 items-center gap-3 rounded-full px-2 text-left transition-colors duration-(--motion-fast) ease-out hover:bg-card"
        >
            {content}
            <span className="flex shrink-0 items-center gap-0.5 text-[13px] text-soft">
                Your day
                <ChevronRight className="size-3.5" />
            </span>
        </button>
    );
}
