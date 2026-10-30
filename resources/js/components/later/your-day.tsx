import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import FreshText from '@/components/later/fresh-text';
import QuickAdd from '@/components/later/quick-add';
import TodoMenu from '@/components/later/todo-menu';
import type { AskLater } from '@/components/later/todo-menu';
import {
    behind,
    countdown,
    formatTime,
    isDone,
    isLate,
    movedTo,
    planFor,
    sourceLabels,
    timeOf,
} from '@/lib/todos';
import { MAX_DAYS_AHEAD } from '@/lib/time';
import { cn } from '@/lib/utils';
import { move, update } from '@/routes/todos';
import type { ColumnValue, Todo, SnoozeOption } from '@/types';

export type Adding = {
    column: Exclude<ColumnValue, 'shipped'>;
    /** The day it goes on, when that is after today. */
    day?: string;
    file: File | null;
};

/**
 * How many days the strip shows: today and the 7 days after, as far ahead as a to-do can be due.
 */
const DAYS_AHEAD = MAX_DAYS_AHEAD + 1;

/**
 * Move a to-do to another day, at the same time of day, straight away, and tell the server after.
 */
function moveToDay(todo: Todo, day: string): void {
    const time = todo.due_at ? timeOf(todo.due_at) : '09:00';

    router
        .optimistic<{ todos: Todo[] }>((props) => ({
            todos: props.todos.map((item) =>
                item.id === todo.id
                    ? {
                          ...item,
                          column: 'someday',
                          due_at: `${day} ${time}`,
                          completed_at: null,
                          completed_reason: null,
                      }
                    : item,
            ),
        }))
        .patch(
            update.url(todo.id),
            { due_at: `${day}T${time}` },
            { preserveScroll: true, only: ['todos'] },
        );
}

/**
 * The "Y-m-d" day a number of days after the given one.
 */
function addDays(day: string, count: number): string {
    const date = new Date(`${day}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + count);

    return date.toISOString().slice(0, 10);
}

/**
 * A "Y-m-d" day in words, such as "Wed" or "28 October".
 */
function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
    return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
        ...options,
        timeZone: 'UTC',
    });
}

/**
 * Move a to-do to another column straight away, at the time the server will give it, and tell the server after.
 */
export function moveTodo(
    todoId: number,
    column: ColumnValue,
    today: string,
    now: string,
): void {
    router
        .optimistic<{ todos: Todo[] }>((props) => ({
            todos: props.todos.map((item) =>
                item.id === todoId ? movedTo(item, column, today, now) : item,
            ),
        }))
        .patch(
            move.url(todoId),
            { column },
            { preserveScroll: true, only: ['todos'] },
        );
}

/**
 * The column a finished to-do goes back to when it is opened again.
 */
function reopenedColumn(todo: Todo, today: string): ColumnValue {
    return todo.due_at && todo.due_at.split(' ')[0] > today
        ? 'someday'
        : 'today';
}

/**
 * The second line of a row: when it is due, then where it came from, whether it waits for replies, and what
 * came with it.
 */
function metaFor(todo: Todo, today: string, now: string): string[] {
    if (isDone(todo)) {
        return [todo.completed_reason ?? 'Done'];
    }

    const day = todo.due_at?.split(' ')[0];
    const time = todo.due_at ? timeOf(todo.due_at) : null;
    const left = day === today && time ? countdown(now, time) : null;
    const late = day === today && time && !left ? behind(now, time) : null;

    return [
        todo.due_at === null
            ? 'No date'
            : day === today
              ? left
                  ? `${time} · in ${left}`
                  : late
                    ? `${time} · ${late} behind`
                    : time!
              : formatTime(todo.due_at, today),
        todo.source !== 'web' && sourceLabels[todo.source],
        todo.unless_replied && 'unless someone replies',
        todo.has_attachment && '1 file',
    ].filter((part): part is string => typeof part === 'string');
}

/**
 * The circle in front of a todo: tap it to finish the to-do, or to open a finished one again.
 */
function DoneCircle({
    state,
    title,
    onToggle,
}: {
    state: 'done' | 'late' | 'next' | 'open';
    title: string;
    onToggle?: () => void;
}) {
    const circle = (
        <span
            className={cn(
                'flex size-[22px] items-center justify-center rounded-full border-[1.5px] transition-colors duration-(--motion-fast) ease-out',
                state === 'done' && 'border-transparent bg-accent',
                state === 'late' && 'border-late',
                state === 'next' && 'border-primary',
                state === 'open' && 'border-input',
                onToggle &&
                    state !== 'done' &&
                    'group-hover/circle:border-listening group-hover/circle:bg-listening/10',
            )}
        >
            <Check
                key={state}
                strokeWidth={2.6}
                className={cn(
                    'size-3 text-listening',
                    state === 'done'
                        ? 'motion-safe:animate-pop-in'
                        : 'opacity-0 group-hover/circle:opacity-100',
                )}
            />
        </span>
    );

    if (!onToggle) {
        return (
            <span className="flex size-11 shrink-0 items-center justify-center">
                {circle}
            </span>
        );
    }

    return (
        <button
            type="button"
            onClick={onToggle}
            aria-label={
                state === 'done'
                    ? `Open "${title}" again`
                    : `Mark "${title}" done`
            }
            className="group/circle relative z-10 -my-1 flex size-11 shrink-0 items-center justify-center rounded-full"
        >
            {circle}
        </button>
    );
}

/**
 * One to-do in your day: a circle to finish it, its title over when it is due, and its menu. Pressing it
 * opens the to-do.
 */
export function TodoRow({
    todo,
    today,
    now,
    isNext = false,
    isNew = false,
    snoozes,
    onOpen,
    onToggle,
    onAsk,
}: {
    todo: Todo;
    today: string;
    now: string;
    isNext?: boolean;
    isNew?: boolean;
    snoozes?: SnoozeOption[];
    onOpen: (id: number) => void;
    onToggle?: () => void;
    onAsk?: AskLater;
}) {
    const [isDragging, setIsDragging] = useState(false);
    const done = isDone(todo);
    const late = isLate(todo, today);
    const isPending = todo.id < 0;
    const [when, ...meta] = metaFor(todo, today, now);

    return (
        <li
            id={`todo-${todo.id}`}
            aria-busy={isPending || undefined}
            draggable={!isPending}
            onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', String(todo.id));
                event.dataTransfer.effectAllowed = 'move';
                setIsDragging(true);
            }}
            onDragEnd={() => setIsDragging(false)}
            className={cn(
                'group relative flex min-h-15 items-center gap-1 py-1.5 pr-1.5 pl-1 transition-colors duration-(--motion-fast) ease-out hover:bg-accent/50 active:cursor-grabbing',
                isNew && 'motion-safe:animate-glow',
                isDragging && 'opacity-40',
                isPending && 'pointer-events-none opacity-60',
            )}
        >
            <DoneCircle
                state={done ? 'done' : late ? 'late' : isNext ? 'next' : 'open'}
                title={todo.title}
                onToggle={isPending ? undefined : onToggle}
            />

            <button
                type="button"
                onClick={() => onOpen(todo.id)}
                className="flex min-w-0 flex-1 flex-col gap-0.5 py-1 text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
            >
                <span
                    className={cn(
                        'text-[15px] leading-snug break-words transition-colors duration-(--motion-ui)',
                        isNext && 'font-medium',
                        done && 'text-muted-foreground line-through',
                    )}
                >
                    <FreshText value={todo.title} />
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    {todo.unless_replied && !done && (
                        <span
                            aria-hidden
                            className="size-1.5 shrink-0 rounded-full bg-listening"
                        />
                    )}
                    <span className="truncate">
                        <FreshText
                            value={todo.due_at}
                            className={cn(
                                'tabular-nums',
                                late && 'text-late',
                                isNext && 'text-primary',
                            )}
                        >
                            {when}
                        </FreshText>
                        {meta.map((part) => ` · ${part}`)}
                    </span>
                </span>
            </button>

            {snoozes && onAsk && !isPending ? (
                <TodoMenu
                    todo={todo}
                    snoozes={snoozes}
                    now={now}
                    onAsk={onAsk}
                    className="relative z-10 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 sm:data-[state=open]:opacity-100"
                />
            ) : (
                <span className="size-11 shrink-0" />
            )}
        </li>
    );
}

function Empty({ children }: { children: ReactNode }) {
    return (
        <p className="px-4 py-3 font-serif text-[17px] text-muted-foreground italic">
            {children}
        </p>
    );
}

/**
 * What the list shows: a "Y-m-d" day from the strip, or the To-dos or Done list.
 */
type View = string;

/**
 * The three tabs at the top of your day.
 */
const sections = [
    { id: 'week', label: 'This week' },
    { id: 'someday', label: 'To-dos' },
    { id: 'shipped', label: 'Done' },
] as const;

/**
 * Your day as a strip of days: today and the 7 days after, each with a dot for every open
 * to-do. Tap a day to see it. Today lists what is late first, then the day in order with the next one lit,
 * and finished ones last. To-dos without a day, and the ones done this week, have tabs of their own. Tap a circle
 * to finish a to-do. To-dos can be dragged onto a day or a tab to move them there, and files dropped on a day or
 * the list to save them.
 */
export default function YourDay({
    todos,
    snoozes,
    today,
    now,
    newIds,
    adding,
    onAddingChange,
    onOpen,
    onAsk,
    className,
}: {
    todos: Todo[];
    snoozes: SnoozeOption[];
    today: string;
    now: string;
    newIds: Set<number>;
    adding: Adding | null;
    onAddingChange: (adding: Adding | null) => void;
    onOpen: (id: number) => void;
    onAsk: AskLater;
    className?: string;
}) {
    const [selected, setSelected] = useState<View>(today);
    const [target, setTarget] = useState<View | null>(null);
    const selectedDay = useRef<HTMLButtonElement>(null);
    const [lastWeekDay, setLastWeekDay] = useState(today);
    const [lastAdding, setLastAdding] = useState<Adding | null>(null);
    const days = Array.from({ length: DAYS_AHEAD }, (_, index) =>
        addDays(today, index),
    );
    const lastDay = days[days.length - 1];
    const current =
        selected === 'someday' ||
        selected === 'shipped' ||
        days.includes(selected)
            ? selected
            : today;
    const plan = planFor(todos, today, today);
    const todayList = [
        ...plan.late,
        ...plan.items.filter((todo) => !isDone(todo)),
        ...plan.items.filter(isDone),
    ];
    const someday = todos
        .filter(
            (todo) =>
                todo.column === 'someday' &&
                (todo.due_at === null || todo.due_at.split(' ')[0] > lastDay),
        )
        .sort((a, b) => (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999'));
    const done = todos
        .filter(isDone)
        .sort((a, b) =>
            (b.completed_at ?? '').localeCompare(a.completed_at ?? ''),
        );

    /**
     * The to-dos of a day of the strip: today's whole plan, or what is due on a later day.
     */
    function listFor(day: string): Todo[] {
        return day === today ? todayList : planFor(todos, day, today).items;
    }

    /**
     * Adding a to-do, with N or a dropped file, shows where it goes, in the same paint.
     */
    if (adding !== lastAdding) {
        setLastAdding(adding);

        if (adding) {
            setSelected(
                adding.day ?? (adding.column === 'today' ? today : 'someday'),
            );
        }
    }

    useEffect(() => {
        selectedDay.current?.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
        });
    }, [current]);

    function addingTo(view: View): Omit<Adding, 'file'> {
        if (view === today) {
            return { column: 'today' };
        }

        return view === 'someday'
            ? { column: 'someday' }
            : { column: 'someday', day: view };
    }

    function dropped(view: View, event: DragEvent) {
        event.preventDefault();
        setTarget(null);

        const file = event.dataTransfer.files[0];

        if (file) {
            if (view !== 'shipped') {
                onAddingChange({ ...addingTo(view), file });
            }

            return;
        }

        const todoId = Number(event.dataTransfer.getData('text/plain'));
        const todo = todos.find(({ id }) => id === todoId);

        if (!todo) {
            return;
        }

        if (view === 'someday' || view === 'shipped') {
            if (todo.column !== view) {
                moveTodo(todoId, view, today, now);
            }
        } else if (view === today) {
            if (todo.column !== 'today') {
                moveTodo(todoId, 'today', today, now);
            }
        } else if (isDone(todo) || todo.due_at?.split(' ')[0] !== view) {
            moveToDay(todo, view);
        }
    }

    function dragOver(view: View, event: DragEvent) {
        if (view === 'shipped' && event.dataTransfer.types.includes('Files')) {
            return;
        }

        event.preventDefault();
        setTarget(view);
    }

    function dropTarget(view: View) {
        return {
            onDragOver: (event: DragEvent) => dragOver(view, event),
            onDragLeave: () => setTarget(null),
            onDrop: (event: DragEvent) => dropped(view, event),
        };
    }

    const row = (todo: Todo) => (
        <TodoRow
            key={todo.id}
            todo={todo}
            today={today}
            now={now}
            isNext={todo.id === plan.next?.id}
            isNew={newIds.has(todo.id)}
            snoozes={snoozes}
            onOpen={onOpen}
            onToggle={() =>
                moveTodo(
                    todo.id,
                    isDone(todo) ? reopenedColumn(todo, today) : 'shipped',
                    today,
                    now,
                )
            }
            onAsk={onAsk}
        />
    );

    const list = (items: Todo[]) =>
        items.length > 0 && (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card/60">
                {items.map(row)}
            </ul>
        );

    const quickAdd = (view: View) => {
        const { column, day } = addingTo(view);
        const isOpen =
            adding !== null && adding.column === column && adding.day === day;

        return (
            <QuickAdd
                key={view}
                column={column}
                day={day}
                today={today}
                now={now}
                file={isOpen ? adding.file : null}
                isOpen={isOpen}
                onOpenChange={(open) =>
                    onAddingChange(open ? { column, day, file: null } : null)
                }
            />
        );
    };

    const isDay = current !== 'someday' && current !== 'shipped';
    const section = isDay ? 'week' : current;

    if (isDay && current !== lastWeekDay) {
        setLastWeekDay(current);
    }

    /**
     * Open a tab: This week comes back to the day you last looked at.
     */
    function show(id: (typeof sections)[number]['id']) {
        setSelected(
            id === 'week'
                ? days.includes(lastWeekDay)
                    ? lastWeekDay
                    : today
                : id,
        );
    }
    const items = isDay
        ? listFor(current)
        : current === 'someday'
          ? someday
          : done;
    const weekday = isDay ? formatDay(current, { weekday: 'long' }) : '';
    const title =
        current === today
            ? 'Today'
            : current === addDays(today, 1)
              ? 'Tomorrow'
              : isDay
                ? weekday
                : current === 'someday'
                  ? 'To-dos'
                  : 'Done this week';

    return (
        <div className={cn('flex flex-col gap-4', className)}>
            <div
                role="tablist"
                aria-label="Your to-dos"
                className="flex gap-1 rounded-full border border-border bg-card p-1"
            >
                {sections.map(({ id, label }) => {
                    const count =
                        id === 'someday'
                            ? someday.length
                            : id === 'shipped'
                              ? done.length
                              : 0;
                    const view = id === 'week' ? today : id;

                    return (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            id={`your-day-section-${id}`}
                            aria-selected={section === id}
                            aria-controls="your-day-section-panel"
                            onClick={() => show(id)}
                            {...dropTarget(view)}
                            className={cn(
                                'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm transition-colors duration-(--motion-fast) ease-out',
                                section === id
                                    ? 'bg-accent font-medium text-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                                target === view &&
                                    id !== 'week' &&
                                    'ring-1 ring-primary/70 ring-inset',
                            )}
                        >
                            {label}
                            {count > 0 && (
                                <FreshText
                                    value={count}
                                    className="text-muted-foreground tabular-nums"
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            <div
                id="your-day-section-panel"
                role="tabpanel"
                aria-labelledby={`your-day-section-${section}`}
                className="flex flex-col gap-4"
            >
                {isDay && (
                    <div
                        role="tablist"
                        aria-label="This week"
                        className="-mx-1 flex [scrollbar-width:none] gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] px-1 py-0.5"
                    >
                        {days.map((day) => {
                            const isSelected = day === current;
                            const open = listFor(day).filter(
                                (todo) => !isDone(todo),
                            );
                            const hasLate =
                                day === today && plan.late.length > 0;

                            return (
                                <button
                                    key={day}
                                    ref={isSelected ? selectedDay : undefined}
                                    type="button"
                                    role="tab"
                                    id={`your-day-tab-${day}`}
                                    aria-selected={isSelected}
                                    aria-controls="your-day-panel"
                                    aria-label={`${day === today ? 'Today, ' : ''}${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}${open.length > 0 ? `, ${open.length} open` : ''}`}
                                    onClick={() => setSelected(day)}
                                    {...dropTarget(day)}
                                    className={cn(
                                        'flex min-h-[72px] w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border transition-colors duration-(--motion-fast) ease-out',
                                        isSelected
                                            ? 'border-input bg-accent'
                                            : 'border-transparent hover:bg-accent/50',
                                        target === day &&
                                            'ring-1 ring-primary/70 ring-inset',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'text-[11px] font-semibold tracking-[0.06em] uppercase',
                                            day === today
                                                ? 'text-primary'
                                                : isSelected
                                                  ? 'text-foreground'
                                                  : 'text-muted-foreground',
                                        )}
                                    >
                                        {day === today
                                            ? 'Today'
                                            : formatDay(day, {
                                                  weekday: 'short',
                                              })}
                                    </span>
                                    <span
                                        className={cn(
                                            'text-lg leading-none tabular-nums',
                                            isSelected
                                                ? 'text-foreground'
                                                : 'text-soft',
                                        )}
                                    >
                                        {Number(day.slice(8))}
                                    </span>
                                    <span
                                        aria-hidden
                                        className="flex h-1 gap-[3px]"
                                    >
                                        {open.slice(0, 3).map((todo, index) => (
                                            <span
                                                key={todo.id}
                                                className={cn(
                                                    'size-1 rounded-full',
                                                    hasLate && index === 0
                                                        ? 'bg-late'
                                                        : 'bg-muted-foreground',
                                                )}
                                            />
                                        ))}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                <div
                    key={current}
                    id="your-day-panel"
                    role={isDay ? 'tabpanel' : undefined}
                    aria-labelledby={
                        isDay ? `your-day-tab-${current}` : undefined
                    }
                    onDragOver={(event) => dragOver(current, event)}
                    onDragLeave={(event) => {
                        if (
                            !event.currentTarget.contains(
                                event.relatedTarget as Node | null,
                            )
                        ) {
                            setTarget(null);
                        }
                    }}
                    onDrop={(event) => dropped(current, event)}
                    className={cn(
                        'flex flex-col gap-2 rounded-card transition-shadow duration-(--motion-fast) motion-safe:animate-fade-in',
                        target === current && 'ring-1 ring-primary/60',
                    )}
                >
                    <div className="flex items-baseline justify-between gap-3 px-1">
                        <h3 className="font-serif text-[26px] leading-tight text-balance">
                            {title}
                        </h3>
                        {isDay && (
                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                {formatDay(current, {
                                    day: 'numeric',
                                    month: 'long',
                                })}
                            </span>
                        )}
                    </div>

                    {list(items)}

                    {current === today && (
                        <>
                            {todayList.length === 0 &&
                                !(
                                    adding?.column === 'today' && !adding.day
                                ) && (
                                    <Empty>
                                        Nothing due today. Enjoy the quiet.
                                    </Empty>
                                )}
                            {todayList.length > 0 &&
                                todayList.every(isDone) && (
                                    <Empty>All done for today.</Empty>
                                )}
                        </>
                    )}

                    {isDay &&
                        current !== today &&
                        items.length === 0 &&
                        adding?.day !== current && (
                            <Empty>
                                Nothing{' '}
                                {current === addDays(today, 1)
                                    ? 'tomorrow'
                                    : `on ${weekday}`}{' '}
                                yet.
                            </Empty>
                        )}

                    {current === 'someday' &&
                        someday.length === 0 &&
                        !(adding?.column === 'someday' && !adding.day) && (
                            <Empty>
                                To-dos without a day show up here. Add one
                                below, or tell Later.
                            </Empty>
                        )}

                    {current === 'shipped' && done.length === 0 && (
                        <Empty>Finished to-dos stay here for a week.</Empty>
                    )}

                    {current !== 'shipped' && quickAdd(current)}
                </div>
            </div>
        </div>
    );
}
