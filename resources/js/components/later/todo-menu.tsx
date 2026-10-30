import { router, usePage } from '@inertiajs/react';
import { CalendarClock, MessageSquare, MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { addDays, MAX_DAYS_AHEAD } from '@/lib/time';
import { snoozed } from '@/lib/todos';
import { cn } from '@/lib/utils';
import { destroy, update } from '@/routes/todos';
import type { Todo, SnoozeOption } from '@/types';

export type AskLater = (todo: Todo, prompt?: string) => void;

const visitOptions = { preserveScroll: true, only: ['todos', 'flash'] };

/**
 * Change a to-do in your day straight away, and tell the server after.
 */
function optimistically(change: (todos: Todo[]) => Todo[]) {
    return router.optimistic<{ todos: Todo[] }>((props) => ({
        todos: change(props.todos),
    }));
}

/**
 * Snooze a to-do straight away, to the time the server will give it, and tell the server after.
 */
export function snoozeTodo(
    todoId: number,
    snooze: string,
    today: string,
    now: string,
): void {
    optimistically((todos) =>
        todos.map((item) =>
            item.id === todoId ? snoozed(item, snooze, today, now) : item,
        ),
    ).patch(update.url(todoId), { snooze }, visitOptions);
}

/**
 * The "…" menu of a todo: snooze it, pick its date, wait for replies, ask Later about it, read how it is
 * delivered, or delete it.
 */
export default function TodoMenu({
    todo,
    snoozes,
    now,
    onAsk,
    className,
}: {
    todo: Todo;
    snoozes: SnoozeOption[];
    now: string;
    onAsk: AskLater;
    className?: string;
}) {
    const [isPicking, setIsPicking] = useState(false);
    const [pickError, setPickError] = useState<string>();
    const { today } = usePage<{ today?: string }>().props;

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        className={cn('text-muted-foreground', className)}
                        aria-label={`Actions for ${todo.title}`}
                    >
                        <MoreHorizontal className="size-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                    {snoozes.map((snooze) => (
                        <DropdownMenuItem
                            key={snooze.value}
                            onSelect={() =>
                                today &&
                                snoozeTodo(todo.id, snooze.value, today, now)
                            }
                        >
                            {snooze.label}
                        </DropdownMenuItem>
                    ))}
                    <DropdownMenuItem onSelect={() => setIsPicking(true)}>
                        <CalendarClock /> Pick a date
                    </DropdownMenuItem>
                    {todo.can_wait_for_replies && todo.column !== 'shipped' && (
                        <DropdownMenuCheckboxItem
                            checked={todo.unless_replied}
                            onCheckedChange={(checked) =>
                                optimistically((todos) =>
                                    todos.map((item) =>
                                        item.id === todo.id
                                            ? {
                                                  ...item,
                                                  unless_replied: checked,
                                              }
                                            : item,
                                    ),
                                ).patch(
                                    update.url(todo.id),
                                    { unless_replied: checked },
                                    visitOptions,
                                )
                            }
                        >
                            Only if nobody replies
                        </DropdownMenuCheckboxItem>
                    )}
                    <DropdownMenuItem onSelect={() => onAsk(todo)}>
                        <MessageSquare /> Ask Later about it
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() =>
                            optimistically((todos) =>
                                todos.filter((item) => item.id !== todo.id),
                            ).delete(destroy.url(todo.id), visitOptions)
                        }
                    >
                        Delete
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            <Dialog open={isPicking} onOpenChange={setIsPicking}>
                <DialogContent>
                    <DialogTitle>Pick a date</DialogTitle>
                    <DialogDescription>
                        When should Later bring back “{todo.title}”?
                    </DialogDescription>

                    <form
                        className="space-y-6"
                        onSubmit={(event) => {
                            event.preventDefault();

                            router.patch(
                                update.url(todo.id),
                                {
                                    due_at: new FormData(
                                        event.currentTarget,
                                    ).get('due_at') as string,
                                },
                                {
                                    ...visitOptions,
                                    onSuccess: () => setIsPicking(false),
                                    onError: (errors) =>
                                        setPickError(errors.due_at),
                                },
                            );
                        }}
                    >
                        <Input
                            type="datetime-local"
                            name="due_at"
                            required
                            aria-label="New time"
                            defaultValue={todo.due_at?.replace(' ', 'T')}
                            max={
                                today
                                    ? `${addDays(today, MAX_DAYS_AHEAD)}T23:59`
                                    : undefined
                            }
                            onChange={() => setPickError(undefined)}
                        />
                        <InputError message={pickError} />

                        <DialogFooter className="gap-2">
                            <DialogClose asChild>
                                <Button variant="outline" type="button">
                                    Cancel
                                </Button>
                            </DialogClose>
                            <Button type="submit">Bring it back then</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
