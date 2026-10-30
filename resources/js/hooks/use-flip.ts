import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { usePrefersReducedMotion } from '@/components/landing/motion';

type Box = { x: number; y: number; width: number; height: number };

type FlipOptions = {
    /**
     * Glide items that changed position. Turn it off for lists that only grow.
     */
    move?: boolean;
};

const FLIP = 'flip';

/**
 * Read a motion token from app.css, so CSS and the Web Animations API share one curve and one set of durations.
 */
function token(name: string, fallback: string): string {
    return (
        getComputedStyle(document.documentElement)
            .getPropertyValue(name)
            .trim() || fallback
    );
}

function milliseconds(value: string): number {
    return value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;
}

/**
 * Animate the `[data-flip-id]` items of a container whenever `dependency` changes, whoever changed it:
 * items that moved glide from their old place (FLIP), new items fade in, removed items fade out where they were.
 * The first render never animates, and `settle(id)` makes the next change to that item a small settle instead
 * of a glide, for items the user just put there by hand. Mark an item with `data-flip-enter="fade"` to enter
 * with a plain crossfade.
 */
export function useFlip(
    container: RefObject<HTMLElement | null>,
    dependency: unknown,
    { move = true }: FlipOptions = {},
): { settle: (id: string) => void } {
    const boxes = useRef(new Map<string, Box>());
    const elements = useRef(new Map<string, HTMLElement>());
    const settling = useRef(new Set<string>());
    const hasMounted = useRef(false);
    const reduced = usePrefersReducedMotion();

    const measure = useCallback((root: HTMLElement) => {
        const origin = root.getBoundingClientRect();
        const items = new Map<string, HTMLElement>();
        const measured = new Map<string, Box>();

        root.querySelectorAll<HTMLElement>('[data-flip-id]').forEach(
            (element) => {
                const id = element.dataset.flipId!;

                element
                    .getAnimations()
                    .forEach(
                        (animation) =>
                            animation.id === FLIP && animation.cancel(),
                    );

                const rect = element.getBoundingClientRect();

                items.set(id, element);
                measured.set(id, {
                    x: rect.left - origin.left,
                    y: rect.top - origin.top,
                    width: rect.width,
                    height: rect.height,
                });
            },
        );

        return { items, measured };
    }, []);

    useLayoutEffect(() => {
        const root = container.current;

        if (!root) {
            return;
        }

        const { items, measured } = measure(root);

        if (hasMounted.current && !reduced) {
            const easing = token('--ease-out', 'ease-out');
            const travel = milliseconds(token('--motion-travel', '420ms'));
            const ui = milliseconds(token('--motion-ui', '220ms'));

            items.forEach((element, id) => {
                const before = boxes.current.get(id);
                const after = measured.get(id)!;

                if (settling.current.delete(id)) {
                    element.animate(
                        [
                            { transform: 'scale(1.03)', opacity: 0.85 },
                            { transform: 'none', opacity: 1 },
                        ],
                        { id: FLIP, duration: ui, easing },
                    );

                    return;
                }

                if (!before) {
                    element.animate(
                        element.dataset.flipEnter === 'fade'
                            ? [{ opacity: 0 }, { opacity: 1 }]
                            : [
                                  {
                                      opacity: 0,
                                      transform: 'translateY(-8px) scale(0.97)',
                                  },
                                  { opacity: 1, transform: 'none' },
                              ],
                        { id: FLIP, duration: ui, easing, fill: 'backwards' },
                    );

                    return;
                }

                const dx = before.x - after.x;
                const dy = before.y - after.y;

                if (move && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
                    element.animate(
                        [
                            {
                                transform: `translate(${dx}px, ${dy}px)`,
                                zIndex: 2,
                            },
                            { transform: 'none', zIndex: 2 },
                        ],
                        { id: FLIP, duration: travel, easing },
                    );
                }
            });

            elements.current.forEach((element, id) => {
                const box = boxes.current.get(id);

                if (items.has(id) || element.isConnected || !box) {
                    return;
                }

                Object.assign(element.style, {
                    position: 'absolute',
                    left: `${box.x}px`,
                    top: `${box.y}px`,
                    width: `${box.width}px`,
                    height: `${box.height}px`,
                    margin: '0',
                    pointerEvents: 'none',
                });
                element.removeAttribute('data-flip-id');
                element.inert = true;
                element.setAttribute('aria-hidden', 'true');
                root.appendChild(element);

                element
                    .animate(
                        [
                            { opacity: 1, transform: 'none' },
                            { opacity: 0, transform: 'scale(0.96)' },
                        ],
                        { duration: ui, easing, fill: 'forwards' },
                    )
                    .finished.then(
                        () => element.remove(),
                        () => element.remove(),
                    );
            });
        }

        boxes.current = measured;
        elements.current = items;
        hasMounted.current = true;
    }, [container, dependency, measure, move, reduced]);

    useEffect(() => {
        const root = container.current;

        if (!root) {
            return;
        }

        const observer = new ResizeObserver(() => {
            const running = root
                .getAnimations({ subtree: true })
                .some((animation) => animation.id === FLIP);

            if (!running) {
                boxes.current = measure(root).measured;
            }
        });

        observer.observe(root);

        return () => observer.disconnect();
    }, [container, measure]);

    const settle = useCallback((id: string) => {
        settling.current.add(id);
    }, []);

    return { settle };
}
