import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import GitHubSignIn, { startGitHubSignIn } from '@/components/github-sign-in';
import { Reveal } from '@/components/landing/demo-parts';
import {
    typingDuration,
    usePrefersReducedMotion,
    useSequence,
    useTyping,
} from '@/components/landing/motion';
import ActionCard from '@/components/later/action-card';
import Composer from '@/components/later/composer';
import LaterMessage, { LaterText } from '@/components/later/later-message';
import Wordmark from '@/components/later/mark';
import TodayStrip from '@/components/later/today-strip';
import { TodoChip, ToolChip } from '@/components/later/tool-chip';
import UserMessage from '@/components/later/user-message';
import { TodoRow } from '@/components/later/your-day';
import { useIsWideScreen } from '@/hooks/use-wide-screen';
import { isDone, planFor } from '@/lib/todos';
import { addDays, MAX_DAYS_AHEAD } from '@/lib/time';
import { cn } from '@/lib/utils';
import { day as yourDayRoute } from '@/routes';
import type { Todo, SnoozeOption } from '@/types';

const TODAY = '2026-10-26';
const NOW = '09:12';
const DAYS_AHEAD = MAX_DAYS_AHEAD + 1;
const COMPOSER_ID = 'hero-note-to-later';
const REPLY = 'push it to friday';

const snoozes: SnoozeOption[] = [
    { value: 'snooze-1h', label: 'Snooze 1h' },
    { value: 'tomorrow', label: 'Tomorrow' },
    { value: 'next-week', label: 'Next week' },
];

/**
 * A to-do of the sample day, with everything the real one has.
 */
function todo(
    id: number,
    title: string,
    dueAt: string | null,
    extra: Partial<Todo> = {},
): Todo {
    return {
        id,
        title,
        notes: null,
        column: dueAt?.startsWith(TODAY) ? 'today' : 'someday',
        due_at: dueAt,
        unless_replied: false,
        source: 'web',
        source_url: null,
        summary: null,
        has_attachment: false,
        can_wait_for_replies: false,
        attachment_url: null,
        attachment_is_image: false,
        saved_at: '2026-10-23 17:40',
        completed_at: null,
        completed_reason: null,
        ...extra,
    };
}

const sampleDay: Todo[] = [
    todo(1, 'Send the invoice to Acme', '2026-10-23 17:00'),
    todo(2, 'Reply to Ana', `${TODAY} 08:30`, {
        source: 'slack',
        column: 'shipped',
        completed_at: `${TODAY} 08:41`,
    }),
    todo(3, 'framework#5123', `${TODAY} 09:00`, { source: 'github' }),
    todo(4, 'Renew the domain', `${TODAY} 11:00`),
    todo(5, 'Deploy thread', `${TODAY} 17:00`, {
        source: 'slack',
        unless_replied: true,
    }),
    todo(6, 'Book the dentist', '2026-10-27 10:00', {
        source: 'telegram',
    }),
    todo(7, 'Lunch with Taylor', '2026-10-28 12:30'),
    todo(8, 'Read the queues RFC', null, { source: 'github' }),
];

function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
    return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
        ...options,
        timeZone: 'UTC',
    });
}

/**
 * A Monday morning with Later, on the same screen as your day: it catches you up on a pull request, moves it
 * to Friday when you ask, and asks before it nudges Jess. The controls work on the sample day, and anything that
 * would ask the agent signs you in with GitHub instead, or opens your day when you are signed in.
 */
export default function HeroDay({
    localLogin,
    className,
}: {
    localLogin: boolean;
    className?: string;
}) {
    const reduced = usePrefersReducedMotion();
    const isWide = useIsWideScreen();
    const isSignedIn = Boolean(usePage().props.auth.user);
    const beat = useSequence(
        true,
        [700, 1100, 700, typingDuration(REPLY), 900, 1100],
        reduced,
    );
    const { typed } = useTyping(REPLY, beat === 3, reduced);
    const [todos, setTodos] = useState(sampleDay);
    const [draft, setDraft] = useState('');
    const [isSigningIn, setIsSigningIn] = useState(false);
    const [decision, setDecision] = useState<'approved' | 'rejected' | null>(
        null,
    );
    const [isYourDayOpen, setIsYourDayOpen] = useState(false);
    const hasMoved = beat >= 5;
    const day = todos.map((item) =>
        item.id === 3 && hasMoved
            ? {
                  ...item,
                  column: 'someday' as const,
                  due_at: '2026-10-30 09:00',
              }
            : item,
    );

    function change(id: number, changes: Partial<Todo>) {
        setTodos((items) =>
            items.map((item) =>
                item.id === id ? { ...item, ...changes } : item,
            ),
        );
    }

    function toggle(item: Todo) {
        change(
            item.id,
            isDone(item)
                ? { column: 'today', completed_at: null }
                : { column: 'shipped', completed_at: `${TODAY} ${NOW}` },
        );
    }

    function snooze(item: Todo, value: string) {
        change(item.id, {
            column: value === 'snooze-1h' ? 'today' : 'someday',
            due_at:
                value === 'snooze-1h'
                    ? `${TODAY} 10:12`
                    : value === 'tomorrow'
                      ? '2026-10-27 09:00'
                      : '2026-11-02 09:00',
        });
    }

    function open(item: Todo) {
        setIsYourDayOpen(false);
        setDraft(`About “${item.title}”: `);
        document.getElementById(COMPOSER_ID)?.focus();
    }

    function askLater() {
        if (isSignedIn) {
            router.visit(yourDayRoute());

            return;
        }

        startGitHubSignIn(localLogin, () => setIsSigningIn(true));
    }

    function send(text: string) {
        if (text.trim() !== '') {
            askLater();
        }
    }

    const yourDay = (
        <SampleDay
            todos={day}
            onToggle={toggle}
            onOpen={(id) => {
                const item = day.find((candidate) => candidate.id === id);

                if (item) {
                    open(item);
                }
            }}
        />
    );

    return (
        <figure
            className={cn(
                'flex w-full flex-col overflow-hidden rounded-drawer border border-border bg-background text-left',
                className,
            )}
        >
            <figcaption className="sr-only">
                A preview of your day in Later. Later catches you up on a pull
                request, moves it to Friday when you ask, and asks before it
                nudges Jess in Slack. The buttons work on a sample day.
            </figcaption>

            <div
                aria-hidden
                className="flex min-h-14 items-center gap-4 border-b border-border px-4 sm:px-6"
            >
                <Wordmark className="text-[13px]" />
                <p className="min-w-0 flex-1 truncate text-center text-[13px] text-muted-foreground">
                    <span className="max-sm:hidden">Monday morning</span>
                    <span className="sm:hidden">Mon</span>
                    {' · '}
                    <span className="tabular-nums">{NOW}</span>
                </p>
                <span className="size-7 rounded-full bg-accent" />
            </div>

            <div className="flex min-h-0">
                <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-4 pb-4 sm:px-8 sm:pt-6 sm:pb-6">
                    <TodayStrip
                        todos={day}
                        today={TODAY}
                        clock={{ time: NOW, hour: 9 }}
                        snoozes={snoozes}
                        onOpen={(id) => {
                            const item = day.find(
                                (candidate) => candidate.id === id,
                            );

                            if (item) {
                                open(item);
                            }
                        }}
                        onDone={toggle}
                        onSnooze={snooze}
                        onAsk={askLater}
                        onShowYourDay={
                            isWide
                                ? undefined
                                : () => setIsYourDayOpen((open) => !open)
                        }
                    />

                    {!isWide && isYourDayOpen && (
                        <div className="rounded-card border border-border bg-card/40 p-3 motion-safe:animate-fade-in sm:p-4">
                            {yourDay}
                        </div>
                    )}

                    <div className="flex flex-col gap-7">
                        <Reveal show={beat >= 1}>
                            <LaterMessage time="09:00">
                                <div className="flex flex-wrap gap-2">
                                    <ToolChip
                                        state={beat >= 2 ? 'done' : 'running'}
                                    >
                                        {beat >= 2
                                            ? 'Read the thread'
                                            : 'Reading the thread'}
                                    </ToolChip>
                                </div>
                                {beat >= 2 && (
                                    <LaterText isLive>
                                        Good morning. The pull request you saved
                                        on Friday moved: Taylor agreed, but
                                        wants a test for the null case.
                                    </LaterText>
                                )}
                            </LaterMessage>
                        </Reveal>

                        <Reveal show={beat >= 4}>
                            <UserMessage>{REPLY}</UserMessage>
                        </Reveal>

                        <Reveal show={beat >= 5}>
                            <LaterMessage time="09:12">
                                <div className="flex flex-wrap gap-2">
                                    <ToolChip state="done">
                                        Moved the to-do
                                    </ToolChip>
                                </div>
                                <LaterText tone="follow" isLive={hasMoved}>
                                    Done, Friday at nine. I'll catch you up
                                    again then.
                                </LaterText>
                                <div className="flex flex-wrap gap-2">
                                    <TodoChip
                                        title="framework#5123"
                                        when="Fri 09:00"
                                        outcome="Moved"
                                    />
                                </div>
                            </LaterMessage>
                        </Reveal>

                        <Reveal show={beat >= 6}>
                            <LaterMessage
                                time="09:12"
                                isNow={decision === null}
                            >
                                {decision === null ? (
                                    <ActionCard
                                        primary={{
                                            label: 'Ask Jess',
                                            onClick: () =>
                                                setDecision('approved'),
                                        }}
                                        secondary={{
                                            label: 'Not now',
                                            onClick: () =>
                                                setDecision('rejected'),
                                        }}
                                    >
                                        Nobody has answered in #deployments
                                        since yesterday. Shall I ask Jess for an
                                        update?
                                    </ActionCard>
                                ) : (
                                    <LaterText tone="follow" isLive>
                                        {decision === 'approved'
                                            ? 'Posted “@jess any update?” in the thread. I will tell you when she answers.'
                                            : 'Okay, nothing was posted. I will check the thread again tomorrow.'}
                                    </LaterText>
                                )}
                            </LaterMessage>
                        </Reveal>
                    </div>

                    <Composer
                        id={COMPOSER_ID}
                        draft={beat === 3 ? typed : draft}
                        onDraftChange={setDraft}
                        onSubmit={() => send(draft)}
                        placeholder="Anything this morning?"
                        suggestions={[
                            'Plan tomorrow',
                            'What did I miss?',
                            "What's due this week?",
                        ]}
                        onSuggestion={send}
                        className="mt-1"
                    />
                </div>

                {isWide && (
                    <aside
                        aria-label="Your day"
                        className="flex w-[22rem] shrink-0 flex-col gap-2 border-l border-border px-4 pt-5 pb-6"
                    >
                        <div className="flex items-baseline justify-between px-2">
                            <h2 className="text-[15px] font-semibold">
                                Your day
                            </h2>
                            <span className="text-xs text-muted-foreground tabular-nums">
                                Monday · {NOW}
                            </span>
                        </div>
                        {yourDay}
                    </aside>
                )}
            </div>

            <GitHubSignIn
                localLogin={localLogin}
                open={isSigningIn}
                onOpenChange={setIsSigningIn}
            />
        </figure>
    );
}

/**
 * Your day on the sample todos: the strip of days, the list of the chosen day, and Someday and Done this
 * week under it. It looks like the real one, but keeps every change on the page.
 */
function SampleDay({
    todos,
    onToggle,
    onOpen,
}: {
    todos: Todo[];
    onToggle: (todo: Todo) => void;
    onOpen: (id: number) => void;
}) {
    const [selected, setSelected] = useState(TODAY);
    const days = Array.from({ length: DAYS_AHEAD }, (_, index) =>
        addDays(TODAY, index),
    );
    const lastDay = days[days.length - 1];
    const plan = planFor(todos, TODAY, TODAY);
    const someday = todos.filter(
        (item) =>
            item.column === 'someday' &&
            (item.due_at === null || item.due_at.split(' ')[0] > lastDay),
    );
    const done = todos.filter(isDone);

    function listFor(day: string): Todo[] {
        if (day !== TODAY) {
            return planFor(todos, day, TODAY).items;
        }

        return [
            ...plan.late,
            ...plan.items.filter((item) => !isDone(item)),
            ...plan.items.filter(isDone),
        ];
    }

    const isDay = selected !== 'someday' && selected !== 'shipped';
    const items = isDay
        ? listFor(selected)
        : selected === 'someday'
          ? someday
          : done;
    const title =
        selected === TODAY
            ? 'Today'
            : selected === addDays(TODAY, 1)
              ? 'Tomorrow'
              : isDay
                ? formatDay(selected, { weekday: 'long' })
                : selected === 'someday'
                  ? 'To-dos'
                  : 'Done this week';
    const section = isDay ? 'week' : selected;

    return (
        <div className="flex flex-col gap-4">
            <div
                role="tablist"
                aria-label="Your to-dos"
                className="flex gap-1 rounded-full border border-border bg-card p-1"
            >
                {(
                    [
                        ['week', 'This week', 0],
                        ['someday', 'To-dos', someday.length],
                        ['shipped', 'Done', done.length],
                    ] as const
                ).map(([id, label, count]) => (
                    <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={section === id}
                        onClick={() => setSelected(id === 'week' ? TODAY : id)}
                        className={cn(
                            'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm transition-colors duration-(--motion-fast) ease-out',
                            section === id
                                ? 'bg-accent font-medium text-foreground'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {label}
                        {count > 0 && (
                            <span className="text-muted-foreground tabular-nums">
                                {count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {isDay && (
                <div
                    role="tablist"
                    aria-label="This week"
                    className="-mx-1 flex [scrollbar-width:none] gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] px-1 py-0.5"
                >
                    {days.map((day) => {
                        const isSelected = day === selected;
                        const open = listFor(day).filter(
                            (item) => !isDone(item),
                        );
                        const hasLate = day === TODAY && plan.late.length > 0;

                        return (
                            <button
                                key={day}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                aria-label={`${day === TODAY ? 'Today, ' : ''}${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}${open.length > 0 ? `, ${open.length} open` : ''}`}
                                onClick={() => setSelected(day)}
                                className={cn(
                                    'flex min-h-[72px] w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border transition-colors duration-(--motion-fast) ease-out',
                                    isSelected
                                        ? 'border-input bg-accent'
                                        : 'border-transparent hover:bg-accent/50',
                                )}
                            >
                                <span
                                    className={cn(
                                        'text-[11px] font-semibold tracking-[0.06em] uppercase',
                                        day === TODAY
                                            ? 'text-primary'
                                            : isSelected
                                              ? 'text-foreground'
                                              : 'text-muted-foreground',
                                    )}
                                >
                                    {day === TODAY
                                        ? 'Today'
                                        : formatDay(day, { weekday: 'short' })}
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
                                    {open.slice(0, 3).map((item, index) => (
                                        <span
                                            key={item.id}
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
                key={selected}
                role="tabpanel"
                className="flex flex-col gap-2 motion-safe:animate-fade-in"
            >
                <div className="flex items-baseline justify-between gap-3 px-1">
                    <h3 className="font-serif text-[26px] leading-tight text-balance">
                        {title}
                    </h3>
                    {isDay && (
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            {formatDay(selected, {
                                day: 'numeric',
                                month: 'long',
                            })}
                        </span>
                    )}
                </div>

                {items.length > 0 ? (
                    <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card/60">
                        {items.map((item) => (
                            <TodoRow
                                key={item.id}
                                todo={item}
                                today={TODAY}
                                now={NOW}
                                isNext={item.id === plan.next?.id}
                                onOpen={onOpen}
                                onToggle={() => onToggle(item)}
                            />
                        ))}
                    </ul>
                ) : (
                    <p className="px-4 py-3 font-serif text-[17px] text-muted-foreground italic">
                        {selected === 'shipped'
                            ? 'Finished to-dos stay here for a week.'
                            : selected === 'someday'
                              ? 'To-dos without a day show up here.'
                              : `Nothing ${selected === addDays(TODAY, 1) ? 'tomorrow' : `on ${title}`} yet.`}
                    </p>
                )}
            </div>
        </div>
    );
}
