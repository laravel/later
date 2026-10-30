import { useEffect, useState } from 'react';

export const TYPING_INTERVAL = 28;

/**
 * Whether the visitor asked the operating system for less motion.
 */
export function usePrefersReducedMotion(): boolean {
    const [reduced, setReduced] = useState(false);

    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReduced(query.matches);

        update();
        query.addEventListener('change', update);

        return () => query.removeEventListener('change', update);
    }, []);

    return reduced;
}

/**
 * Types the text one character at a time once active, or shows it whole when motion is reduced.
 */
export function useTyping(
    text: string,
    active: boolean,
    reduced: boolean,
): { typed: string; isTyping: boolean } {
    const [length, setLength] = useState(0);

    useEffect(() => {
        if (!active || reduced) {
            setLength(0);

            return;
        }

        const timer = setInterval(
            () =>
                setLength((current) => {
                    if (current >= text.length) {
                        clearInterval(timer);

                        return current;
                    }

                    return current + 1;
                }),
            TYPING_INTERVAL,
        );

        return () => clearInterval(timer);
    }, [text, active, reduced]);

    if (reduced) {
        return { typed: active ? text : '', isTyping: false };
    }

    return {
        typed: text.slice(0, length),
        isTyping: active && length < text.length,
    };
}

/**
 * How long typing a message takes, plus a short beat to read it.
 */
export function typingDuration(text: string, pause = 450): number {
    return text.length * TYPING_INTERVAL + pause;
}

/**
 * Plays a small local sequence once started: returns how many of its beats have passed.
 */
export function useSequence(
    started: boolean,
    durations: number[],
    reduced: boolean,
): number {
    const [beat, setBeat] = useState(0);
    const duration = beat < durations.length ? durations[beat] : null;

    useEffect(() => {
        if (!started || reduced || duration === null) {
            return;
        }

        const timer = setTimeout(() => setBeat(beat + 1), duration);

        return () => clearTimeout(timer);
    }, [started, reduced, beat, duration]);

    if (!started) {
        return 0;
    }

    return reduced ? durations.length : beat;
}
