import { Head } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';

type Props = {
    platform: string;
    user: { name: string | null; avatar: string };
    redirectHost: string | null;
    authToken: string;
    csrfToken: string;
    approveUrl: string;
    denyUrl: string;
};

/**
 * What an AI app can do once the person allows it.
 */
const abilities = [
    'See your day and your to-dos',
    'Add to-dos',
    'Finish, rename, move and snooze to-dos',
];

/**
 * The OAuth consent screen an AI app, such as Claude or ChatGPT, sends the person to before it uses Later's MCP server.
 *
 * Both answers are plain form posts, not Inertia visits, because Passport answers with a redirect back to the app.
 */
export default function Authorize({
    platform,
    user,
    redirectHost,
    authToken,
    csrfToken,
    approveUrl,
    denyUrl,
}: Props) {
    const getInitials = useInitials();

    return (
        <>
            <Head title={`Connect ${platform}`} />

            <div className="flex flex-col gap-6">
                <p className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Avatar className="size-8 overflow-hidden rounded-full">
                        <AvatarImage src={user.avatar} alt="" />
                        <AvatarFallback className="rounded-full bg-secondary font-serif text-foreground">
                            {getInitials(user.name ?? '')}
                        </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                        Signed in as{' '}
                        <span className="font-medium break-words text-foreground">
                            {user.name ?? 'you'}
                        </span>
                    </span>
                </p>

                <div className="flex flex-col gap-3">
                    <p className="text-[15px] text-soft">
                        <span className="font-medium break-words text-foreground">
                            {platform}
                        </span>{' '}
                        will be able to:
                    </p>
                    <ul className="flex flex-col gap-2">
                        {abilities.map((ability) => (
                            <li
                                key={ability}
                                className="flex items-start gap-2.5 text-sm text-soft"
                            >
                                <Check
                                    aria-hidden
                                    className="mt-0.5 size-4 shrink-0 text-listening"
                                />
                                {ability}
                            </li>
                        ))}
                    </ul>
                </div>

                {redirectHost && (
                    <p className="text-xs break-words text-muted-foreground">
                        Then you go back to {redirectHost}. You can disconnect
                        it at any time in Settings.
                    </p>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                    <form method="post" action={denyUrl} className="flex-1">
                        <input type="hidden" name="_method" value="DELETE" />
                        <input type="hidden" name="_token" value={csrfToken} />
                        <input
                            type="hidden"
                            name="auth_token"
                            value={authToken}
                        />
                        <Button
                            type="submit"
                            variant="outline"
                            className="w-full"
                        >
                            Cancel
                        </Button>
                    </form>

                    <form method="post" action={approveUrl} className="flex-1">
                        <input type="hidden" name="_token" value={csrfToken} />
                        <input
                            type="hidden"
                            name="auth_token"
                            value={authToken}
                        />
                        <Button
                            type="submit"
                            className="w-full"
                            data-test="authorize-button"
                        >
                            Allow
                        </Button>
                    </form>
                </div>
            </div>
        </>
    );
}

Authorize.layout = {
    title: 'Let an AI app use Later',
    description:
        'It reaches your to-dos through Later’s MCP server, the same way the agent does.',
};
