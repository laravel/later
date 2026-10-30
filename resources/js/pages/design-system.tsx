import { Head, Link } from '@inertiajs/react';
import { Code, Plus } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import MotionDemo from '@/components/design-system/motion-demo';
import ActionCard from '@/components/later/action-card';
import { TodoRow } from '@/components/later/your-day';
import BrandMenu, { brandAssets } from '@/components/later/brand-menu';
import { Tldr, WhatChanged } from '@/components/later/catch-up-drawer';
import Chip from '@/components/later/chip';
import Composer from '@/components/later/composer';
import LaterMessage, {
    LaterText,
    Typing,
} from '@/components/later/later-message';
import Wordmark, { Mark } from '@/components/later/mark';
import SectionLabel from '@/components/later/section-label';
import TodayStrip from '@/components/later/today-strip';
import { TodoChip, ToolChip } from '@/components/later/tool-chip';
import UserMessage from '@/components/later/user-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { home } from '@/routes';
import type { Todo } from '@/types';

const today = '2026-10-25';

const now = '13:12';

const motionTokens: { token: string; value: string; use: string }[] = [
    {
        token: '--ease-out',
        value: 'cubic-bezier(0.22, 1, 0.36, 1)',
        use: 'The one curve, for everything',
    },
    { token: '--motion-fast', value: '150ms', use: 'Presses, menus, hover' },
    {
        token: '--motion-ui',
        value: '240ms',
        use: 'Dialogs, drawers, new messages fading up',
    },
    {
        token: '--motion-travel',
        value: '320ms',
        use: 'A row gliding to its new place',
    },
    {
        token: '--motion-glow',
        value: '1400ms',
        use: 'A nudge glowing once in amber, then settling',
    },
];

const brandTiles: {
    name: string;
    preview: string;
    alt: string;
    surface: string;
    downloads: { label: string; href: string }[];
}[] = [
    {
        name: 'Logo',
        preview: brandAssets.wordmarkSvg,
        alt: 'The Later logo: the italic l with an amber full stop, and the word later, in cream',
        surface: 'bg-background',
        downloads: [
            { label: 'SVG', href: brandAssets.wordmarkSvg },
            { label: 'PNG', href: brandAssets.wordmarkPng },
        ],
    },
    {
        name: 'Logo on light',
        preview: brandAssets.wordmarkInkSvg,
        alt: 'The Later logo in dark ink, for light backgrounds',
        surface: 'bg-foreground',
        downloads: [
            { label: 'SVG', href: brandAssets.wordmarkInkSvg },
            { label: 'PNG', href: brandAssets.wordmarkInkPng },
        ],
    },
    {
        name: 'Mark',
        preview: brandAssets.markSvg,
        alt: 'The Later mark: an italic l and an amber full stop on the evening ground',
        surface: 'bg-card',
        downloads: [
            { label: 'SVG', href: brandAssets.markSvg },
            { label: 'PNG', href: brandAssets.markPng },
        ],
    },
];

const colors: {
    name: string;
    token: string;
    hex: string;
    use: string;
    contrast?: string;
}[] = [
    { name: 'Ground', token: 'background', hex: '#15120E', use: 'The room' },
    {
        name: 'Raised',
        token: 'card',
        hex: '#221D17',
        use: 'User messages, cards, the composer, drawers',
    },
    { name: 'Hairline', token: 'border', hex: '#2B251E', use: 'Dividers' },
    {
        name: 'Border',
        token: 'input',
        hex: '#3A3229',
        use: 'Outlined buttons, chips, fields',
    },
    {
        name: 'Text',
        token: 'foreground',
        hex: '#EFE8DC',
        use: 'What matters',
        contrast: '15.3:1',
    },
    {
        name: 'Secondary',
        token: 'soft',
        hex: '#CFC6B6',
        use: 'Follow-up lines, body copy',
        contrast: '11.0:1',
    },
    {
        name: 'Muted',
        token: 'muted-foreground',
        hex: '#A89F90',
        use: 'Labels, times, done',
        contrast: '7.1:1',
    },
    {
        name: 'Lamp',
        token: 'primary',
        hex: '#F5B451',
        use: 'Primary action, now, the full stop',
        contrast: '10.3:1',
    },
    {
        name: 'Lamp, hover',
        token: 'primary-hover',
        hex: '#FFD28A',
        use: 'Hover on the primary action',
        contrast: '13.2:1',
    },
    {
        name: 'Late',
        token: 'late',
        hex: '#E9826A',
        use: 'Late, errors, deleting',
        contrast: '7.0:1',
    },
    {
        name: 'Listening',
        token: 'listening',
        hex: '#7FC98A',
        use: 'Connected, waiting for replies',
        contrast: '9.5:1',
    },
];

const typeScale: { name: string; spec: string; sample: ReactNode }[] = [
    {
        name: 'Later, first line',
        spec: 'Newsreader 400 · 30px / 1.45 (26px on phones)',
        sample: (
            <p className="font-serif text-[26px] leading-[1.45] sm:text-[30px]">
                You cleared the whole day.
            </p>
        ),
    },
    {
        name: 'Later, follow-up',
        spec: 'Newsreader 400 · 22px / 1.5 · secondary',
        sample: (
            <p className="font-serif text-[22px] leading-[1.5] text-soft">
                Tomorrow begins gently.
            </p>
        ),
    },
    {
        name: 'Headline',
        spec: 'Newsreader 400 · 56–88px / 1.02 · italic for the turn',
        sample: (
            <p className="font-serif text-5xl leading-[1.02] tracking-[-0.02em]">
                Everything else, <i>later</i>
                <span className="text-primary">.</span>
            </p>
        ),
    },
    {
        name: 'Interface',
        spec: 'Inter 400/500/600 · 16px, 15px, 14px, 13px',
        sample: (
            <p className="text-base">
                Mark it done · Catch me up · Listening on 4 channels
            </p>
        ),
    },
    {
        name: 'Label',
        spec: 'Inter 600 · 12px · uppercase · 0.08em',
        sample: <SectionLabel>Today · 2 of 4 done</SectionLabel>,
    },
    {
        name: 'Code',
        spec: 'JetBrains Mono 400 · 12.5px · code only',
        sample: (
            <code className="font-mono text-[12.5px] text-soft">
                Converse::chat('later')
            </code>
        ),
    },
];

/**
 * A to-do for the samples on this page.
 */
function sample(
    id: number,
    title: string,
    dueAt: string | null,
    extra: Partial<Todo> = {},
): Todo {
    return {
        id,
        title,
        notes: null,
        column: 'today',
        due_at: dueAt,
        unless_replied: false,
        source: 'web',
        source_url: null,
        summary: null,
        has_attachment: false,
        can_wait_for_replies: false,
        attachment_url: null,
        attachment_is_image: false,
        saved_at: '2026-10-22 18:00',
        completed_at: null,
        completed_reason: null,
        ...extra,
    };
}

const samples: Todo[] = [
    sample(1, 'Review #5123', '2026-10-25 09:30', {
        column: 'shipped',
        source: 'github',
        completed_at: '2026-10-25 09:41',
        completed_reason: 'Marked done in your day',
    }),
    sample(2, 'Copy for Ana', '2026-10-25 11:00', {
        column: 'shipped',
        source: 'slack',
        completed_at: '2026-10-25 11:05',
        completed_reason: 'Done with a reaction on Slack',
    }),
    sample(3, 'Forward the invoice', '2026-10-25 14:00', {
        source: 'telegram',
        has_attachment: true,
    }),
    sample(4, 'Check the deploy logs', '2026-10-25 16:30', {
        source: 'slack',
        unless_replied: true,
        can_wait_for_replies: true,
    }),
    sample(5, 'Renew laravel-later.dev', '2026-10-23 17:00'),
];

function Section({
    id,
    title,
    note,
    children,
}: {
    id?: string;
    title: string;
    note: string;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            aria-labelledby={`${id ?? title.toLowerCase()}-heading`}
            className="flex scroll-mt-8 flex-col gap-7 border-t border-border pt-12"
        >
            <div className="flex flex-col gap-2.5">
                <SectionLabel>{note}</SectionLabel>
                <h2
                    id={`${id ?? title.toLowerCase()}-heading`}
                    className="font-serif text-4xl leading-tight"
                >
                    {title}
                </h2>
            </div>
            {children}
        </section>
    );
}

function Spec({ children }: { children: ReactNode }) {
    return <p className="text-[13px] text-muted-foreground">{children}</p>;
}

export default function DesignSystem() {
    const [draft, setDraft] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [decision, setDecision] = useState<string | null>(null);

    return (
        <>
            <Head title="Design system and brand assets" />

            <div className="min-h-dvh text-foreground">
                <div className="mx-auto flex max-w-5xl flex-col gap-16 px-4 py-6 sm:px-8 sm:py-10">
                    <header className="flex flex-col gap-10">
                        <BrandMenu>
                            <Link
                                href={home()}
                                aria-label="Later home"
                                className="flex min-h-11 w-fit items-center rounded-full"
                            >
                                <Wordmark />
                            </Link>
                        </BrandMenu>
                        <div className="flex flex-col gap-5">
                            <SectionLabel>Design system</SectionLabel>
                            <h1 className="font-serif text-6xl leading-[1.02] tracking-[-0.02em] sm:text-7xl">
                                Evening Lamp
                            </h1>
                            <p className="max-w-2xl font-serif text-[22px] leading-[1.5] text-soft">
                                Later is a personal assistant you open every
                                day, like a letter from someone who looks after
                                your day. A dark room with one lamp on: Later
                                speaks first, in a serif voice, and you reply
                                briefly.
                            </p>
                            <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                                Dark only. Tokens live in{' '}
                                <code className="font-mono text-[13px] text-soft">
                                    resources/css/app.css
                                </code>
                                , components in{' '}
                                <code className="font-mono text-[13px] text-soft">
                                    resources/js/components/later
                                </code>
                                . Amber is the lamp: only for the primary
                                action, the “now” markers and the mark's full
                                stop.
                            </p>
                        </div>
                    </header>

                    <Section
                        id="brand"
                        title="Brand"
                        note="Right-click the logo, anywhere, for these"
                    >
                        <p className="max-w-2xl text-[15px] leading-relaxed text-soft">
                            The mark is an italic Newsreader{' '}
                            <i className="font-serif text-foreground">l</i> with
                            the full stop in amber. The logo sets it beside a
                            lowercase{' '}
                            <span className="font-semibold text-foreground">
                                later
                            </span>{' '}
                            in Inter semibold. Give both room: at least the
                            height of the full stop on every side. Don't recolor
                            the letters, stretch them, or set the name in
                            another face.
                        </p>
                        <div className="grid gap-4 sm:grid-cols-3">
                            {brandTiles.map((tile) => (
                                <figure
                                    key={tile.name}
                                    className="flex flex-col gap-3"
                                >
                                    <div
                                        className={`flex h-40 items-center justify-center rounded-card border border-border p-8 ${tile.surface}`}
                                    >
                                        <img
                                            src={tile.preview}
                                            alt={tile.alt}
                                            className="max-h-full max-w-full"
                                        />
                                    </div>
                                    <figcaption className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium">
                                            {tile.name}
                                        </span>
                                        <span className="flex gap-1">
                                            {tile.downloads.map((download) => (
                                                <a
                                                    key={download.href}
                                                    href={download.href}
                                                    download
                                                    className="flex min-h-11 items-center rounded-full px-3 text-[13px] text-soft transition-colors hover:bg-card hover:text-foreground"
                                                >
                                                    {download.label}
                                                </a>
                                            ))}
                                        </span>
                                    </figcaption>
                                </figure>
                            ))}
                        </div>
                        <Button asChild variant="outline" className="w-fit">
                            <a href={brandAssets.kit} download>
                                Download the brand kit
                            </a>
                        </Button>
                    </Section>

                    <Section
                        title="Color"
                        note="Tokens · bg-*, text-*, border-* · contrast on the ground"
                    >
                        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
                            {colors.map((color) => (
                                <div
                                    key={color.token}
                                    className="flex flex-col gap-2"
                                >
                                    <span
                                        className="h-16 rounded-2xl border border-border"
                                        style={{
                                            background: `var(--${color.token})`,
                                        }}
                                    />
                                    <span className="flex items-baseline justify-between gap-2 text-sm font-medium">
                                        {color.name}
                                        {color.contrast && (
                                            <span className="text-xs font-normal text-muted-foreground tabular-nums">
                                                {color.contrast}
                                            </span>
                                        )}
                                    </span>
                                    <span className="font-mono text-xs text-muted-foreground">
                                        {color.token} · {color.hex}
                                    </span>
                                    <span className="text-[13px] leading-snug text-soft">
                                        {color.use}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-col gap-2">
                            <SectionLabel>The lamp</SectionLabel>
                            <div className="h-28 rounded-card border border-border bg-background [background-image:var(--lamp)]" />
                            <Spec>
                                One glow at the top of every page:
                                radial-gradient(ellipse 60% 40% at 50% 0%,
                                rgba(245,180,81,0.10), transparent 70%). No
                                other gradients.
                            </Spec>
                        </div>
                    </Section>

                    <Section
                        title="Type"
                        note="Newsreader · Inter · JetBrains Mono"
                    >
                        <dl className="flex flex-col">
                            {typeScale.map((row) => (
                                <div
                                    key={row.name}
                                    className="grid gap-2 border-b border-border py-5 last:border-b-0 md:grid-cols-[14rem_1fr] md:gap-6"
                                >
                                    <dt className="flex flex-col gap-1">
                                        <span className="text-sm font-medium">
                                            {row.name}
                                        </span>
                                        <Spec>{row.spec}</Spec>
                                    </dt>
                                    <dd className="min-w-0">{row.sample}</dd>
                                </div>
                            ))}
                        </dl>
                    </Section>

                    <Section
                        title="Shape"
                        note="Pills, soft cards, nothing heavy"
                    >
                        <div className="grid gap-4 sm:grid-cols-4">
                            {[
                                ['rounded-full', 'Buttons, chips · 9999px'],
                                ['rounded-composer', 'Composer · 22px'],
                                ['rounded-card', 'Cards · 20px'],
                                ['rounded-drawer', 'Drawers · 28px'],
                            ].map(([radius, label]) => (
                                <div
                                    key={radius}
                                    className="flex flex-col gap-2"
                                >
                                    <span
                                        className={`h-16 bg-card ${radius}`}
                                    />
                                    <Spec>{label}</Spec>
                                </div>
                            ))}
                        </div>
                        <Spec>
                            No left-border cards, no heavy shadows, no emoji.
                            Every control is at least 44px tall to the touch,
                            and focus is a 2px amber ring.
                        </Spec>
                    </Section>

                    <Section title="Buttons" note="One amber action per moment">
                        <div className="flex flex-wrap items-center gap-3">
                            <Button>Primary</Button>
                            <Button variant="outline">Outline</Button>
                            <Button variant="secondary">Raised</Button>
                            <Button variant="ghost">Ghost</Button>
                            <Button variant="destructive">Delete</Button>
                            <Button size="icon" aria-label="Add a to-do">
                                <Plus />
                            </Button>
                            <Button disabled>Disabled</Button>
                        </div>
                        <div className="grid max-w-sm gap-2">
                            <Label htmlFor="example">Label</Label>
                            <Input id="example" placeholder="A field" />
                        </div>
                    </Section>

                    <Section title="Chips" note="Suggestions, tools, to-dos">
                        <div className="flex flex-wrap gap-2">
                            <Chip>Plan tomorrow</Chip>
                            <Chip>What did I miss?</Chip>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <ToolChip state="running">
                                Saving the to-do
                            </ToolChip>
                            <ToolChip
                                state="done"
                                action={<Code className="size-3.5" />}
                            >
                                Read your day
                            </ToolChip>
                            <ToolChip state="failed">
                                Could not reach Slack
                            </ToolChip>
                            <ToolChip state="declined">
                                Posted nothing · you said no
                            </ToolChip>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <TodoChip
                                title="Dentist"
                                when="Tue 10:00"
                                outcome="Saved"
                            />
                            <TodoChip
                                title="Call mum"
                                when="Fri 18:00"
                                outcome="Saved"
                            />
                            <TodoChip
                                title="Invoice"
                                when="Today 14:00"
                                outcome="Done"
                                isDone
                            />
                        </div>
                    </Section>

                    <Section
                        title="Messages"
                        note="Later speaks first, in serif, without bubbles"
                    >
                        <div className="flex max-w-[720px] flex-col gap-8">
                            <LaterMessage time="08:00">
                                <LaterText>
                                    Good morning. Four things today, nothing
                                    heavy.
                                </LaterText>
                                <LaterText tone="follow">
                                    The queue batching PR picked up two
                                    approvals overnight.
                                </LaterText>
                            </LaterMessage>
                            <UserMessage>
                                move the dentist to tuesday
                            </UserMessage>
                            <UserMessage
                                files={[
                                    {
                                        type: 'file',
                                        filename: 'dentist-invoice.pdf',
                                        mediaType: 'application/pdf',
                                        url: null,
                                    },
                                ]}
                            >
                                and remind me to pay this
                            </UserMessage>
                            <UserMessage isQueued>
                                wait, make it wednesday
                            </UserMessage>
                            <LaterMessage time="08:02">
                                <Typing />
                            </LaterMessage>
                            <LaterMessage time="13:12" isNow={!decision}>
                                {decision ? (
                                    <LaterText tone="follow">
                                        {decision}
                                    </LaterText>
                                ) : (
                                    <ActionCard
                                        label="Needs your OK"
                                        primary={{
                                            label: 'Send it',
                                            onClick: () =>
                                                setDecision(
                                                    'Sent. Your afternoon is free.',
                                                ),
                                        }}
                                        secondary={{
                                            label: 'Show me first',
                                            onClick: () =>
                                                setDecision(
                                                    'Here it is, unsent.',
                                                ),
                                        }}
                                    >
                                        The invoice is next. Shall I send it to
                                        the accountant now?
                                    </ActionCard>
                                )}
                            </LaterMessage>
                        </div>
                    </Section>

                    <Section
                        title="Composer"
                        note="Suggestions by the time of day, then the files you attached, then the field, with attach on the left, send or mic, and clear on the right"
                    >
                        <Composer
                            id="design-system-composer"
                            className="max-w-[720px]"
                            draft={draft}
                            onDraftChange={setDraft}
                            onSubmit={() => {
                                setDraft('');
                                setFiles([]);
                            }}
                            attachments={{
                                files,
                                rejected: [],
                                accept: 'image/*,application/pdf',
                                add: (added) =>
                                    setFiles((current) => [
                                        ...current,
                                        ...added,
                                    ]),
                                remove: (removed) =>
                                    setFiles((current) =>
                                        current.filter(
                                            (file) => file !== removed,
                                        ),
                                    ),
                            }}
                            placeholder="Anything before you sleep?"
                            suggestions={['Plan tomorrow', 'What did I miss?']}
                            onSuggestion={setDraft}
                            onClear={() => setDraft('')}
                        />
                    </Section>

                    <Section
                        title="Next up"
                        note="Always in view over the conversation: the to-do that matters now, and the day as dots"
                    >
                        <TodayStrip
                            className="max-w-[720px]"
                            todos={samples}
                            today={today}
                            clock={{ time: now, hour: 13 }}
                            snoozes={[{ value: '1h', label: 'In an hour' }]}
                            onOpen={() => {}}
                            onDone={() => {}}
                            onSnooze={() => {}}
                            onAsk={() => {}}
                            onShowYourDay={() => {}}
                        />
                    </Section>

                    <Section
                        title="Your day"
                        note="Beside the conversation from 1280px, in a sheet below. Tap a circle to finish a to-do."
                    >
                        <ul className="flex max-w-[25rem] flex-col divide-y divide-border overflow-hidden rounded-card border border-border bg-card/60">
                            {[2, 3, 4, 0, 1].map((index) => (
                                <TodoRow
                                    key={samples[index].id}
                                    todo={samples[index]}
                                    today={today}
                                    now={now}
                                    isNext={index === 2}
                                    onOpen={() => {}}
                                />
                            ))}
                        </ul>
                    </Section>

                    <Section
                        title="Drawer"
                        note="A saved thread, or a catch-up, opens on the right"
                    >
                        <div className="flex max-w-[32rem] flex-col gap-6 rounded-drawer bg-card p-6 sm:p-8">
                            <div className="flex flex-col gap-2">
                                <SectionLabel>Catch-up</SectionLabel>
                                <p className="font-serif text-[28px] leading-tight">
                                    #releases · Converse 1.2
                                </p>
                                <Spec>
                                    Saved Thursday · 42 messages since · 5
                                    people
                                </Spec>
                            </div>
                            <Tldr>
                                Converse 1.2 ships Wednesday. Ana owns the post,
                                Marco tags the release. Nothing is waiting on
                                you.
                            </Tldr>
                            <WhatChanged
                                today={today}
                                events={[
                                    {
                                        at: '2026-10-24 16:10',
                                        summary: 'Owners assigned',
                                    },
                                    {
                                        at: '2026-10-23 11:00',
                                        summary: 'The team picked Wednesday',
                                    },
                                ]}
                            />
                            <div className="flex flex-wrap gap-2">
                                <Button>Remind me Wednesday</Button>
                                <Button variant="outline">
                                    Stop following
                                </Button>
                            </div>
                        </div>
                    </Section>

                    <Section
                        title="Motion"
                        note="One curve, short durations, off with reduced motion"
                    >
                        <p className="max-w-2xl text-[15px] leading-relaxed text-soft">
                            Motion is for changes nobody clicked for: a poll, or
                            Later moving a to-do from the chat. New messages and
                            rows fade up, rows glide to their new place, a nudge
                            glows once in amber, and rewritten text glows and
                            settles. The first render never moves.
                        </p>
                        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_auto_1fr]">
                            {motionTokens.map((motion) => (
                                <div
                                    key={motion.token}
                                    className="contents text-sm"
                                >
                                    <dt className="font-mono text-[13px]">
                                        {motion.token}
                                    </dt>
                                    <dd className="font-mono text-[13px] text-muted-foreground">
                                        {motion.value}
                                    </dd>
                                    <dd className="text-soft max-sm:mb-2">
                                        {motion.use}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        <MotionDemo />
                    </Section>

                    <footer className="flex items-center gap-3 border-t border-border pt-8 text-sm text-muted-foreground">
                        <Mark className="text-2xl" />
                        Later · an open-source demo of Laravel's Agent Stack
                    </footer>
                </div>
            </div>
        </>
    );
}
