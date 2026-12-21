import { Form, Head } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    platform: string;
    handle: string;
    action: string;
};

export default function ConnectAccount({ platform, handle, action }: Props) {
    return (
        <>
            <Head title={`Connect ${platform}`} />

            <Form action={action} method="post" className="flex flex-col gap-4">
                {({ processing }) => (
                    <>
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span
                                aria-hidden
                                className="size-1.5 rounded-full bg-listening"
                            />
                            {platform} account:{' '}
                            <span className="font-medium text-foreground">
                                {handle}
                            </span>
                        </p>

                        <p className="text-sm text-muted-foreground">
                            Only continue if you asked Later for this link
                            yourself. Whoever owns this {platform} account will
                            be able to read and change your to-dos.
                        </p>

                        <Button
                            type="submit"
                            size="lg"
                            className="w-full"
                            disabled={processing}
                            data-test="connect-account-button"
                        >
                            {processing && <Spinner />}
                            Connect {platform}
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}

ConnectAccount.layout = {
    title: 'Connect your account',
    description:
        'After this, Later knows you in this chat, and can send your to-dos there.',
};
