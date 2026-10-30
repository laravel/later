import { Head, Link, usePage } from '@inertiajs/react';
import { Github, Globe, Send, Slack } from 'lucide-react';
import GitHubSignIn from '@/components/github-sign-in';
import HeroDay from '@/components/landing/hero-day';
import BrandMenu from '@/components/later/brand-menu';
import Wordmark from '@/components/later/mark';
import SectionLabel from '@/components/later/section-label';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { day, home } from '@/routes';

/**
 * The places Later works, by their logo.
 */
const channels = [
    { name: 'The web', icon: Globe },
    { name: 'Slack', icon: Slack },
    { name: 'Telegram', icon: Send },
    { name: 'GitHub', icon: Github },
];

const riseClassName =
    'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:fill-mode-both';

/**
 * The main call to action: open your day when signed in, sign in with GitHub otherwise.
 */
function PrimaryAction({
    localLogin,
    className,
}: {
    localLogin: boolean;
    className: string;
}) {
    const { auth } = usePage().props;

    if (auth.user) {
        return (
            <Link href={day()} className={className}>
                Open your day
            </Link>
        );
    }

    return (
        <GitHubSignIn localLogin={localLogin} className={className}>
            <Github />
            Sign in with GitHub
        </GitHubSignIn>
    );
}

export default function Welcome({ localLogin }: { localLogin: boolean }) {
    return (
        <>
            <Head title="Later — Personal assistant for Slack, GitHub and Telegram" />

            <div className="min-h-dvh overflow-x-clip text-foreground antialiased">
                <div className="mx-auto flex max-w-6xl flex-col px-4 py-4 sm:px-8">
                    <header className="flex items-center justify-between gap-4">
                        <BrandMenu>
                            <Link
                                href={home()}
                                aria-label="Later home"
                                className="flex min-h-11 items-center rounded-full"
                            >
                                <Wordmark />
                            </Link>
                        </BrandMenu>

                        <nav className="flex items-center gap-1">
                            <PrimaryAction
                                localLogin={localLogin}
                                className={cn(
                                    buttonVariants({ variant: 'outline' }),
                                    'ml-1',
                                )}
                            />
                        </nav>
                    </header>

                    <main className="flex flex-col gap-28 pt-16 pb-20 sm:gap-36 sm:pt-24">
                        <section className="flex flex-col items-center gap-14 text-center sm:gap-16">
                            <div className="flex max-w-3xl flex-col items-center gap-7">
                                <SectionLabel className={riseClassName}>
                                    A personal assistant for your day
                                </SectionLabel>
                                <h1
                                    className={`font-serif text-[3.25rem] leading-[1.02] tracking-[-0.02em] sm:text-7xl xl:text-[5.5rem] ${riseClassName} motion-safe:delay-100`}
                                >
                                    Your day, now.
                                    <br />
                                    Everything else, <i>later</i>
                                    <span className="text-primary">.</span>
                                </h1>

                                <p
                                    className={`max-w-xl text-lg leading-relaxed text-soft sm:text-xl ${riseClassName} motion-safe:delay-200`}
                                >
                                    Mention{' '}
                                    <code className="rounded-md bg-card px-1.5 py-0.5 font-mono text-base text-foreground">
                                        @later
                                    </code>{' '}
                                    in GitHub or Slack, or message it on
                                    Telegram. It keeps the rest of your day and
                                    brings each thing back when it's due, with a
                                    short summary of what you missed. If someone
                                    already answered, it stays quiet.
                                </p>

                                <div
                                    className={`flex flex-wrap items-center justify-center gap-3 ${riseClassName} motion-safe:delay-300`}
                                >
                                    <PrimaryAction
                                        localLogin={localLogin}
                                        className={buttonVariants({
                                            size: 'lg',
                                        })}
                                    />
                                </div>
                            </div>

                            <HeroDay
                                localLogin={localLogin}
                                className={`${riseClassName} motion-safe:delay-300`}
                            />
                        </section>

                        <section
                            aria-labelledby="channels-heading"
                            className="flex flex-col items-center gap-10 text-center"
                        >
                            <div className="flex flex-col items-center gap-4">
                                <SectionLabel>Where it works</SectionLabel>
                                <h2
                                    id="channels-heading"
                                    className="font-serif text-4xl leading-tight text-balance sm:text-6xl"
                                >
                                    Use it where you already are.
                                </h2>
                            </div>
                            <ul className="grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
                                {channels.map(({ name, icon: Icon }) => (
                                    <li
                                        key={name}
                                        className="flex flex-col items-center gap-3 rounded-card bg-card px-4 py-7"
                                    >
                                        <Icon
                                            aria-hidden
                                            className="size-7 text-soft"
                                        />
                                        <span className="text-[15px] font-medium">
                                            {name}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </main>

                    <footer className="flex flex-col items-center justify-between gap-3 border-t border-border py-6 text-sm text-muted-foreground sm:flex-row">
                        <span className="text-center">
                            Open source. Built with{' '}
                            <a
                                href="https://laravel.com/ai"
                                className="text-soft underline decoration-input underline-offset-4 transition-colors hover:text-foreground hover:decoration-soft"
                            >
                                Laravel's Agent Stack
                            </a>
                            .
                        </span>
                        <span className="flex items-center gap-1">
                            <a
                                href="https://github.com/laravel/later"
                                className="flex min-h-11 items-center rounded-full px-3 transition-colors hover:text-foreground"
                            >
                                Read the code
                            </a>
                        </span>
                    </footer>
                </div>
            </div>
        </>
    );
}
