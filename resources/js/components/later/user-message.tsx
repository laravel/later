import type { ChatFilePart } from '@laravel/converse-react';
import { FileText } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * What the user said: a small pill on the right, in the raised surface. The files they sent sit above it, and
 * `note` sits under it.
 */
export default function UserMessage({
    note,
    files = [],
    isQueued = false,
    className,
    children,
    ...props
}: Omit<ComponentProps<'div'>, 'children'> & {
    note?: ReactNode;
    files?: ChatFilePart[];
    isQueued?: boolean;
    children?: ReactNode;
}) {
    return (
        <div
            className={cn('flex flex-col items-end gap-1.5', className)}
            {...props}
        >
            {files.length > 0 && (
                <div
                    className={cn(
                        'flex max-w-[min(26rem,85%)] flex-wrap justify-end gap-1.5 transition-opacity duration-(--motion-ui)',
                        isQueued && 'opacity-60',
                    )}
                >
                    {files.map((file, index) => (
                        <SentFile
                            key={`${file.filename}-${index}`}
                            file={file}
                        />
                    ))}
                </div>
            )}
            {children !== undefined && children !== '' && (
                <p
                    className={cn(
                        'max-w-[min(26rem,85%)] rounded-[20px] bg-card px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap transition-opacity duration-(--motion-ui)',
                        isQueued && 'opacity-60',
                    )}
                >
                    {children}
                </p>
            )}
            {note && (
                <span className="flex items-center gap-1.5 pr-1 text-xs text-muted-foreground">
                    {note}
                </span>
            )}
        </div>
    );
}

/**
 * A file the user sent: an image shows in place, anything else is a pill with its name. Both open the file.
 */
function SentFile({ file }: { file: ChatFilePart }) {
    const isImage = file.mediaType?.startsWith('image/') === true;

    if (isImage && file.url) {
        return <SentImage url={file.url} filename={file.filename} />;
    }

    const content = (
        <>
            <FileText
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
            />
            <span className="min-w-0 truncate">{file.filename}</span>
        </>
    );
    const pillClassName =
        'flex min-h-11 max-w-full items-center gap-2 rounded-full border border-input bg-card px-4 text-[13px] text-soft';

    return file.url ? (
        <a
            href={file.url}
            target="_blank"
            rel="noreferrer"
            className={cn(
                pillClassName,
                'transition-colors duration-(--motion-fast) ease-out hover:bg-accent hover:text-foreground',
            )}
        >
            {content}
        </a>
    ) : (
        <span className={pillClassName}>{content}</span>
    );
}

/**
 * A photo the user sent. Its box keeps the photo's height while it loads, so the conversation does not jump.
 */
function SentImage({ url, filename }: { url: string; filename: string }) {
    const [isLoaded, setIsLoaded] = useState(false);

    return (
        <a
            href={url}
            target="_blank"
            rel="noreferrer"
            aria-busy={!isLoaded}
            className="relative block h-48 max-w-full overflow-hidden rounded-2xl border border-border bg-card"
        >
            {!isLoaded && (
                <span
                    aria-hidden
                    className="block h-full w-48 max-w-full bg-accent motion-safe:animate-pulse"
                />
            )}
            <img
                ref={(image) => {
                    if (image?.complete && image.naturalWidth > 0) {
                        setIsLoaded(true);
                    }
                }}
                src={url}
                alt={filename}
                decoding="async"
                onLoad={() => setIsLoaded(true)}
                onError={() => setIsLoaded(true)}
                className={cn(
                    'h-full w-auto max-w-full object-cover',
                    isLoaded
                        ? 'motion-safe:animate-fade-in'
                        : 'absolute inset-0 opacity-0',
                )}
            />
        </a>
    );
}
