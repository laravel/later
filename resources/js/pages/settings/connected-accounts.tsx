import { Form, Head, usePage } from '@inertiajs/react';
import { ArrowUpRight, Check, Copy, Github, Send, Slack } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ChannelGuide, channelTips } from '@/components/later/channels';
import { Tip } from '@/components/later/tips';
import { SettingsSection } from '@/components/settings-section';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { cn } from '@/lib/utils';
import { destroy as destroyAiApp } from '@/routes/ai-apps';
import { destroy } from '@/routes/connected-accounts';

type ConnectedAccount = {
    id: number;
    platform: string;
    name: string | null;
    platform_user_id: string;
    can_disconnect: boolean;
};

type GitHubInstallation = {
    id: number;
    account: string;
    all_repositories: boolean;
    repositories: string[];
    suspended: boolean;
    url: string | null;
};

/**
 * The icon of each channel, by its name.
 */
const channelIcons: Record<string, LucideIcon> = {
    GitHub: Github,
    Slack,
    Telegram: Send,
};

/**
 * The tip of each channel, by its name.
 */
const tipsByName: Record<string, string> = {
    GitHub: channelTips.github,
    Slack: channelTips.slack,
    Telegram: channelTips.telegram,
};

/**
 * The line under Slack when Later posts a morning letter there.
 */
function MorningLetter() {
    return (
        <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
            Each weekday at 9:00, Later posts a morning letter in your team's
            channel.
            <Tip id="morning_letter" />
        </span>
    );
}

/**
 * One channel: its icon, its name with a status pill and its tip, and who Later knows you as there.
 */
function ChannelRow({
    platform,
    isConnected,
    detail,
    note,
    action,
}: {
    platform: string;
    isConnected: boolean;
    detail: React.ReactNode;
    note?: React.ReactNode;
    action?: React.ReactNode;
}) {
    const Icon = channelIcons[platform] ?? Send;

    return (
        <li className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:px-6">
            <div className="flex min-w-0 flex-1 items-start gap-4">
                <span
                    aria-hidden
                    className={cn(
                        'flex size-11 shrink-0 items-center justify-center rounded-2xl border',
                        isConnected
                            ? 'border-listening/30 bg-listening/10 text-listening'
                            : 'border-border bg-background text-muted-foreground',
                    )}
                >
                    <Icon className="size-[18px]" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-serif text-[22px] leading-tight">
                            {platform}
                        </span>
                        <span
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium',
                                isConnected
                                    ? 'bg-listening/10 text-listening'
                                    : 'bg-accent text-muted-foreground',
                            )}
                        >
                            <span
                                className={cn(
                                    'size-1.5 rounded-full',
                                    isConnected
                                        ? 'bg-listening'
                                        : 'border border-muted-foreground',
                                )}
                            />
                            {isConnected ? 'Connected' : 'Not connected'}
                        </span>
                        {tipsByName[platform] && (
                            <Tip id={tipsByName[platform]} />
                        )}
                    </span>
                    <div className="text-sm leading-relaxed text-muted-foreground">
                        {detail}
                    </div>
                    {note}
                </div>
            </div>
            {action && (
                <div className="flex shrink-0 pl-15 sm:pl-0">{action}</div>
            )}
        </li>
    );
}

/**
 * The GitHub accounts where Later is installed, and the repositories it can answer in on each.
 */
function GitHubInstallations({
    installations,
}: {
    installations: GitHubInstallation[];
}) {
    return (
        <ul className="flex flex-col gap-3">
            {installations.map((installation) => (
                <li key={installation.id} className="flex flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="min-w-0 font-medium break-all text-foreground">
                            {installation.account}
                        </span>
                        {installation.suspended && (
                            <span className="text-late">Paused on GitHub</span>
                        )}
                        {installation.url && (
                            <a
                                href={installation.url}
                                target="_blank"
                                rel="noreferrer"
                                className="relative text-primary underline decoration-primary/40 underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-3 before:content-[''] hover:text-primary-hover"
                            >
                                Choose repositories
                            </a>
                        )}
                    </span>
                    {installation.all_repositories ? (
                        <span>Every repository</span>
                    ) : installation.repositories.length === 0 ? (
                        <span>No repositories yet</span>
                    ) : (
                        <ul className="flex flex-col">
                            {installation.repositories.map((repository) => (
                                <li key={repository} className="break-all">
                                    {repository}
                                </li>
                            ))}
                        </ul>
                    )}
                </li>
            ))}
        </ul>
    );
}

type AiApp = {
    id: string;
    name: string;
    connected_at: string;
};

/**
 * Later's MCP server: the URL to add to an AI app, then each AI app that signed in with it.
 */
function AiApps({ mcpUrl, apps }: { mcpUrl: string; apps: AiApp[] }) {
    const [copied, copy] = useClipboard();

    return (
        <SettingsSection
            title="AI apps"
            description="Use Later from Claude, ChatGPT, Cursor or any app that supports MCP. Add this URL as a connector. The app asks you to sign in to Later and allow it first."
        >
            <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
                <span className="flex items-center gap-2 text-[15px] font-medium">
                    Later's MCP server
                    <Tip id="mcp_server" />
                </span>
                <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-xl border border-input bg-background px-3 py-2.5 font-mono text-[13px] text-soft">
                        {mcpUrl}
                    </code>
                    <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => void copy(mcpUrl)}
                    >
                        {copied === mcpUrl ? (
                            <Check aria-hidden />
                        ) : (
                            <Copy aria-hidden />
                        )}
                        {copied === mcpUrl ? 'Copied' : 'Copy'}
                    </Button>
                </div>
            </div>

            {apps.length === 0 ? (
                <p className="px-5 py-5 font-serif text-[17px] text-muted-foreground italic sm:px-6">
                    No AI app is connected yet.
                </p>
            ) : (
                <ul className="divide-y divide-border">
                    {apps.map((app) => (
                        <li
                            key={app.id}
                            className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6"
                        >
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="flex items-center gap-2 font-medium break-words">
                                    <span
                                        aria-hidden
                                        className="size-1.5 shrink-0 rounded-full bg-listening"
                                    />
                                    {app.name}
                                </span>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    Connected {app.connected_at}
                                </span>
                            </span>
                            <Form
                                {...destroyAiApp.form(app.id)}
                                options={{ preserveScroll: true }}
                            >
                                {({ processing }) => (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={processing}
                                    >
                                        Disconnect
                                    </Button>
                                )}
                            </Form>
                        </li>
                    ))}
                </ul>
            )}
        </SettingsSection>
    );
}

export default function ConnectedAccounts({
    accounts,
    githubInstallations,
    hasMorningLetter,
    mcpUrl,
    aiApps,
}: {
    accounts: ConnectedAccount[];
    githubInstallations: GitHubInstallation[];
    hasMorningLetter: boolean;
    mcpUrl: string;
    aiApps: AiApp[];
}) {
    const { channels } = usePage().props;
    const github = channels.find((channel) => channel.platform === 'github');
    const noteFor = (platform: string) =>
        hasMorningLetter && platform === 'Slack' ? <MorningLetter /> : null;

    return (
        <>
            <Head title="Connected channels" />

            <SettingsSection
                title="Connected channels"
                description="Where Later knows you. Install Later on your GitHub repositories. Add it to Slack or Telegram, send it a message, and open the link it replies with."
            >
                <ul className="divide-y divide-border">
                    {github && (
                        <ChannelRow
                            platform={github.label}
                            isConnected={githubInstallations.length > 0}
                            detail={
                                githubInstallations.length > 0 ? (
                                    <GitHubInstallations
                                        installations={githubInstallations}
                                    />
                                ) : (
                                    <ChannelGuide channel={github} />
                                )
                            }
                            action={
                                githubInstallations.length > 0 &&
                                github.url && (
                                    <Button variant="outline" size="sm" asChild>
                                        <a
                                            href={github.url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            Install on more repositories
                                            <ArrowUpRight aria-hidden />
                                        </a>
                                    </Button>
                                )
                            }
                        />
                    )}

                    {accounts.map((account) => (
                        <ChannelRow
                            key={account.id}
                            platform={account.platform}
                            isConnected
                            detail={
                                <span className="break-all">
                                    {account.name ?? account.platform_user_id}
                                </span>
                            }
                            note={noteFor(account.platform)}
                            action={
                                account.can_disconnect && (
                                    <Form
                                        {...destroy.form(account.id)}
                                        options={{ preserveScroll: true }}
                                    >
                                        {({ processing }) => (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                disabled={processing}
                                            >
                                                Disconnect
                                            </Button>
                                        )}
                                    </Form>
                                )
                            }
                        />
                    ))}

                    {channels
                        .filter(
                            (channel) =>
                                channel.platform !== 'github' &&
                                !accounts.some(
                                    (account) =>
                                        account.platform === channel.label,
                                ),
                        )
                        .map((channel) => (
                            <ChannelRow
                                key={channel.platform}
                                platform={channel.label}
                                isConnected={false}
                                detail={<ChannelGuide channel={channel} />}
                                note={noteFor(channel.label)}
                            />
                        ))}
                </ul>
            </SettingsSection>

            <AiApps mcpUrl={mcpUrl} apps={aiApps} />
        </>
    );
}
