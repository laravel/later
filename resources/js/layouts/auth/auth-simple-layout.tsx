import { Link, usePage } from '@inertiajs/react';
import BrandMenu from '@/components/later/brand-menu';
import Wordmark from '@/components/later/mark';
import SectionLabel from '@/components/later/section-label';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

/**
 * A quiet card under the lamp: the mark, a serif title, and one thing to do.
 */
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { platform } = usePage<{ platform?: string }>().props;

    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-10 px-4 py-10 sm:px-6">
            <BrandMenu>
                <Link
                    href={home()}
                    aria-label="Later home"
                    className="flex min-h-11 items-center rounded-full"
                >
                    <Wordmark className="text-lg" />
                </Link>
            </BrandMenu>

            <div className="flex w-full max-w-sm flex-col gap-6 rounded-card bg-card p-7 sm:p-8">
                <div className="flex flex-col gap-3">
                    <SectionLabel>
                        {platform ? `Connect ${platform}` : 'Sign in'}
                    </SectionLabel>
                    <h1 className="font-serif text-[30px] leading-tight">
                        {title}
                    </h1>
                    <p className="text-[15px] leading-relaxed text-soft">
                        {description}
                    </p>
                </div>

                {children}
            </div>
        </div>
    );
}
