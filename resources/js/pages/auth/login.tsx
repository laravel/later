import { Head, usePage } from '@inertiajs/react';
import { Github } from 'lucide-react';
import GitHubSignIn from '@/components/github-sign-in';
import InputError from '@/components/input-error';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function Login({ localLogin }: { localLogin: boolean }) {
    const { errors } = usePage<{ errors: { github?: string } }>().props;

    return (
        <>
            <Head title="Log in" />

            <div className="flex flex-col gap-4">
                <GitHubSignIn
                    localLogin={localLogin}
                    className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
                >
                    <Github />
                    Continue with GitHub
                </GitHubSignIn>

                <InputError message={errors.github} />
            </div>
        </>
    );
}

Login.layout = {
    title: 'Log in to Later',
    description: 'Use your GitHub account. There is no password to remember.',
};
