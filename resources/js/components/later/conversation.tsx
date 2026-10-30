import { InfiniteScroll, router, usePage } from '@inertiajs/react';
import {
    isAwaitingContent,
    promptAttribute,
    renderStreamingMarkdown,
    type ChatMessage,
    type ChatFilePart,
    type ChatMessagePart,
    type ChatRenderProps,
    type ChatToolPart,
} from '@laravel/converse-react';
import { ExternalLink, Paperclip } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import ApprovalCards from '@/components/later/approval-cards';
import Chip from '@/components/later/chip';
import Composer from '@/components/later/composer';
import { isGitHubTool, Tip, tipForTool } from '@/components/later/tips';
import LaterMessage, {
    LaterText,
    Working,
    shimmerClassName,
} from '@/components/later/later-message';
import SectionLabel from '@/components/later/section-label';
import { ToolChip } from '@/components/later/tool-chip';
import type { ToolState } from '@/components/later/tool-chip';
import UserMessage from '@/components/later/user-message';
import type { Clock } from '@/hooks/use-clock';
import { useVoiceInput } from '@/hooks/use-voice-input';
import { behind, isDone, planFor, timeOf } from '@/lib/todos';
import { dayIn, timeIn } from '@/lib/time';
import type { PartOfDay } from '@/lib/time';
import { cn } from '@/lib/utils';
import { newConversation } from '@/routes/day';
import type { Todo } from '@/types';

const toolLabels: Record<string, string> = {
    add_todo: 'Saving the to-do',
    list_todos: 'Reading your day',
    update_todo: 'Updating the to-do',
    reschedule_todos: 'Moving the to-dos',
    delete_todo: 'Deleting the to-do',
    nudge: 'Preparing a nudge',
    catch_up: 'Catching up on the thread',
};

const doneLabels: Record<string, string> = {
    add_todo: 'Saved the to-do',
    list_todos: 'Read your day',
    update_todo: 'Updated the to-do',
    reschedule_todos: 'Moved the to-dos',
    delete_todo: 'Deleted the to-do',
    nudge: 'Posted the nudge',
    catch_up: 'Caught up on the thread',
};

/**
 * What a tool the person said no to left as it was.
 */
const declinedLabels: Record<string, string> = {
    delete_todo: 'Kept the to-do · you said no',
    nudge: 'Posted nothing · you said no',
    reschedule_todos: 'Left the to-dos where they were · you said no',
};

/**
 * What to suggest when nothing else is on the table. The last one is what Later asks itself once the welcome is
 * over, so its answer and the tool behind it are where the tips tour starts.
 */
const suggestions = [
    "What's left today?",
    'Push everything from today to tomorrow',
    "What's due this week?",
];

const placeholders: Record<PartOfDay, string> = {
    morning: 'Write to Later…',
    afternoon: 'Write to Later…',
    evening: 'Anything before you sleep?',
    night: 'Anything before you sleep?',
};

/**
 * The day a message was sent, or null while it is still on its way.
 */
function dayOf(
    message: ChatMessage,
    timeZone: string | undefined,
): string | null {
    return message.createdAt
        ? dayIn(new Date(message.createdAt), timeZone)
        : null;
}

/**
 * Name a day: "Today", "Yesterday", then "Mon 20 Oct".
 */
function dayLabel(day: string, timeZone: string | undefined): string {
    if (day === dayIn(new Date(), timeZone)) {
        return 'Today';
    }

    if (day === dayIn(new Date(Date.now() - 86_400_000), timeZone)) {
        return 'Yesterday';
    }

    return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    });
}

/**
 * The clock time a message was sent, such as "14:02".
 */
function sentAt(
    message: ChatMessage,
    timeZone: string | undefined,
): string | null {
    return message.createdAt
        ? timeIn(new Date(message.createdAt), timeZone)
        : null;
}

function greetingFor(partOfDay: PartOfDay): string {
    return {
        morning: 'Good morning',
        afternoon: 'Good afternoon',
        evening: 'Good evening',
        night: 'Good evening',
    }[partOfDay];
}

/**
 * What Later says first, from your day.
 */
function openingFor(todos: Todo[], today: string, now: string): string {
    const plan = planFor(todos, today, today);
    const open = plan.items.filter((todo) => !isDone(todo));

    if (plan.late.length > 0) {
        return `${plan.late.length === 1 ? 'One thing is' : `${plan.late.length} things are`} late, starting with “${plan.late[0].title}”. Shall we move ${plan.late.length === 1 ? 'it' : 'them'}?`;
    }

    if (open.length === 0) {
        return plan.items.length > 0
            ? 'You cleared the whole day. Tell me what to bring back tomorrow, or ask about anything in your day.'
            : 'Nothing is due today. Tell me what to remind you about and when, or ask about anything in your day.';
    }

    const next = plan.next!;
    const time = timeOf(next.due_at!);
    const late = behind(now, time);
    const left = `${open.length === 1 ? 'One thing' : `${open.length} things`} left today.`;

    return late
        ? `${left} You're ${late} behind on “${next.title}”, due at ${time}.`
        : `${left} Next is “${next.title}” at ${time}.`;
}

type ToolRun = {
    name: string;
    label: string;
    count: number;
    state: ToolState;
};

/**
 * Whether a call is running or went through, so the next call of the same tool joins its chip instead of showing
 * a chip of its own. A call that joins a chip that is already done only counts once it is done too, so the chip
 * does not flip back to running and forth for every call.
 */
function isUnderway(state: ToolState): boolean {
    return state === 'running' || state === 'done';
}

/**
 * The words on the chip of a tool in the given state.
 */
function toolRunLabel(name: string, state: ToolState): string {
    if (isGitHubTool(name)) {
        return state === 'running' ? 'Reading GitHub' : 'Read GitHub';
    }

    if (state === 'running') {
        return toolLabels[name] ?? name;
    }

    return state === 'declined'
        ? (declinedLabels[name] ?? `${toolLabels[name] ?? name} · you said no`)
        : (doneLabels[name] ?? name);
}

/**
 * Fold the tool calls of a message into runs, so the same tool called twice in a row reads as one chip.
 */
function toolRuns(parts: ChatToolPart[]): ToolRun[] {
    return parts.reduce<ToolRun[]>((runs, part) => {
        const state: ToolState =
            part.state === 'running' ||
            part.state === 'awaiting_approval' ||
            part.state === 'approval_responded'
                ? 'running'
                : part.state === 'error'
                  ? 'failed'
                  : part.state === 'denied'
                    ? 'declined'
                    : 'done';
        const previous = runs.at(-1);
        const isSameRun =
            previous?.name === part.toolName &&
            (previous.state === state ||
                (isUnderway(previous.state) && isUnderway(state)));

        if (isSameRun && previous.state === 'done' && state === 'running') {
            return runs;
        }

        if (isSameRun) {
            previous.count += 1;
            previous.state = previous.state === 'running' ? 'running' : state;
            previous.label = toolRunLabel(part.toolName, previous.state);
        } else {
            runs.push({
                name: part.toolName,
                label: toolRunLabel(part.toolName, state),
                count: 1,
                state,
            });
        }

        return runs;
    }, []);
}

type PartGroup = { type: 'tools'; parts: ChatToolPart[] } | ChatMessagePart;

/**
 * Group the parts of a message so consecutive tool calls render as one row of chips.
 * The ask tool is left out, since its options render as buttons under the message.
 */
function groupParts(parts: ChatMessagePart[]): PartGroup[] {
    return parts.reduce<PartGroup[]>((groups, part) => {
        const previous = groups.at(-1);

        if (
            part.type === 'dynamic-tool' &&
            (part.toolName === 'ask' || part.toolName === 'explain_yourself')
        ) {
            return groups;
        }

        if (part.type !== 'dynamic-tool') {
            groups.push(part);
        } else if (previous?.type === 'tools') {
            previous.parts.push(part);
        } else {
            groups.push({ type: 'tools', parts: [part] });
        }

        return groups;
    }, []);
}

type Receipt = { todo: Todo; outcome: string };

/**
 * The tools that change to-dos, so your day reloads when one finishes.
 */
const changingTools = new Set([
    'add_todo',
    'update_todo',
    'reschedule_todos',
    'delete_todo',
]);

/**
 * The tools whose output is a to-do, or a list of them, and what to call what they did.
 */
const receiptOutcomes: Record<string, string> = {
    add_todo: 'Saved',
    update_todo: 'Updated',
    reschedule_todos: 'Moved',
};

const outcomes: Record<string, string> = {
    reschedule: 'Rescheduled',
    rename: 'Renamed',
    complete: 'Done',
    reopen: 'Reopened',
};

/**
 * The to-dos a message saved or changed, read from what add_todo and update_todo returned, newest
 * state of each to-do only.
 */
function receiptsFor(message: ChatMessage): Receipt[] {
    const receipts = new Map<number, Receipt>();

    message.parts.forEach((part) => {
        if (
            part.type !== 'dynamic-tool' ||
            part.state !== 'complete' ||
            part.output === null ||
            !(part.toolName in receiptOutcomes)
        ) {
            return;
        }

        try {
            const output = JSON.parse(part.output) as Todo | Todo[];

            (Array.isArray(output) ? output : [output]).forEach((todo) => {
                if (typeof todo?.id !== 'number') {
                    return;
                }

                receipts.set(todo.id, {
                    todo,
                    outcome:
                        part.toolName === 'update_todo'
                            ? (outcomes[String(part.input.action)] ?? 'Updated')
                            : receiptOutcomes[part.toolName],
                });
            });
        } catch {
            // A tool that refused, such as one over the limit, answers in words instead of a to-do.
        }
    });

    return [...receipts.values()];
}

/**
 * The answers Later offered to its question with the ask tool, to pick with one click.
 */
function optionsFor(message: ChatMessage): string[] {
    const ask = message.parts.findLast(
        (part) =>
            part.type === 'dynamic-tool' &&
            part.toolName === 'ask' &&
            part.state === 'complete',
    );

    if (ask?.type !== 'dynamic-tool' || !Array.isArray(ask.input.options)) {
        return [];
    }

    return ask.input.options.filter(
        (option): option is string => typeof option === 'string',
    );
}

/**
 * The to-dos Later read with the list_todos tool, or null when it did not read any.
 */
function todosReadBy(message: ChatMessage): Todo[] | null {
    const read = message.parts.findLast(
        (part) =>
            part.type === 'dynamic-tool' &&
            part.toolName === 'list_todos' &&
            part.state === 'complete',
    );

    if (read?.type !== 'dynamic-tool' || read.output === null) {
        return null;
    }

    try {
        const output = JSON.parse(read.output) as unknown;

        return Array.isArray(output) ? (output as Todo[]) : null;
    } catch {
        return null;
    }
}

/**
 * What a person would likely say next, after Later saved or changed to-dos, or read your day.
 */
function followUpsFor(message: ChatMessage): string[] {
    const receipts = receiptsFor(message).filter(({ todo }) => !isDone(todo));

    if (receipts.length > 1) {
        return ['Undo that', 'What else is due this week?'];
    }

    if (receipts.length === 0) {
        const read = todosReadBy(message);

        if (read === null) {
            return [];
        }

        return read.length === 0
            ? [
                  'Plan tomorrow',
                  'Remind me to stretch in an hour',
                  'What can you do?',
              ]
            : [
                  "What's most urgent?",
                  'Push everything to next week',
                  'Plan tomorrow',
              ];
    }

    const [{ todo }] = receipts;

    return [
        ...(todo.due_at === null
            ? ['Tomorrow morning', 'Next Monday']
            : ['Make it 17:00 instead', 'Push it a week']),
        ...(todo.can_wait_for_replies && !todo.unless_replied
            ? ['Only if nobody replies']
            : []),
        'Undo that',
    ];
}

/**
 * The day each message starts, or null when it is on the same day as the message before it.
 */
function dayStartsOf(
    messages: ChatMessage[],
    timeZone: string | undefined,
): (string | null)[] {
    let lastDay: string | null = null;

    return messages.map((message) => {
        const day = dayOf(message, timeZone);

        if (day === null || day === lastDay) {
            return null;
        }

        lastDay = day;

        return day;
    });
}

/**
 * A quiet line where one day of the conversation ends and the next begins.
 */
function DayDivider({ label }: { label: string }) {
    return (
        <div
            role="separator"
            aria-label={label}
            className="flex items-center gap-4"
        >
            <span className="h-px flex-1 bg-border" />
            <SectionLabel>{label}</SectionLabel>
            <span className="h-px flex-1 bg-border" />
        </div>
    );
}

/**
 * How Later thought about its answer, folded away.
 */
function Reasoning({
    text,
    isThinking,
}: {
    text: string;
    isThinking: boolean;
}) {
    return (
        <details className="group/reasoning">
            <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-2 rounded-full text-xs font-medium text-muted-foreground hover:text-soft [&::-webkit-details-marker]:hidden">
                {isThinking ? (
                    <span className={shimmerClassName}>Thinking</span>
                ) : (
                    <>
                        <span
                            aria-hidden
                            className="size-1.5 rounded-full bg-muted-foreground"
                        />
                        How Later thought about it
                    </>
                )}
            </summary>
            <p className="mt-2 border-l border-input pl-4 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                {text}
            </p>
        </details>
    );
}

/**
 * Later's side of the conversation: what it said, the tools it used, and what it
 * asks before it acts.
 */
function AssistantMessage({
    message,
    canApprove,
    streaming,
    onSubmit,
    onRespond,
    timeZone,
    isCommandReply,
    isLatest,
    isFirst,
    isLive,
    isWritten,
    className,
}: {
    message: ChatMessage;
    canApprove: boolean;
    streaming: boolean;
    onSubmit: (prompt: string) => void;
    onRespond: ChatRenderProps['respond'];
    timeZone: string | undefined;
    isCommandReply: boolean;
    isLatest: boolean;
    isFirst: boolean;
    isLive: boolean;
    isWritten: boolean;
    className?: string;
}) {
    const options = isLatest && !streaming ? optionsFor(message) : [];
    const groups = groupParts(message.parts);
    const approvals = canApprove ? message.approvals : [];
    const firstTextIndex = groups.findIndex(
        (group) => group.type === 'text' && group.text,
    );
    const lastTextIndex = groups.findLastIndex(
        (group) => group.type === 'text' && group.text,
    );
    const lastGroup = groups.at(-1);
    const isWorking =
        isAwaitingContent(message) ||
        (message.status === 'streaming' && lastGroup?.type === 'tools');
    const leadingTools = groups[0]?.type === 'tools' ? groups[0] : null;

    function toolChips(parts: ChatToolPart[]): ReactNode {
        return toolRuns(parts).map((run, runIndex) => (
            <ToolChip
                key={runIndex}
                state={run.state}
                count={run.count}
                isLive={isLive}
                action={
                    tipForTool(run.name) && <Tip id={tipForTool(run.name)!} />
                }
            >
                {run.label}
            </ToolChip>
        ));
    }

    return (
        <LaterMessage
            time={sentAt(message, timeZone)}
            isNow={approvals.length > 0}
            aside={
                leadingTools && (
                    <div className="flex flex-wrap gap-2">
                        {toolChips(leadingTools.parts)}
                    </div>
                )
            }
            note={
                isCommandReply ? (
                    <span className="inline-flex items-center gap-2 text-listening">
                        Handled in PHP, no AI
                        <Tip id="commands" />
                    </span>
                ) : undefined
            }
            className={cn('relative', className)}
        >
            {groups.map((group, index) => {
                if (group.type === 'tools') {
                    if (group === leadingTools) {
                        return null;
                    }

                    return (
                        <div key={index} className="flex flex-wrap gap-2">
                            {toolChips(group.parts)}
                        </div>
                    );
                }

                if (group.type === 'reasoning' && group.text) {
                    return (
                        <Reasoning
                            key={index}
                            text={group.text}
                            isThinking={
                                message.status === 'streaming' &&
                                index === groups.length - 1
                            }
                        />
                    );
                }

                if (group.type === 'text' && group.text) {
                    return (
                        <LaterText
                            key={index}
                            tone={index === firstTextIndex ? 'lead' : 'follow'}
                            html={renderStreamingMarkdown(group.text)}
                            isLive={isLive}
                            isWriting={
                                message.status === 'streaming' &&
                                index === groups.length - 1
                            }
                            trailing={
                                isFirst &&
                                index === lastTextIndex &&
                                (message.status !== 'streaming' ||
                                    isWritten) ? (
                                    <Tip id="agent" />
                                ) : undefined
                            }
                        />
                    );
                }

                if (group.type === 'source-url') {
                    return (
                        <a
                            key={index}
                            href={group.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-9 w-fit max-w-full items-center gap-1.5 text-sm text-primary underline decoration-primary/40 underline-offset-4 hover:text-primary-hover"
                        >
                            <span className="truncate">
                                {group.title ?? group.url}
                            </span>
                            <ExternalLink className="size-3.5 shrink-0" />
                        </a>
                    );
                }

                if (group.type === 'file' && group.url) {
                    return (
                        <a
                            key={index}
                            href={group.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-9 w-fit items-center gap-2 rounded-full border border-input px-3.5 text-[13px] text-soft hover:bg-accent"
                        >
                            <Paperclip className="size-3.5" />
                            {group.filename}
                        </a>
                    );
                }

                return null;
            })}

            {isWorking && (
                <span className="motion-safe:animate-fade-in">
                    <Working />
                </span>
            )}

            {options.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    {options.map((option, optionIndex) => (
                        <Chip
                            key={option}
                            onClick={() => onSubmit(option)}
                            className="motion-safe:animate-pop-in"
                            style={{ animationDelay: `${optionIndex * 50}ms` }}
                        >
                            {option}
                        </Chip>
                    ))}
                    <Tip id="ask" />
                </div>
            )}

            <ApprovalCards
                approvals={approvals}
                streaming={streaming}
                onRespond={onRespond}
            />

            {message.error && (
                <p className="flex items-center gap-2 text-sm text-late">
                    <span className="size-1.5 shrink-0 rounded-full bg-late" />
                    {message.error}
                </p>
            )}
        </LaterMessage>
    );
}

/**
 * The conversation with Later: its transcript, without bubbles, and the composer under it.
 */
export default function Conversation({
    chat,
    todos,
    today,
    clock,
    timeZone,
    header,
    isReplyWritten = false,
}: {
    chat: ChatRenderProps;
    todos: Todo[];
    today: string;
    clock: Clock;
    timeZone: string | undefined;
    header?: ReactNode;
    isReplyWritten?: boolean;
}) {
    const {
        messages,
        streaming,
        error,
        can,
        cancel,
        retry,
        clearError,
        queued,
        infiniteScrollProps,
    } = chat;
    const {
        container,
        spacerStyle,
        draft,
        setDraft,
        submit,
        files,
        rejectedFiles,
        accept,
        addFiles,
        removeFile,
    } = chat.composer;
    const { user } = usePage().props.auth;
    const voice = useVoiceInput({
        onTranscript: (text) => submit(text),
        onError: (message) => toast.error(message),
    });
    const last = messages.at(-1);
    const changes = last
        ? `${last.id}:${
              last.parts.filter(
                  (part) =>
                      part.type === 'dynamic-tool' &&
                      part.state === 'complete' &&
                      changingTools.has(part.toolName),
              ).length
          }`
        : '';
    const seenChanges = useRef(changes);

    /**
     * Your day follows Later as it works: each tool call that changes a to-do reloads it, mid-reply. Only the
     * newest message counts, so loading older messages or reading your day does not reload anything.
     */
    useEffect(() => {
        const [id, count] = changes.split(':');
        const [seenId, seenCount] = seenChanges.current.split(':');

        if (Number(count) > (id === seenId ? Number(seenCount) : 0)) {
            router.reload({ only: ['todos', 'today'] });
        }

        seenChanges.current = changes;
    }, [changes]);

    /**
     * Messages that were on the page when it loaded stay still. Older ones loaded by scrolling up land before
     * them, so they count as already there too; only the ones after are new.
     */
    const [knownIds, setKnownIds] = useState(
        () => new Set(messages.map((message) => message.id)),
    );
    const firstKnown = messages.findIndex((message) =>
        knownIds.has(message.id),
    );

    if (firstKnown > 0) {
        setKnownIds(
            new Set([
                ...knownIds,
                ...messages.slice(0, firstKnown).map((message) => message.id),
            ]),
        );
    }

    const isOld = (id: ChatMessage['id'], index: number) =>
        knownIds.has(id) || index < firstKnown;
    const arrival = (id: ChatMessage['id'], index: number) =>
        isOld(id, index) ? undefined : 'motion-safe:animate-fade-up';

    /**
     * When a reply finishes, Converse swaps the local ids of the prompt and the reply for the stored ones. Each
     * message keeps the key it was first shown with, so the swap does not mount it again and replay its entrance.
     */
    const messageKeys = useRef(new Map<ChatMessage['id'], string>());
    const shownIds = useRef<ChatMessage['id'][]>([]);
    const ids = messages.map((message) => message.id);
    const keys = messages.map((message, index) => {
        const known = messageKeys.current.get(message.id);

        if (known !== undefined) {
            return known;
        }

        const before = shownIds.current.at(index - messages.length);
        const key =
            before !== undefined && !ids.includes(before)
                ? (messageKeys.current.get(before) ?? before)
                : message.id;

        messageKeys.current.set(message.id, key);

        return key;
    });

    shownIds.current = ids;

    const status =
        voice.status === 'recording'
            ? 'Listening…'
            : voice.status === 'transcribing'
              ? 'Writing it down…'
              : '';
    const followUps =
        last && last.role !== 'user' && !streaming ? followUpsFor(last) : [];
    const isAsking =
        last !== undefined &&
        last.role !== 'user' &&
        optionsFor(last).length > 0;
    const shownSuggestions =
        streaming || isAsking
            ? []
            : followUps.length > 0
              ? followUps
              : suggestions;

    const dayStarts = dayStartsOf(messages, timeZone);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div
                ref={container}
                className="min-h-0 flex-1 overflow-y-auto [mask-image:linear-gradient(to_bottom,transparent,black_2.5rem,black_calc(100%-1.5rem),transparent)]"
            >
                <div className="mx-auto flex w-full max-w-[720px] flex-col gap-8 px-4 pt-6 pb-8 sm:px-10 sm:pt-10">
                    {header}

                    <LaterMessage time={clock.time} className="pt-2">
                        <p className="font-serif text-[26px] leading-[1.45] tracking-[-0.01em] sm:text-[30px]">
                            {greetingFor(clock.partOfDay)}
                            {user?.name
                                ? `, ${user.name.split(' ')[0]}`
                                : ''}.{' '}
                            {openingFor(todos, today, clock.time)}
                        </p>
                    </LaterMessage>

                    <InfiniteScroll
                        {...infiniteScrollProps!}
                        className="flex flex-col gap-8"
                    >
                        {messages.map((message, index) => {
                            const day = dayStarts[index];
                            const isQueued = queued.some(
                                ({ id }) => id === message.id,
                            );

                            return (
                                <Fragment key={keys[index]}>
                                    {day !== null && (
                                        <DayDivider
                                            label={dayLabel(day, timeZone)}
                                        />
                                    )}
                                    {message.role === 'user' ? (
                                        <UserMessage
                                            {...{ [promptAttribute]: '' }}
                                            isQueued={isQueued}
                                            files={message.parts.filter(
                                                (part): part is ChatFilePart =>
                                                    part.type === 'file',
                                            )}
                                            className={arrival(
                                                message.id,
                                                index,
                                            )}
                                        >
                                            {message.content}
                                        </UserMessage>
                                    ) : (
                                        <AssistantMessage
                                            message={message}
                                            canApprove={can.approve}
                                            streaming={streaming}
                                            onSubmit={submit}
                                            onRespond={chat.respond}
                                            timeZone={timeZone}
                                            isLatest={
                                                index === messages.length - 1
                                            }
                                            isWritten={
                                                isReplyWritten &&
                                                index === messages.length - 1
                                            }
                                            isLive={!isOld(message.id, index)}
                                            isFirst={
                                                index ===
                                                messages.findIndex(
                                                    (other) =>
                                                        other.role !== 'user',
                                                )
                                            }
                                            isCommandReply={
                                                messages[index - 1]?.role ===
                                                    'user' &&
                                                messages[
                                                    index - 1
                                                ].content.startsWith('/') &&
                                                !message.parts.some(
                                                    (part) =>
                                                        part.type ===
                                                        'dynamic-tool',
                                                )
                                            }
                                            className={arrival(
                                                message.id,
                                                index,
                                            )}
                                        />
                                    )}
                                </Fragment>
                            );
                        })}
                    </InfiniteScroll>

                    <div style={spacerStyle} />
                </div>
            </div>

            <div className="mx-auto w-full max-w-[720px] shrink-0 px-4 pb-4 sm:px-10 sm:pb-7">
                {error && (
                    <div
                        role="alert"
                        className="mb-3 flex items-center gap-2 rounded-2xl border border-late/40 bg-late/10 py-1.5 pr-1.5 pl-4 text-sm text-late motion-safe:animate-fade-up"
                    >
                        <span className="min-w-0 flex-1 leading-snug">
                            {error}
                        </span>
                        {can.retry && (
                            <button
                                type="button"
                                className="min-h-11 shrink-0 rounded-full px-3.5 font-semibold hover:bg-late/15"
                                onClick={() => retry()}
                            >
                                Retry
                            </button>
                        )}
                        <button
                            type="button"
                            className="min-h-11 shrink-0 rounded-full px-3.5 font-semibold hover:bg-late/15"
                            onClick={() => clearError()}
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                <Composer
                    draft={draft}
                    onDraftChange={setDraft}
                    onSubmit={() => submit()}
                    placeholder={placeholders[clock.partOfDay]}
                    suggestions={shownSuggestions}
                    onSuggestion={(suggestion) => submit(suggestion)}
                    streaming={streaming}
                    onCancel={() => cancel()}
                    voice={voice}
                    voiceAction={<Tip id="voice" />}
                    attachmentsAction={<Tip id="attachments" />}
                    attachments={{
                        files,
                        rejected: rejectedFiles,
                        accept,
                        add: addFiles,
                        remove: removeFile,
                    }}
                    onClear={
                        messages.length > 0
                            ? () =>
                                  router.post(
                                      newConversation.url(),
                                      {},
                                      {
                                          only: ['chat'],
                                          reset: ['chat.messages'],
                                      },
                                  )
                            : undefined
                    }
                    tools={
                        <>
                            <Tip id="chat" />
                            <span
                                aria-live="polite"
                                className={cn(
                                    'flex items-center gap-2 text-xs text-muted-foreground motion-safe:animate-fade-in',
                                    status === '' && 'sr-only',
                                )}
                            >
                                {status !== '' && (
                                    <span
                                        aria-hidden
                                        className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
                                    />
                                )}
                                {status}
                            </span>
                        </>
                    }
                />
            </div>
        </div>
    );
}
