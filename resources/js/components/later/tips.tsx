import { router, useHttp } from '@inertiajs/react';
import { ArrowDown, ArrowUp, ArrowUpRight, Code, EyeOff } from 'lucide-react';
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import TipsController from '@/actions/App/Http/Controllers/Settings/TipsController';
import TipsTourController from '@/actions/App/Http/Controllers/Settings/TipsTourController';
import { cn } from '@/lib/utils';

export type TipSnippet = {
    file: string;
    language: string;
    html: string;
};

export type TipData = {
    package: string;
    title: string;
    body: string;
    docs: string;
    snippets: TipSnippet[];
};

export type Tips = Record<string, TipData>;

/**
 * The tips of your day, keyed by the part they explain. Null when the user hid them, or off that page.
 */
export const TipsContext = createContext<Tips | null>(null);

/**
 * The tools that have a tip of their own, by name.
 */
const toolTips = new Set([
    'add_todo',
    'list_todos',
    'reschedule_todos',
    'delete_todo',
    'nudge',
    'catch_up',
    'ask',
    'update_settings',
]);

/**
 * Later's own tools that have no tip of their own.
 */
const laterToolsWithoutTip = new Set([
    'update_todo',
    'send_digest',
    'explain_yourself',
]);

/**
 * Whether the tool comes from GitHub's MCP server: in the web chat, every tool that is not Later's own.
 */
export function isGitHubTool(name: string): boolean {
    return !toolTips.has(name) && !laterToolsWithoutTip.has(name);
}

/**
 * Get the tip for a tool chip, if the tool has one.
 */
export function tipForTool(name: string): string | null {
    if (name === 'send_digest') {
        return 'digest';
    }

    if (isGitHubTool(name)) {
        return 'github';
    }

    return toolTips.has(name) ? name : null;
}

/**
 * Hide every tip, on every device, until the user shows them again in Settings.
 */
export function hideTips(): void {
    router.delete(TipsController.destroy.url(), { preserveScroll: true });
}

/**
 * The tips the first-run tour points at, in order. Once all were opened, a last step says the other "?" work the same.
 */
const tour = ['agent', 'list_todos', 'chat'];

type TourState = {
    step: number;
    open: string | null;
};

let tourState: TourState = {
    step: -1,
    open: null,
};

const tourListeners = new Set<() => void>();

function setTour(change: Partial<TourState>): void {
    tourState = { ...tourState, ...change };
    tourListeners.forEach((listener) => listener());
}

function subscribeToTour(listener: () => void): () => void {
    tourListeners.add(listener);

    return () => tourListeners.delete(listener);
}

/**
 * The first "?" on the page for a tip that can be seen, such as the one at the end of Later's first answer.
 */
function visibleTip(id: string): HTMLElement | undefined {
    return [
        ...document.querySelectorAll<HTMLElement>(`[data-tip="${id}"]`),
    ].find((element) => element.getClientRects().length > 0);
}

const cardWidth = 480;
const hintWidth = 280;
const gutter = 16;
const gap = 10;
const reach = 120;

type Layout = {
    card: CSSProperties;
};

/**
 * The card's width on this screen.
 */
function cardWidthOnScreen(): number {
    if (typeof window === 'undefined') {
        return cardWidth;
    }

    return Math.min(cardWidth, window.innerWidth - gutter * 2);
}

/**
 * Keep the card out of sight at its real width, so its height is measured as it will show.
 */
function hidden(): Layout {
    return {
        card: {
            visibility: 'hidden',
            left: 0,
            top: 0,
            width: cardWidthOnScreen(),
        },
    };
}

/**
 * Place the card just over the "?", its bottom edge anchored above it, so it never covers what the pointer is on. When there is more room
 * under the "?" than over it and the card does not fit over it, it opens under it instead.
 */
function placement(trigger: DOMRect, height: number): Layout {
    const width = cardWidthOnScreen();
    const left = Math.min(
        Math.max(trigger.left + trigger.width / 2 - width / 2, gutter),
        window.innerWidth - width - gutter,
    );
    const above = trigger.top - gap - gutter;
    const below = window.innerHeight - trigger.bottom - gap - gutter;

    if (above >= height || above >= below) {
        return {
            card: {
                left,
                width,
                bottom: window.innerHeight - trigger.top + gap,
                maxHeight: above,
            },
        };
    }

    return {
        card: { left, width, top: trigger.bottom + gap, maxHeight: below },
    };
}

/**
 * How far the pointer is from a box, zero when it is inside.
 */
function distance(x: number, y: number, box: DOMRect): number {
    return Math.hypot(
        Math.max(box.left - x, 0, x - box.right),
        Math.max(box.top - y, 0, y - box.bottom),
    );
}

/**
 * Where all of Later's code lives.
 */
const repository = 'https://github.com/laravel/later';

/**
 * Set the names wrapped in backticks, such as `list_todos`, as code.
 */
function withCode(text: string): ReactNode[] {
    return text.split(/(`[^`]+`)/).map((part, index) =>
        part.startsWith('`') && part.endsWith('`') ? (
            <code
                key={index}
                className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[0.8em]"
            >
                {part.slice(1, -1)}
            </code>
        ) : (
            part
        ),
    );
}

/**
 * Get the text of a tip without its backticks, for screen readers.
 */
function plain(text: string): string {
    return text.replaceAll('`', '');
}

/**
 * The large card a tip opens: what the part is, the simplified code behind it, and where to read more.
 */
function TipCard({ tip }: { tip: TipData }) {
    return (
        <>
            <div className="flex flex-col gap-2.5 px-5 pt-5">
                <span className="w-fit rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-primary uppercase">
                    {tip.package}
                </span>
                <p className="font-serif text-[22px] leading-tight">
                    {withCode(tip.title)}
                </p>
                <p className="text-[14px] leading-relaxed text-soft">
                    {withCode(tip.body)}
                </p>
            </div>

            <div className="flex flex-col gap-2 px-5 pt-4">
                {tip.snippets.map((snippet) => (
                    <figure
                        key={snippet.file}
                        className="overflow-hidden rounded-xl border border-border bg-background"
                    >
                        <figcaption className="flex items-center justify-between gap-3 border-b border-border px-3.5 py-2 font-mono text-[11px] text-muted-foreground">
                            <span className="truncate">{snippet.file}</span>
                            <span className="shrink-0 tracking-[0.08em] uppercase">
                                {snippet.language}
                            </span>
                        </figcaption>
                        <pre className="hl overflow-x-auto px-3.5 py-3 font-mono text-[12px] leading-[1.6] text-soft [font-variant-ligatures:none]">
                            <code
                                dangerouslySetInnerHTML={{
                                    __html: snippet.html,
                                }}
                            />
                        </pre>
                    </figure>
                ))}
            </div>

            <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-1 border-t border-border bg-card px-3 py-1.5">
                <a
                    href={tip.docs}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-primary transition-colors hover:bg-accent hover:text-primary-hover"
                >
                    Read the docs
                    <ArrowUpRight className="size-3.5" />
                </a>
                <a
                    href={repository}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-soft transition-colors hover:bg-accent hover:text-foreground"
                >
                    <Code className="size-3.5" />
                    See the real code
                </a>
                <button
                    type="button"
                    onClick={hideTips}
                    className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                    <EyeOff className="size-3.5" />
                    Hide all tips
                </button>
            </div>
        </>
    );
}

/**
 * An amber "?" that explains how a part of your day is built. Hover, a click or a tap opens its card, and it
 * stays open until a click outside it, the mouse wandering far from it, Escape, or a click on the "?" that
 * did not just open it. Nothing when tips are hidden.
 *
 * A floating tip sits on the top-right corner of its positioned parent, over it, so the layout is the same
 * with tips and without.
 */
export function Tip({
    id,
    floating = false,
    className,
}: {
    id: string;
    floating?: boolean;
    className?: string;
}) {
    const tips = useContext(TipsContext);
    const tip = tips?.[id];
    const trigger = useRef<HTMLButtonElement>(null);
    const card = useRef<HTMLDivElement>(null);
    const timer = useRef<number | undefined>(undefined);
    const isHoverOpened = useRef(false);
    const [isOpen, setIsOpen] = useState(false);
    const [layout, setLayout] = useState<Layout>(hidden);

    const later = (callback: () => void, delay: number) => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(callback, delay);
    };

    const close = () => {
        window.clearTimeout(timer.current);
        isHoverOpened.current = false;
        setIsOpen(false);
    };

    useEffect(() => () => window.clearTimeout(timer.current), []);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        setTour({ open: id });

        return () => {
            setTour({
                open: null,
                step:
                    tour[tourState.step] === id
                        ? tourState.step + 1
                        : tourState.step,
            });
        };
    }, [id, isOpen]);

    useEffect(() => {
        if (!isOpen) {
            setLayout(hidden());

            return;
        }

        const place = () => {
            if (trigger.current && card.current) {
                setLayout(
                    placement(
                        trigger.current.getBoundingClientRect(),
                        card.current.scrollHeight,
                    ),
                );
            }
        };

        /**
         * Scrolling, such as the transcript following a reply, fires many times a frame: place the card once per frame.
         */
        let frame = 0;
        const schedulePlace = () => {
            if (frame === 0) {
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    place();
                });
            }
        };

        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;

            if (
                !trigger.current?.contains(target) &&
                !card.current?.contains(target)
            ) {
                close();
            }
        };

        const onPointerMove = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse' || !trigger.current) {
                return;
            }

            const boxes = [trigger.current.getBoundingClientRect()];

            if (card.current) {
                boxes.push(card.current.getBoundingClientRect());
            }

            if (
                boxes.every(
                    (box) =>
                        distance(event.clientX, event.clientY, box) > reach,
                )
            ) {
                close();
            }
        };

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
                trigger.current?.focus();
            }
        };

        const onOtherTipOpen = (event: Event) => {
            if ((event as CustomEvent).detail !== trigger.current) {
                close();
            }
        };

        place();
        window.addEventListener('resize', schedulePlace);
        window.addEventListener('scroll', schedulePlace, true);
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('later:tip-open', onOtherTipOpen);
        document.dispatchEvent(
            new CustomEvent('later:tip-open', { detail: trigger.current }),
        );

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', schedulePlace);
            window.removeEventListener('scroll', schedulePlace, true);
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('later:tip-open', onOtherTipOpen);
        };
    }, [isOpen]);

    if (!tip) {
        return null;
    }

    return (
        <>
            <button
                ref={trigger}
                type="button"
                data-tip={id}
                aria-label={`How it's built: ${plain(tip.title)}`}
                aria-expanded={isOpen}
                onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') {
                        later(() => {
                            isHoverOpened.current = true;
                            setIsOpen(true);
                        }, 120);
                    }
                }}
                onPointerLeave={() => {
                    if (!isOpen) {
                        window.clearTimeout(timer.current);
                    }
                }}
                onClick={(event) => {
                    event.stopPropagation();
                    window.clearTimeout(timer.current);
                    setIsOpen(!isOpen || isHoverOpened.current);
                    isHoverOpened.current = false;
                }}
                className={cn(
                    "relative inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border border-primary/60 font-sans text-[11px] leading-none font-semibold text-primary transition-colors before:absolute before:-inset-3 before:content-[''] hover:bg-primary hover:text-primary-foreground",
                    floating && 'absolute -top-2 -right-2 z-10 bg-background',
                    isOpen && 'bg-primary text-primary-foreground',
                    className,
                )}
            >
                ?
            </button>

            {isOpen &&
                createPortal(
                    <>
                        <div
                            ref={card}
                            role="dialog"
                            aria-label={plain(tip.title)}
                            onClick={(event) => event.stopPropagation()}
                            style={layout.card}
                            className="pointer-events-auto fixed z-50 animate-fade-in overflow-y-auto overscroll-contain rounded-2xl border border-input bg-card text-left text-foreground shadow-2xl"
                        >
                            <TipCard tip={tip} />
                        </div>
                    </>,
                    document.body,
                )}
        </>
    );
}

/**
 * The first-run tour: everything dims but the next "?", with an arrow telling you to hover it. Closing that tip
 * moves the arrow to the next one, and the last step says the rest work the same. Nothing while a tip is open.
 * Each step is saved on the user, so a refresh or another device picks the tour up where it was left.
 */
export function TipsTour({ saved }: { saved: number }) {
    const { step, open } = useSyncExternalStore(
        subscribeToTour,
        () => tourState,
        () => tourState,
    );
    const progress = useHttp({ step: saved });
    const persisted = useRef(saved);
    const id = tour[step];
    const [rect, setRect] = useState<DOMRect | null>(null);
    const isWaitingForArrow = step === 0 && open === null && !rect;
    const [hasWaitedTooLong, setHasWaitedTooLong] = useState(false);
    const [canHover] = useState(
        () =>
            typeof window !== 'undefined' &&
            window.matchMedia('(hover: hover)').matches,
    );

    useEffect(() => {
        persisted.current = saved;
        setTour({ step: saved });
    }, [saved]);

    /**
     * Save a step the tour moved to. A render from before the saved step was taken in, such as the old account's
     * step right after Start over, is skipped, or it would save that step on the new account.
     */
    useEffect(() => {
        if (step < 0 || step === persisted.current || step !== tourState.step) {
            return;
        }

        persisted.current = step;
        progress.transform(() => ({ step }));
        void progress.patch(TipsTourController.update.url());
    }, [step, progress]);

    /**
     * Until the first arrow shows, the page waits for Later's first answer. Give the page back if it never comes.
     */
    useEffect(() => {
        if (!isWaitingForArrow) {
            return;
        }

        const timer = setTimeout(() => setHasWaitedTooLong(true), 30_000);

        return () => clearTimeout(timer);
    }, [isWaitingForArrow]);

    /**
     * Each frame, find the "?" this step points at on the page, so the arrow follows it as the answer renders,
     * moves or is drawn again. Once Later's first answer is there, a step whose "?" is not, such as a reply that
     * read no to-dos, is skipped.
     */
    useEffect(() => {
        if (!id || open !== null) {
            setRect(null);

            return;
        }

        let frame = 0;
        let shown: HTMLElement | undefined;

        const follow = () => {
            const answer = visibleTip('agent');
            const target = answer && visibleTip(id);

            if (answer && !target) {
                setTour({ step: step + 1 });

                return;
            }

            if (target && target !== shown) {
                shown = target;
                target.scrollIntoView({ block: 'center', behavior: 'smooth' });
            }

            setRect((previous) => {
                if (!target) {
                    return null;
                }

                const next = target.getBoundingClientRect();

                return previous &&
                    previous.top === next.top &&
                    previous.left === next.left
                    ? previous
                    : next;
            });
            frame = window.requestAnimationFrame(follow);
        };

        follow();

        return () => window.cancelAnimationFrame(frame);
    }, [id, open, step]);

    if (open !== null || step < 0 || step > tour.length) {
        return null;
    }

    if (step === tour.length) {
        return createPortal(
            <div
                role="dialog"
                aria-label="Tips"
                onClick={() => setTour({ step: step + 1 })}
                className="fixed inset-0 z-40 flex animate-fade-in items-center justify-center bg-black/60 px-4"
            >
                <div className="flex max-w-sm flex-col items-start gap-4 rounded-card border border-border bg-card p-6 shadow-2xl">
                    <p className="font-serif text-[22px] leading-tight">
                        That's the idea.
                    </p>
                    <p className="text-[15px] leading-relaxed text-soft">
                        {canHover ? 'Hover' : 'Tap'} any amber{' '}
                        <span className="inline-flex size-[18px] items-center justify-center rounded-full border border-primary/60 text-[11px] font-semibold text-primary">
                            ?
                        </span>{' '}
                        to see how that part of Later is built.
                    </p>
                    <button
                        type="button"
                        className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                    >
                        Got it
                    </button>
                </div>
            </div>,
            document.body,
        );
    }

    if (!rect) {
        return !isWaitingForArrow || hasWaitedTooLong
            ? null
            : createPortal(
                  <div aria-hidden className="fixed inset-0 z-40" />,
                  document.body,
              );
    }

    const label = [
        `${canHover ? 'Hover' : 'Tap'} the ? to see how Later wrote this answer`,
        'And this one shows how Later read your day',
        'And this one shows how this chat is built',
    ][step];
    const isAbove = rect.top > 140;
    const center = rect.left + rect.width / 2;
    const left = Math.min(
        Math.max(center - hintWidth / 2, gutter),
        window.innerWidth - hintWidth - gutter,
    );
    const Arrow = isAbove ? ArrowDown : ArrowUp;

    return createPortal(
        <div
            aria-live="polite"
            className="pointer-events-none fixed inset-0 z-40"
        >
            <div
                style={{
                    left: rect.left - 6,
                    top: rect.top - 6,
                    width: rect.width + 12,
                    height: rect.height + 12,
                }}
                className="absolute animate-fade-in rounded-full shadow-[0_0_0_200vmax_rgb(0_0_0/0.6)] ring-2 ring-primary"
            />
            <div
                style={{
                    left,
                    width: hintWidth,
                    ...(isAbove
                        ? { bottom: window.innerHeight - rect.top + 12 }
                        : { top: rect.bottom + 12 }),
                }}
                className={cn(
                    'absolute flex animate-fade-in items-center gap-1 text-center',
                    isAbove ? 'flex-col' : 'flex-col-reverse',
                )}
            >
                <p className="rounded-2xl bg-card px-4 py-2.5 text-[15px] leading-snug text-foreground">
                    {label}
                </p>
                <span
                    style={{
                        transform: `translateX(${center - left - hintWidth / 2}px)`,
                    }}
                >
                    <Arrow
                        aria-hidden
                        className="size-7 text-primary motion-safe:animate-bounce"
                    />
                </span>
            </div>
        </div>,
        document.body,
    );
}
