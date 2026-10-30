import { Form } from '@inertiajs/react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { local, redirect } from '@/routes/github';

/**
 * Start signing in with GitHub from code: go to GitHub, or on a local machine, open the dialog that asks for a login.
 */
export function startGitHubSignIn(
    localLogin: boolean,
    openLocalDialog: () => void,
): void {
    if (localLogin) {
        openLocalDialog();

        return;
    }

    window.location.assign(redirect.url());
}

/**
 * Sign in with GitHub. On a local machine, ask for any GitHub login instead of going through OAuth. Without
 * children there is no button, and `open` decides when the local dialog shows.
 */
export default function GitHubSignIn({
    localLogin,
    className,
    children,
    open,
    onOpenChange,
}: {
    localLogin: boolean;
    className?: string;
    children?: ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}) {
    if (!localLogin) {
        return children ? (
            <a href={redirect.url()} className={className}>
                {children}
            </a>
        ) : null;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            {children && (
                <DialogTrigger asChild>
                    <button type="button" className={className}>
                        {children}
                    </button>
                </DialogTrigger>
            )}
            <DialogContent>
                <DialogTitle>Sign in locally</DialogTitle>
                <DialogDescription>
                    This app runs locally, so there is no OAuth. Type a GitHub
                    login to sign in as that account.
                </DialogDescription>

                <Form {...local.form()} className="space-y-6">
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="github-login">
                                    GitHub login
                                </Label>
                                <Input
                                    id="github-login"
                                    name="login"
                                    placeholder="taylorotwell"
                                    autoComplete="off"
                                    autoFocus
                                    required
                                />
                                <InputError message={errors.login} />
                            </div>

                            <DialogFooter>
                                <Button type="submit" disabled={processing}>
                                    {processing && <Spinner />}
                                    Sign in
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
