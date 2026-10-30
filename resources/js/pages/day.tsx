import { Head, router, useHttp, usePage, usePoll } from '@inertiajs/react';
import {
    Chat,
    type ChatPayload,
    type ChatRef,
    type ChatRenderProps,
} from '@laravel/converse-react';
import { useEffect, useRef, useState } from 'react';
import YourDay, { moveTodo } from '@/components/later/your-day';
import type { Adding } from '@/components/later/your-day';
import CatchUpDrawer from '@/components/later/catch-up-drawer';
import Conversation from '@/components/later/conversation';
import type { Tips } from '@/components/later/tips';
import { snoozeTodo } from '@/components/later/todo-menu';
import type { AskLater } from '@/components/later/todo-menu';
import TodayStrip from '@/components/later/today-strip';
import ConnectDialog from '@/components/later/connect-dialog';
import WelcomeDialog from '@/components/later/welcome-dialog';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import { useClock } from '@/hooks/use-clock';
import { useInitialQuery, useQuerySync } from '@/hooks/use-query-state';
import { useIsWideScreen } from '@/hooks/use-wide-screen';
import { safeTimeZone } from '@/lib/time';
import { destroy as forgetChannelsIntro } from '@/routes/day/channels-intro';
import { destroy as forgetWelcome } from '@/routes/day/welcome';
import { update as updateTimezone } from '@/routes/timezone';
import type { Todo, SnoozeOption } from '@/types';

type Props = {
    today: string;
    snoozes: SnoozeOption[];
    todos: Todo[];
    chat: ChatPayload;
    welcome?: boolean;
    introduceChannels?: boolean;
    tips?: Tips | null;
};

/**
 * The browser's timezone, which a user who never picked one gets.
 */
function browserTimeZone(): string | undefined {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Your day inside the chat: the conversation in a reading column with the next to-do above it, the list beside it
 * on wide screens (or in a sheet on smaller ones), and a drawer for one to-do.
 */
function DayView({
    chat,
    today,
    snoozes,
    todos,
    onAsk,
    isReplyWritten,
}: {
    chat: ChatRenderProps;
    today: string;
    snoozes: SnoozeOption[];
    todos: Todo[];
    onAsk: AskLater;
    isReplyWritten: boolean;
}) {
    const { user } = usePage().props.auth;
    const timeZone = safeTimeZone(
        user?.timezone === 'UTC' ? browserTimeZone() : user?.timezone,
    );
    const clock = useClock(timeZone);
    const isWide = useIsWideScreen();
    const initialQuery = useInitialQuery();
    const [openId, setOpenId] = useState<number | null>(() => {
        const id = Number(initialQuery.get('todo'));

        return Number.isInteger(id) && id > 0 ? id : null;
    });
    const [isDrawerOpen, setIsDrawerOpen] = useState(openId !== null);
    const [isYourDayOpen, setIsYourDayOpen] = useState(
        initialQuery.get('sheet') === 'your-day',
    );
    const [adding, setAdding] = useState<Adding | null>(null);
    const [seenIds, setSeenIds] = useState(
        () => new Set(todos.map(({ id }) => id)),
    );
    const newIds = new Set(
        todos
            .filter(({ id }) => id > 0 && !seenIds.has(id))
            .map(({ id }) => id),
    );
    const newKey = [...newIds].join(',');
    const opened = todos.find(({ id }) => id === openId) ?? null;
    const lastMessageKey = chat.messages.at(-1)?.key ?? null;
    const [expandedAt, setExpandedAt] = useState<string | null>(null);
    const isCardCompact =
        lastMessageKey !== null && lastMessageKey !== expandedAt;

    /**
     * A new to-do glows once. After that it counts as seen, so switching days or opening the sheet again does
     * not light it up a second time.
     */
    useEffect(() => {
        if (newKey === '') {
            return;
        }

        const timer = setTimeout(
            () =>
                setSeenIds(
                    (seen) =>
                        new Set([...seen, ...newKey.split(',').map(Number)]),
                ),
            1_500,
        );

        return () => clearTimeout(timer);
    }, [newKey]);

    useQuerySync({
        todo: isDrawerOpen && opened !== null ? String(opened.id) : null,
        sheet: isYourDayOpen && !isWide ? 'your-day' : null,
    });

    function open(id: number) {
        setOpenId(id);
        setIsDrawerOpen(true);
    }

    function ask(todo: Todo, prompt?: string) {
        setIsYourDayOpen(false);
        onAsk(todo, prompt);
    }

    /**
     * Keyboard first: N adds a to-do for today, / jumps to the composer.
     */
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            const target = event.target as HTMLElement;

            if (
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                target.closest(
                    'input, textarea, select, [contenteditable], [role="dialog"]',
                )
            ) {
                return;
            }

            if (event.key === 'n') {
                event.preventDefault();
                setAdding({ column: 'today', file: null });

                if (!window.matchMedia('(min-width: 1280px)').matches) {
                    setIsYourDayOpen(true);
                }
            }

            if (event.key === '/') {
                event.preventDefault();
                document.getElementById('note-to-later')?.focus();
            }
        }

        document.addEventListener('keydown', onKeyDown);

        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    /**
     * A file that misses the list must not open in the browser and lose the page.
     */
    useEffect(() => {
        function swallow(event: DragEvent) {
            if (event.dataTransfer?.types.includes('Files')) {
                event.preventDefault();
            }
        }

        document.addEventListener('dragover', swallow);
        document.addEventListener('drop', swallow);

        return () => {
            document.removeEventListener('dragover', swallow);
            document.removeEventListener('drop', swallow);
        };
    }, []);

    const yourDay = (
        <YourDay
            todos={todos}
            snoozes={snoozes}
            today={today}
            now={clock.time}
            newIds={newIds}
            adding={adding}
            onAddingChange={setAdding}
            onOpen={(id) => {
                setIsYourDayOpen(false);
                open(id);
            }}
            onAsk={ask}
        />
    );

    return (
        <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="mx-auto w-full max-w-[720px] shrink-0 px-4 pt-3 pb-1 sm:px-10 sm:pt-6 sm:pb-2">
                    <TodayStrip
                        todos={todos}
                        today={today}
                        clock={clock}
                        snoozes={snoozes}
                        onOpen={open}
                        onDone={(todo) =>
                            moveTodo(todo.id, 'shipped', today, clock.time)
                        }
                        onSnooze={(todo, snooze) =>
                            snoozeTodo(todo.id, snooze, today, clock.time)
                        }
                        onAsk={(todo) => ask(todo)}
                        onShowYourDay={
                            isWide ? undefined : () => setIsYourDayOpen(true)
                        }
                        isCompact={isCardCompact}
                        onExpand={() => setExpandedAt(lastMessageKey)}
                    />
                </div>

                <Conversation
                    chat={chat}
                    todos={todos}
                    today={today}
                    clock={clock}
                    timeZone={timeZone}
                    isReplyWritten={isReplyWritten}
                />
            </div>

            {isWide ? (
                <aside
                    aria-label="Your day"
                    className="flex w-[25rem] shrink-0 flex-col border-l border-border"
                >
                    <div className="flex items-baseline justify-between px-7 pt-6 pb-2">
                        <h2 className="text-[15px] font-semibold">Your day</h2>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {clock.weekday} · {clock.time}
                        </span>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-8">
                        {yourDay}
                    </div>
                </aside>
            ) : (
                <Sheet open={isYourDayOpen} onOpenChange={setIsYourDayOpen}>
                    <SheetContent
                        className="w-full gap-0 p-0 sm:max-w-[26rem]"
                        onOpenAutoFocus={(event) => event.preventDefault()}
                    >
                        <div className="flex flex-col gap-1 px-6 pt-6 pr-16 pb-2">
                            <SheetTitle className="text-[15px] font-semibold">
                                Your day
                            </SheetTitle>
                            <SheetDescription className="text-xs text-muted-foreground tabular-nums">
                                {clock.weekday} · {clock.time}
                            </SheetDescription>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-8">
                            {yourDay}
                        </div>
                    </SheetContent>
                </Sheet>
            )}

            <CatchUpDrawer
                todo={opened}
                open={isDrawerOpen && opened !== null}
                onOpenChange={setIsDrawerOpen}
                today={today}
                now={clock.time}
                snoozes={snoozes}
                isWorking={chat.streaming}
                onAsk={ask}
            />
        </div>
    );
}

export default function Day({
    today,
    snoozes,
    todos,
    chat,
    welcome = false,
    introduceChannels = false,
    tips,
}: Props) {
    const conversation = useRef<ChatRef>(null);
    const [isWelcomeOpen, setIsWelcomeOpen] = useState(welcome);
    const [isConnectOpen, setIsConnectOpen] = useState(introduceChannels);
    const [isReplyWritten, setIsReplyWritten] = useState(false);
    const { auth, channels } = usePage().props;
    const welcomeSeen = useHttp({});
    const channelsSeen = useHttp({});
    const { user } = auth;

    usePoll(5_000, { only: ['todos', 'today'] }, { background: 'pause' });

    /**
     * Coming back to the tab, such as after saving a to-do on Telegram, refreshes your day straight away.
     * Focus and visibility often fire together, so they share one reload.
     */
    useEffect(() => {
        let refreshedAt = 0;

        const refresh = () => {
            if (
                document.visibilityState === 'visible' &&
                performance.now() - refreshedAt > 1_000
            ) {
                refreshedAt = performance.now();
                router.reload({ only: ['todos', 'today'] });
            }
        };

        window.addEventListener('focus', refresh);
        document.addEventListener('visibilitychange', refresh);

        return () => {
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, []);

    /**
     * Turns sent from another tab or device show up here too.
     */
    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                void conversation.current?.sync();
            }
        }, 10_000);

        return () => clearInterval(timer);
    }, []);

    /**
     * A user who never picked a timezone gets the browser's, so "today" is their today.
     */
    useEffect(() => {
        if (user.timezone !== 'UTC') {
            return;
        }

        const detected = browserTimeZone();

        if (detected && detected !== 'UTC') {
            router.patch(
                updateTimezone.url(),
                { timezone: detected },
                {
                    async: true,
                    preserveScroll: true,
                    preserveState: true,
                    only: ['auth', 'today', 'todos'],
                },
            );
        }
    }, [user.timezone]);

    /**
     * Once the welcome is over, Later opens the conversation with what is coming up.
     */
    function startConversation() {
        conversation.current?.composer.submit("What's due this week?");
    }

    /**
     * Ask Later about a todo: send the prompt straight away, or start a message about it to finish.
     */
    function ask(todo: Todo, prompt?: string) {
        if (prompt) {
            conversation.current?.composer.submit(prompt);

            return;
        }

        conversation.current?.composer.setDraft(`About to-do #${todo.id}: `);
        document.getElementById('note-to-later')?.focus();
    }

    return (
        <>
            <Head title="Your day" />

            <Chat
                chat={chat}
                ref={conversation}
                queue="queue"
                onEvent={(event) => {
                    /**
                     * The reply's words are all in once its text ends, before the turn is saved and the reply
                     * finishes. A tool call or more text after that means Later is still writing.
                     */
                    if (event.type === 'TEXT_MESSAGE_END') {
                        setIsReplyWritten(true);
                    } else if (
                        event.type === 'RUN_STARTED' ||
                        event.type === 'TEXT_MESSAGE_START' ||
                        event.type === 'TOOL_CALL_START'
                    ) {
                        setIsReplyWritten(false);
                    }
                }}
                onFinish={() => router.reload({ only: ['todos'] })}
            >
                {(props) => (
                    <DayView
                        chat={props}
                        today={today}
                        snoozes={snoozes}
                        todos={todos}
                        onAsk={ask}
                        isReplyWritten={isReplyWritten}
                    />
                )}
            </Chat>

            <WelcomeDialog
                open={isWelcomeOpen}
                onOpenChange={(open) => {
                    setIsWelcomeOpen(open);

                    if (open) {
                        return;
                    }

                    void welcomeSeen.delete(forgetWelcome.url());

                    if (channels.some((channel) => !channel.connected)) {
                        setIsConnectOpen(true);
                    } else {
                        void channelsSeen.delete(forgetChannelsIntro.url());
                        startConversation();
                    }
                }}
                hasTips={tips !== null && tips !== undefined}
            />

            <ConnectDialog
                open={isConnectOpen}
                onOpenChange={(open) => {
                    setIsConnectOpen(open);

                    if (!open) {
                        void channelsSeen.delete(forgetChannelsIntro.url());
                        startConversation();
                    }
                }}
            />
        </>
    );
}
