import { Form, usePage } from '@inertiajs/react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { SettingsRow } from '@/components/settings-section';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function DeleteUser() {
    const { auth } = usePage().props;
    const confirmationInput = useRef<HTMLInputElement>(null);
    const confirmation = auth.user.name?.trim() || 'delete';

    return (
        <SettingsRow
            label="Delete account"
            description="Your account, your to-dos, their files and your connected channels go with it. This cannot be undone."
        >
            <div className="flex sm:justify-end">
                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="destructive"
                            data-test="delete-user-button"
                        >
                            Delete account
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogTitle>
                            Are you sure you want to delete your account?
                        </DialogTitle>
                        <DialogDescription>
                            Your to-dos, their files and your connected accounts
                            are deleted for good. Type{' '}
                            <span className="font-medium text-foreground">
                                {confirmation}
                            </span>{' '}
                            to confirm.
                        </DialogDescription>

                        <Form
                            {...ProfileController.destroy.form()}
                            options={{
                                preserveScroll: true,
                            }}
                            onError={() => confirmationInput.current?.focus()}
                            resetOnSuccess
                            className="space-y-6"
                        >
                            {({ resetAndClearErrors, processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="confirmation"
                                            className="sr-only"
                                        >
                                            Confirmation
                                        </Label>

                                        <Input
                                            id="confirmation"
                                            name="confirmation"
                                            ref={confirmationInput}
                                            placeholder={confirmation}
                                            autoComplete="off"
                                        />

                                        <InputError
                                            message={errors.confirmation}
                                        />
                                    </div>

                                    <DialogFooter className="gap-2">
                                        <DialogClose asChild>
                                            <Button
                                                variant="outline"
                                                onClick={() =>
                                                    resetAndClearErrors()
                                                }
                                            >
                                                Cancel
                                            </Button>
                                        </DialogClose>

                                        <Button
                                            variant="destructive"
                                            disabled={processing}
                                            asChild
                                        >
                                            <button
                                                type="submit"
                                                data-test="confirm-delete-user-button"
                                            >
                                                Delete account
                                            </button>
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    </DialogContent>
                </Dialog>
            </div>
        </SettingsRow>
    );
}
