import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';

/**
 * A package Later is built with, in bold, linking to its docs.
 */
function PackageLink({
    href,
    children,
}: {
    href: string;
    children: ReactNode;
}) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 transition-colors duration-(--motion-fast) ease-out hover:text-primary-hover"
        >
            {children}
        </a>
    );
}

/**
 * What Later is built with, in plain words.
 */
const pieces: { name: string; detail: ReactNode }[] = [
    {
        name: 'The app',
        detail: (
            <>
                Laravel's{' '}
                <PackageLink href="https://laravel.com/php/docs/starter-kits">
                    React starter kit
                </PackageLink>
                , with Inertia: the pages you see, built with Laravel and React.
            </>
        ),
    },
    {
        name: 'The agent',
        detail: (
            <>
                Built with the{' '}
                <PackageLink href="https://laravel.com/php/docs/ai-sdk">
                    AI SDK
                </PackageLink>
                : the agent you talk to, its tools, its memory, voice notes and
                more.
            </>
        ),
    },
    {
        name: 'The channels',
        detail: (
            <>
                <PackageLink href="https://laravel.com/php/docs/converse">
                    Converse
                </PackageLink>{' '}
                brings that agent to this page, and to Slack, Telegram and
                GitHub.
            </>
        ),
    },
];

/**
 * The first thing a new account sees: that Later is a demo of Laravel's Agent Stack, what it is made of,
 * and how to ask about any part of it.
 */
export default function WelcomeDialog({
    open,
    onOpenChange,
    hasTips,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    hasTips: boolean;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="gap-6 sm:max-w-lg">
                <div className="flex flex-col gap-3">
                    <DialogTitle className="font-serif text-[32px] leading-tight font-normal">
                        Welcome to Later.
                    </DialogTitle>
                    <DialogDescription className="text-[15px] leading-relaxed text-soft">
                        Later is a demo of Laravel's Agent Stack: the packages
                        Laravel gives you to build AI agents. It's a real app
                        you can use and learn from, and all of its code is open.
                        Here is what it's made of.
                    </DialogDescription>
                </div>

                <dl className="flex flex-col gap-4">
                    {pieces.map((piece) => (
                        <div key={piece.name} className="flex flex-col gap-1">
                            <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                                {piece.name}
                            </dt>
                            <dd className="text-[15px] leading-relaxed">
                                {piece.detail}
                            </dd>
                        </div>
                    ))}
                </dl>

                {hasTips && (
                    <p className="flex items-start gap-3 rounded-2xl bg-background p-4 text-[15px] leading-relaxed">
                        <span
                            aria-hidden
                            className="mt-0.5 inline-flex size-[22px] shrink-0 items-center justify-center rounded-full border border-primary/60 text-xs font-semibold text-primary"
                        >
                            ?
                        </span>
                        <span>
                            Hover over any amber question mark to see exactly
                            how that part works, with its code.
                        </span>
                    </p>
                )}

                <p className="text-[14px] leading-relaxed text-soft">
                    Want to go deeper? Guides and docs for all of it live at{' '}
                    <a
                        href="https://laravel.com/ai"
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline decoration-primary/40 underline-offset-4 hover:text-primary-hover"
                    >
                        laravel.com/ai
                    </a>
                    .
                </p>

                <DialogFooter className="gap-2">
                    <DialogClose asChild>
                        <Button>Got it</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
