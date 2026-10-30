import { usePage, usePoll } from '@inertiajs/react';
import { useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { channelActions, channelIcons } from '@/components/later/channels';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Channel } from '@/types';

/**
 * One line on where Later answers you in a channel, or how to reach it there.
 */
function ChannelSummary({ channel }: { channel: Channel }) {
    if (channel.platform === 'github' && channel.connected) {
        const [first, second, ...rest] = channel.repositories;

        if (first === undefined) {
            return 'Installed, but on no repositories yet.';
        }

        return (
            <>
                Mention @later in{' '}
                <span className="text-foreground">{first}</span>
                {second !== undefined && (
                    <>
                        {rest.length > 0 ? ', ' : ' and '}
                        <span className="text-foreground">{second}</span>
                    </>
                )}
                {rest.length > 0 && ` and ${rest.length} more`}.
            </>
        );
    }

    if (channel.connected) {
        return 'Later knows you here. Message it any time.';
    }

    if (channel.url === null) {
        return `Not set up on this copy of Later: it has no ${channel.label} keys.`;
    }

    return channelHints[channel.platform];
}

/**
 * One channel as one row: its icon, its name, one line on where Later answers, and on the right whether it is
 * connected. The whole row is the link that connects it, or that adds repositories on GitHub.
 */
function ChannelRow({ channel }: { channel: Channel }) {
    const Icon = channelIcons[channel.platform];
    const href =
        channel.url !== null &&
        (!channel.connected || channel.platform === 'github')
            ? channel.url
            : null;
    const isUnavailable = !channel.connected && channel.url === null;
    const content = (
        <>
            <span
                aria-hidden
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-2xl border',
                    isUnavailable && 'opacity-50',
                    channel.connected
                        ? 'border-listening/30 bg-listening/10 text-listening'
                        : 'border-border bg-card text-muted-foreground',
                )}
            >
                <Icon className="size-[18px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                    className={cn(
                        'flex flex-wrap items-center gap-x-2.5 text-[15px] font-medium',
                        isUnavailable && 'text-muted-foreground',
                    )}
                >
                    {channel.label}
                    {channel.connected && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-listening">
                            <span className="size-1.5 rounded-full bg-listening" />
                            Connected
                        </span>
                    )}
                </span>
                <span className="text-[13px] leading-relaxed break-words text-muted-foreground">
                    <ChannelSummary channel={channel} />
                </span>
            </span>
            {href && (
                <span
                    aria-hidden
                    className={cn(
                        'flex h-8 shrink-0 items-center justify-center gap-1 rounded-full border border-input text-[13px] font-medium text-soft transition-colors duration-(--motion-fast) ease-out group-hover:border-soft/40 group-hover:text-foreground',
                        channel.connected ? 'w-8' : 'pr-2.5 pl-3',
                    )}
                >
                    {!channel.connected && 'Connect'}
                    <ArrowUpRight className="size-3.5" />
                </span>
            )}
        </>
    );
    const className = 'flex min-h-[72px] items-center gap-4 px-4 py-3';

    if (href === null) {
        return <div className={className}>{content}</div>;
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`${channel.platform === 'github' && channel.connected ? 'Add repositories' : channelActions[channel.platform]}, opens in a new tab`}
            className={cn(
                className,
                'group transition-colors duration-(--motion-fast) ease-out hover:bg-card',
            )}
        >
            {content}
        </a>
    );
}

/**
 * How to reach Later in each channel, before it knows you there.
 */
const channelHints: Record<Channel['platform'], string> = {
    github: 'Mention @later in an issue or a PR.',
    slack: 'Mention Later in a channel, or message it.',
    telegram: 'Message the Later bot, like a friend.',
};

/**
 * The second thing a new account sees: the channels Later works in, which ones know you, and how to connect the rest.
 */
export default function ConnectDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { channels } = usePage().props;
    const { start, stop } = usePoll(
        2_000,
        { only: ['channels'] },
        { autoStart: false },
    );

    /**
     * While the dialog is open, a channel connected in another app, such as Telegram, shows up as connected within a couple of seconds.
     */
    useEffect(() => {
        if (!open) {
            return;
        }

        start();

        return () => stop();
    }, [open, start, stop]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto sm:max-w-lg">
                <div className="flex flex-col gap-3">
                    <DialogTitle className="font-serif text-[32px] leading-tight font-normal">
                        Connect your channels.
                    </DialogTitle>
                    <DialogDescription className="text-[15px] leading-relaxed text-soft">
                        Later works on this page, and also in GitHub, Slack and
                        Telegram. Click a channel to connect it, then send Later
                        a message there. You can save to-dos there and get them
                        back there when they're due.
                    </DialogDescription>
                </div>

                <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-card border border-border bg-background">
                    {channels.map((channel) => (
                        <li key={channel.platform}>
                            <ChannelRow channel={channel} />
                        </li>
                    ))}
                </ul>

                <p className="text-[14px] leading-relaxed text-soft">
                    You can do this any time: the icons at the top of the page
                    show which channels are connected. Later reaches these apps
                    through Converse.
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
