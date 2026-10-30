import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

/**
 * Markdown in Later's voice: serif prose, with lists, tables and code set quietly in the UI faces.
 */
export const markdownClassName =
    'space-y-3 break-words [&_a]:text-primary [&_a]:underline [&_a]:decoration-primary/40 [&_a]:underline-offset-4 [&_a:hover]:text-primary-hover [&_a:hover]:decoration-primary-hover [&_blockquote]:border-l [&_blockquote]:border-input [&_blockquote]:pl-4 [&_blockquote]:text-soft [&_code]:rounded-md [&_code]:bg-card [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.7em] [&_em]:italic [&_h1]:text-[1.15em] [&_h2]:text-[1.1em] [&_h3]:font-medium [&_hr]:border-border [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:marker:text-muted-foreground [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-card [&_pre]:px-3.5 [&_pre]:py-3 [&_pre]:font-mono [&_pre]:text-[12px] [&_pre]:leading-[1.6] [&_pre]:[font-variant-ligatures:none] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[12px] [&_strong]:font-medium [&_strong]:text-foreground [&_table]:w-full [&_table]:font-sans [&_table]:text-sm [&_td]:border-t [&_td]:border-border [&_td]:py-2 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:tracking-[0.08em] [&_th]:text-muted-foreground [&_th]:uppercase [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:marker:text-muted-foreground';

/**
 * A blinking amber caret after the last line, for a reply still being written.
 */
const caretClassName =
    "[&>*:last-child]:after:ml-1 [&>*:last-child]:after:inline-block [&>*:last-child]:after:h-[0.9em] [&>*:last-child]:after:w-px [&>*:last-child]:after:bg-primary [&>*:last-child]:after:align-[-0.1em] [&>*:last-child]:after:content-[''] motion-safe:[&>*:last-child]:after:animate-pulse";

/**
 * How a streamed word comes in: the fade itself, the step between the words of one chunk, and the longest wait.
 */
const wordDuration = 320;
const wordStagger = 18;
const maxWordStagger = 480;

/**
 * Where a chunk of streamed text starts, as an offset in the text, and when it arrived.
 */
type Reveal = { from: number; at: number };

/**
 * Wrap the words that are still coming in, so each fades in on its own. A word keeps the timing of the chunk it
 * arrived in, so re-setting the HTML on the next chunk continues its fade instead of restarting it.
 */
function revealWords(root: HTMLElement, reveals: Reveal[], now: number): void {
    if (reveals.length === 0) {
        return;
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];

    while (walker.nextNode()) {
        nodes.push(walker.currentNode as Text);
    }

    let offset = 0;
    let chunk: Reveal | null = null;
    let index = 0;

    for (const node of nodes) {
        const text = node.data;
        const start = offset;

        offset += text.length;

        if (offset <= reveals[0].from) {
            continue;
        }

        const fragment = document.createDocumentFragment();
        let position = start;

        for (const token of text.split(/(\s+)/)) {
            if (token === '') {
                continue;
            }

            const current: Reveal | null =
                reveals.findLast(({ from }) => from <= position) ?? null;
            const delay =
                current === null
                    ? null
                    : current.at +
                      Math.min(
                          (current === chunk ? index : 0) * wordStagger,
                          maxWordStagger,
                      ) -
                      now;

            if (
                /^\s+$/.test(token) ||
                delay === null ||
                delay + wordDuration <= 0
            ) {
                fragment.append(token);
            } else {
                index = current === chunk ? index + 1 : 1;
                chunk = current;

                const word = document.createElement('span');

                word.className = 'motion-safe:animate-word-in';
                word.style.animationDelay = `${Math.round(delay)}ms`;
                word.textContent = token;
                fragment.append(word);
            }

            position += token.length;
        }

        node.replaceWith(fragment);
    }
}

const toneClassNames = {
    lead: 'text-[19px] leading-[1.55] text-foreground sm:text-[21px] sm:leading-[1.5]',
    follow: 'text-[18px] leading-[1.55] text-soft sm:text-[19px]',
};

/**
 * Text with a light sweeping across it, for what Later is doing right now.
 */
export const shimmerClassName =
    'bg-[linear-gradient(90deg,var(--muted-foreground)_35%,var(--foreground)_50%,var(--muted-foreground)_65%)] bg-[length:200%_100%] bg-clip-text text-transparent motion-safe:animate-shimmer';

/**
 * The small "Later · 21:30" line over what Later says. `isNow` marks the message that is about right now.
 */
export function LaterLabel({
    time,
    note,
    isNow = false,
    className,
}: {
    time?: string | null;
    note?: ReactNode;
    isNow?: boolean;
    className?: string;
}) {
    return (
        <p
            className={cn(
                'flex flex-wrap items-center gap-x-1.5 text-xs font-medium',
                isNow ? 'text-primary' : 'text-muted-foreground',
                className,
            )}
        >
            <span>Later</span>
            {time && (
                <>
                    <span aria-hidden>·</span>
                    <span>{time}</span>
                </>
            )}
            {isNow && (
                <>
                    <span aria-hidden>·</span>
                    <span>now</span>
                </>
            )}
            {note && (
                <>
                    <span aria-hidden>·</span>
                    {note}
                </>
            )}
        </p>
    );
}

/**
 * What Later says, in its serif voice and without a bubble. Pass `html` for rendered markdown, or children.
 * `trailing` sits at the end of the last line, like a word of its own.
 */
export function LaterText({
    html,
    tone = 'lead',
    isWriting = false,
    isLive = false,
    trailing,
    className,
    children,
}: {
    html?: string;
    tone?: keyof typeof toneClassNames;
    isWriting?: boolean;
    isLive?: boolean;
    trailing?: ReactNode;
    className?: string;
    children?: ReactNode;
}) {
    const container = useRef<HTMLDivElement>(null);
    const [trailingHost, setTrailingHost] = useState<HTMLElement | null>(null);
    const hasTrailing = trailing !== undefined && trailing !== null;
    const shown = useRef<number | null>(null);
    const reveals = useRef<Reveal[]>([]);

    /**
     * While Later writes, every chunk it adds fades in word by word, and so does a live reply that arrives
     * whole. Text that was already there when the page loaded stays still.
     */
    useLayoutEffect(() => {
        const root = container.current;

        if (!root || html === undefined) {
            return;
        }

        const length = root.textContent?.length ?? 0;
        const now = performance.now();

        if (!isWriting && !isLive && shown.current === null) {
            shown.current = length;

            return;
        }

        const from = shown.current ?? 0;

        shown.current = length;

        if (length > from) {
            reveals.current.push({ from, at: now });
        }

        reveals.current = reveals.current.filter(
            ({ at }) => at + maxWordStagger + wordDuration > now,
        );

        revealWords(root, reveals.current, now);
    }, [html, isWriting, isLive]);

    /**
     * The markdown is set as HTML, so the trailing element gets a spot inside its last block each time it changes.
     */
    useLayoutEffect(() => {
        let block = container.current?.lastElementChild;

        while (block && ['UL', 'OL'].includes(block.tagName)) {
            block = block.lastElementChild;
        }

        if (!hasTrailing || !block) {
            setTrailingHost(null);

            return;
        }

        const host = document.createElement('span');

        host.className = 'ml-2 inline-flex align-middle';
        block.appendChild(host);
        setTrailingHost(host);

        return () => host.remove();
    }, [html, hasTrailing]);

    const classes = cn(
        'font-serif',
        toneClassNames[tone],
        markdownClassName,
        isWriting && caretClassName,
        className,
    );

    if (html !== undefined) {
        return (
            <>
                <div
                    ref={container}
                    className={classes}
                    dangerouslySetInnerHTML={{ __html: html }}
                />
                {trailingHost && createPortal(trailing, trailingHost)}
            </>
        );
    }

    return (
        <div ref={container} className={classes}>
            <p>{children}</p>
            {trailingHost && createPortal(trailing, trailingHost)}
        </div>
    );
}

/**
 * What Later is doing while it works, right under its last step, such as "Thinking".
 */
export function Working({ label = 'Thinking' }: { label?: string }) {
    return (
        <span
            role="status"
            className={cn(
                'flex min-h-8 w-fit items-center text-sm font-medium',
                shimmerClassName,
            )}
        >
            {label}
        </span>
    );
}

/**
 * Three soft dots while Later has not written anything yet.
 */
export function Typing() {
    return (
        <span
            className="flex h-8 items-center gap-1.5"
            role="status"
            aria-label="Later is writing"
        >
            {[0, 160, 320].map((delay) => (
                <span
                    key={delay}
                    className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse"
                    style={{ animationDelay: `${delay}ms` }}
                />
            ))}
        </span>
    );
}

/**
 * One message from Later: its label, then whatever it said, used, and asked. `aside` sits on the label's line,
 * such as the tools Later used before it wrote anything.
 */
export default function LaterMessage({
    time,
    note,
    isNow,
    aside,
    className,
    children,
}: {
    time?: string | null;
    note?: ReactNode;
    isNow?: boolean;
    aside?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <article className={cn('flex min-w-0 flex-col gap-3', className)}>
            {aside ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <LaterLabel time={time} note={note} isNow={isNow} />
                    {aside}
                </div>
            ) : (
                <LaterLabel time={time} note={note} isNow={isNow} />
            )}
            {children}
        </article>
    );
}
