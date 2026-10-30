import { Form, Head, router } from '@inertiajs/react';
import { Check, ChevronDown, Send, Slack } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import DeliveryController from '@/actions/App/Http/Controllers/Settings/DeliveryController';
import DigestController from '@/actions/App/Http/Controllers/Settings/DigestController';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import StartOver from '@/components/start-over';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { SettingsRow, SettingsSection } from '@/components/settings-section';
import { Tip } from '@/components/later/tips';
import TipsSetting from '@/components/tips-setting';
import { cn } from '@/lib/utils';

type Props = {
    profile: {
        name: string | null;
        timezone: string;
        deliver_to: string[];
        digest_at: string | null;
        tips_hidden: boolean;
    };
    deliveryOptions: {
        value: string;
        label: string;
        connected: boolean;
    }[];
    canStartOver: boolean;
};

/**
 * The icon of each channel Later can deliver to.
 */
const channelIcons: Record<string, LucideIcon> = {
    slack: Slack,
    telegram: Send,
};

const selectClassName =
    'flex h-11 w-full cursor-pointer appearance-none rounded-xl border border-input bg-background py-2 pr-10 pl-4 text-base transition-[color,border-color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-sm';

function browserTimezone(): string | null {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
        return null;
    }
}

function timezones(current: string): string[] {
    const zones = Intl.supportedValuesOf('timeZone');

    return zones.includes(current) ? zones : [current, ...zones];
}

export default function Profile({
    profile,
    deliveryOptions,
    canStartOver,
}: Props) {
    const [sendingDigest, setSendingDigest] = useState(false);
    const detected = browserTimezone();
    const timezone =
        profile.timezone === 'UTC' && detected ? detected : profile.timezone;

    return (
        <>
            <Head title="Profile settings" />

            <Form
                {...ProfileController.update.form()}
                options={{
                    preserveScroll: true,
                }}
            >
                {({ processing, errors, recentlySuccessful, isDirty }) => (
                    <SettingsSection
                        title="You"
                        description="How Later greets you, and the clock it keeps."
                        footer={
                            <>
                                {recentlySuccessful && (
                                    <span className="flex items-center gap-1.5 text-sm text-listening motion-safe:animate-fade-in">
                                        <Check className="size-4" />
                                        Saved
                                    </span>
                                )}
                                <Button
                                    variant={
                                        isDirty || timezone !== profile.timezone
                                            ? 'default'
                                            : 'outline'
                                    }
                                    disabled={processing}
                                    data-test="update-profile-button"
                                >
                                    {processing && <Spinner />}
                                    Save changes
                                </Button>
                            </>
                        }
                    >
                        <SettingsRow label="Name" htmlFor="name">
                            <Input
                                id="name"
                                defaultValue={profile.name ?? ''}
                                name="name"
                                required
                                autoComplete="name"
                                placeholder="Full name"
                            />
                            <InputError
                                className="mt-2"
                                message={errors.name}
                            />
                        </SettingsRow>

                        <SettingsRow
                            label="Timezone"
                            htmlFor="timezone"
                            description={
                                timezone !== profile.timezone
                                    ? 'Detected from your browser. Save to use it.'
                                    : 'To-dos and "today" follow this clock.'
                            }
                        >
                            <div className="relative">
                                <select
                                    id="timezone"
                                    name="timezone"
                                    defaultValue={timezone}
                                    className={selectClassName}
                                >
                                    {timezones(timezone).map((zone) => (
                                        <option key={zone} value={zone}>
                                            {zone}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground" />
                            </div>
                            <InputError
                                className="mt-2"
                                message={errors.timezone}
                            />
                        </SettingsRow>
                    </SettingsSection>
                )}
            </Form>

            <Form
                {...DeliveryController.update.form()}
                options={{
                    preserveScroll: true,
                }}
            >
                {({ processing, errors, recentlySuccessful, isDirty }) => (
                    <SettingsSection
                        title="Delivery"
                        description="Where to-dos reach you when they are due."
                        footer={
                            <>
                                {recentlySuccessful && (
                                    <span className="flex items-center gap-1.5 text-sm text-listening motion-safe:animate-fade-in">
                                        <Check className="size-4" />
                                        Saved
                                    </span>
                                )}
                                <Button
                                    variant={isDirty ? 'default' : 'outline'}
                                    disabled={processing}
                                    data-test="update-delivery-button"
                                >
                                    {processing && <Spinner />}
                                    Save changes
                                </Button>
                            </>
                        }
                    >
                        <SettingsRow
                            label="Deliver to"
                            labelId="deliver-to"
                            description="Pick one, both, or none to keep to-dos only here. To connect Slack or Telegram, send the bot a direct message there."
                            isStacked
                        >
                            <div className="grid gap-2 sm:grid-cols-2">
                                {deliveryOptions.map((option) => {
                                    const Icon =
                                        channelIcons[option.value] ?? Send;

                                    return (
                                        <label
                                            key={option.value}
                                            className={cn(
                                                'relative flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border border-input bg-background/60 px-4 py-3 transition-colors duration-(--motion-fast) ease-out hover:border-soft/40 has-[[data-state=checked]]:border-primary/60 has-[[data-state=checked]]:bg-primary/[0.06]',
                                                !option.connected &&
                                                    'cursor-not-allowed opacity-50 hover:border-input',
                                            )}
                                        >
                                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-soft">
                                                <Icon className="size-4" />
                                            </span>
                                            <span className="flex min-w-0 flex-1 flex-col">
                                                <span className="text-sm font-medium">
                                                    {option.label}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {option.connected
                                                        ? 'Direct message'
                                                        : 'Not connected'}
                                                </span>
                                            </span>
                                            <Checkbox
                                                name="deliver_to[]"
                                                value={option.value}
                                                defaultChecked={profile.deliver_to.includes(
                                                    option.value,
                                                )}
                                                disabled={!option.connected}
                                            />
                                        </label>
                                    );
                                })}
                            </div>
                            <InputError
                                className="mt-2"
                                message={
                                    errors.deliver_to ??
                                    Object.entries(errors).find(([key]) =>
                                        key.startsWith('deliver_to.'),
                                    )?.[1]
                                }
                            />
                        </SettingsRow>

                        <SettingsRow
                            label="Daily digest"
                            htmlFor="digest_at"
                            tip={<Tip id="digest" />}
                            description="Optional. Each day at this time, Later sends what is due. Leave it empty to turn it off."
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <Input
                                    id="digest_at"
                                    type="time"
                                    name="digest_at"
                                    className="w-auto min-w-[8.5rem] flex-1"
                                    defaultValue={profile.digest_at ?? ''}
                                />

                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="shrink-0"
                                    disabled={
                                        sendingDigest ||
                                        profile.deliver_to.length === 0
                                    }
                                    title={
                                        profile.deliver_to.length === 0
                                            ? 'Pick where Later delivers first'
                                            : 'Send today’s digest to your direct messages now'
                                    }
                                    onClick={() =>
                                        router.post(
                                            DigestController.store.url(),
                                            {},
                                            {
                                                preserveScroll: true,
                                                onStart: () =>
                                                    setSendingDigest(true),
                                                onFinish: () =>
                                                    setSendingDigest(false),
                                            },
                                        )
                                    }
                                >
                                    {sendingDigest ? <Spinner /> : <Send />}
                                    Send now
                                </Button>
                            </div>
                            <InputError
                                className="mt-2"
                                message={errors.digest_at}
                            />
                        </SettingsRow>
                    </SettingsSection>
                )}
            </Form>

            <SettingsSection
                title="Your day"
                description="How your day explains itself."
            >
                <TipsSetting isHidden={profile.tips_hidden} />
            </SettingsSection>

            <SettingsSection
                title="Your data"
                description="This deletes things for good."
                tone="danger"
            >
                {canStartOver && <StartOver />}
                <DeleteUser />
            </SettingsSection>
        </>
    );
}
