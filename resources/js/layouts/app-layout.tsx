import { Link, usePage } from '@inertiajs/react';
import { Moon } from 'lucide-react';
import type { ReactNode } from 'react';
import BrandMenu from '@/components/later/brand-menu';
import Channels from '@/components/later/channels';
import Wordmark from '@/components/later/mark';
import { Tip, TipsContext, TipsTour } from '@/components/later/tips';
import type { Tips } from '@/components/later/tips';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useClock } from '@/hooks/use-clock';
import type { Clock } from '@/hooks/use-clock';
import { formatTime, isDone, nextAfter, planFor, timeOf } from '@/lib/todos';
import { addDays, safeTimeZone } from '@/lib/time';
import { day } from '@/routes';
import type { Todo } from '@/types';

/**
 * When Later has nothing left for today, how long it stays quiet until the next to-do.
 */
function Status({
    todos,
    today,
    clock,
}: {
    todos: Todo[];
    today: string;
    clock: Clock;
}) {
    const plan = planFor(todos, today, today);
    const hasOpenToday =
        plan.late.length > 0 || plan.items.some((todo) => !isDone(todo));
    const next = hasOpenToday ? null : nextAfter(todos, today, clock.time);

    if (next?.due_at) {
        const until =
            next.due_at.split(' ')[0] === addDays(today, 1)
                ? timeOf(next.due_at)
                : formatTime(next.due_at, today);

        return (
            <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Moon className="size-3.5" aria-hidden />
                Quiet until {until}
            </span>
        );
    }

    return null;
}

/**
 * Every signed-in page: a quiet header with the mark and the time of day.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
    const { auth, todos, today, tips } = usePage<{
        todos?: Todo[];
        today?: string;
        tips?: Tips | null;
    }>().props;
    const clock = useClock(safeTimeZone(auth.user?.timezone));
    return (
        <TipsContext.Provider value={tips ?? null}>
            <div className="flex h-dvh flex-col text-foreground">
                <header className="flex min-h-16 shrink-0 items-center gap-x-4 px-4 sm:px-8 lg:px-10">
                    <span className="flex shrink-0 items-center gap-2.5">
                        <BrandMenu>
                            <Link
                                href={day()}
                                aria-label="Later, your day"
                                className="flex min-h-11 shrink-0 items-center rounded-full"
                            >
                                <Wordmark />
                            </Link>
                        </BrandMenu>
                        {auth.user && <Tip id="app" />}
                    </span>

                    <p className="min-w-0 flex-1 truncate text-center text-[13px] text-muted-foreground sm:text-sm">
                        <span className="max-sm:hidden">
                            {clock.weekday} {clock.partOfDay}
                        </span>
                        <span className="sm:hidden">
                            {clock.weekday.slice(0, 3)}
                        </span>
                        {' · '}
                        <time className="tabular-nums">{clock.time}</time>
                    </p>

                    <nav aria-label="Main" className="flex items-center gap-1">
                        {todos && today && (
                            <span className="mr-2 max-md:hidden">
                                <Status
                                    todos={todos}
                                    today={today}
                                    clock={clock}
                                />
                            </span>
                        )}

                        {auth.user && (
                            <span className="flex items-center">
                                <Channels />
                                <Tip id="bot" />
                            </span>
                        )}

                        {auth.user && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        aria-label="Account and settings"
                                        className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-card"
                                    >
                                        <img
                                            src={auth.user.avatar}
                                            alt=""
                                            className="size-8 rounded-full bg-card object-cover"
                                        />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    className="w-60"
                                    align="end"
                                >
                                    <UserMenuContent user={auth.user} />
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </nav>
                </header>

                <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                    {children}
                </main>
            </div>

            {tips && auth.user && (
                <TipsTour key={auth.user.id} saved={auth.user.tips_tour_step} />
            )}
        </TipsContext.Provider>
    );
}
