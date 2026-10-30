import { Link, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import SectionLabel from '@/components/later/section-label';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { index as connectedAccounts } from '@/routes/connected-accounts';
import { edit } from '@/routes/profile';
import type { NavItem } from '@/types';

const settingsNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
        icon: null,
    },
    {
        title: 'Channels',
        href: connectedAccounts(),
        icon: null,
    },
];

/**
 * Every settings page: who is signed in, the tabs between the pages, then the page.
 */
export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { user } = usePage().props.auth;

    return (
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-10 px-4 pt-8 pb-20 sm:px-10 sm:pt-12">
            <div className="flex flex-col gap-6 motion-safe:animate-fade-up">
                <div className="flex flex-col gap-3">
                    <SectionLabel>Your settings</SectionLabel>
                    <h1 className="font-serif text-[40px] leading-[1.1] text-balance sm:text-5xl">
                        How Later looks after you
                    </h1>
                </div>

                {user && (
                    <div className="flex items-center gap-3">
                        <img
                            src={user.avatar}
                            alt=""
                            className="size-10 rounded-full bg-card object-cover ring-1 ring-border"
                        />
                        <div className="flex min-w-0 flex-col">
                            <span className="truncate text-[15px] font-medium">
                                {user.name ?? 'You'}
                            </span>
                            <span className="truncate text-[13px] text-muted-foreground">
                                Signed in with GitHub
                            </span>
                        </div>
                    </div>
                )}
            </div>

            <nav
                className="flex w-full rounded-full border border-border bg-card/50 p-1 sm:w-fit"
                aria-label="Settings"
            >
                {settingsNavItems.map((item, index) => (
                    <Link
                        key={`${toUrl(item.href)}-${index}`}
                        href={item.href}
                        prefetch
                        aria-current={
                            isCurrentOrParentUrl(item.href) ? 'page' : undefined
                        }
                        className={cn(
                            'flex min-h-10 flex-1 items-center justify-center rounded-full px-4 text-sm whitespace-nowrap text-muted-foreground transition-colors duration-(--motion-fast) ease-out hover:text-foreground sm:flex-none sm:px-5',
                            isCurrentOrParentUrl(item.href) &&
                                'bg-accent font-medium text-foreground shadow-sm',
                        )}
                    >
                        {item.title}
                    </Link>
                ))}
            </nav>

            <div className="flex flex-col gap-10">{children}</div>
        </div>
    );
}
