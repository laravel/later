import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, Github, Send, Slack } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { index as connectedAccounts } from '@/routes/connected-accounts';
import type { Channel } from '@/types';

/**
 * The icon of each channel.
 */
export const channelIcons: Record<Channel['platform'], LucideIcon> = {
    github: Github,
    slack: Slack,
    telegram: Send,
};

/**
 * The tip that explains how each channel is built.
 */
export const channelTips: Record<Channel['platform'], string> = {
    github: 'github_app',
    slack: 'slack',
    telegram: 'telegram',
};

/**
 * The label of the link that connects each channel.
 */
export const channelActions: Record<Channel['platform'], string> = {
    github: 'Install on GitHub',
    slack: 'Add to Slack',
    telegram: 'Open in Telegram',
};

/**
 * The link that connects a channel. Once GitHub is connected, the same link adds repositories.
 */
export function ChannelGuide({ channel }: { channel: Channel }) {
    if (!channel.url) {
        return null;
    }

    return (
        <Button variant="outline" size="sm" className="w-fit" asChild>
            <a href={channel.url} target="_blank" rel="noreferrer">
                {channel.platform === 'github' && channel.connected
                    ? 'Add repositories'
                    : channelActions[channel.platform]}
                <ArrowUpRight aria-hidden />
            </a>
        </Button>
    );
}

/**
 * The channels in the header: bright with a green dot where Later knows you, grey with an empty dot where it does not yet.
 * The whole group opens Connected channels.
 */
export default function Channels({ className }: { className?: string }) {
    const { channels } = usePage().props;

    if (channels.length === 0) {
        return null;
    }

    const summary = channels
        .map(
            (channel) =>
                `${channel.label} ${channel.connected ? 'connected' : 'not connected'}`,
        )
        .join(', ');

    return (
        <Link
            href={connectedAccounts()}
            aria-label={`Channels: ${summary}`}
            title={summary}
            className={cn(
                'flex min-h-11 items-center gap-2 rounded-full px-2 transition-colors duration-(--motion-fast) ease-out hover:bg-card sm:gap-2.5 sm:px-3',
                className,
            )}
        >
            {channels.map((channel) => {
                const Icon = channelIcons[channel.platform];

                return (
                    <span
                        key={channel.platform}
                        className="flex items-start gap-0.5"
                    >
                        <Icon
                            aria-hidden
                            className={cn(
                                'size-4',
                                channel.connected
                                    ? 'text-foreground'
                                    : 'text-muted-foreground opacity-50',
                            )}
                        />
                        <span
                            aria-hidden
                            className={cn(
                                'size-1.5 rounded-full',
                                channel.connected
                                    ? 'bg-listening'
                                    : 'border border-muted-foreground opacity-50',
                            )}
                        />
                    </span>
                );
            })}
        </Link>
    );
}
