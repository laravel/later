import {
    ArrowUp,
    Eraser,
    FileText,
    Loader2,
    Mic,
    Paperclip,
    Square,
    X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Chip from '@/components/later/chip';
import type { VoiceInputStatus } from '@/hooks/use-voice-input';
import { cn } from '@/lib/utils';

export type ComposerVoice = {
    supported: boolean;
    status: VoiceInputStatus;
    elapsed: number;
    levels: number[];
    start: () => Promise<boolean>;
    stop: () => void;
    cancel: () => void;
};

export type ComposerAttachments = {
    files: readonly File[];
    rejected: readonly { file: File; reason: string }[];
    accept: string;
    add: (files: File[]) => void;
    remove: (file: File) => void;
};

const iconButtonClassName =
    'flex size-11 shrink-0 items-center justify-center rounded-2xl transition-colors duration-(--motion-fast) ease-out disabled:pointer-events-none disabled:opacity-40';

/**
 * Format a recording time the way Telegram does: 0:07,4.
 */
function formatElapsed(milliseconds: number): string {
    const minutes = Math.floor(milliseconds / 60_000);
    const seconds = Math.floor((milliseconds % 60_000) / 1000);
    const tenths = Math.floor((milliseconds % 1000) / 100);

    return `${minutes}:${String(seconds).padStart(2, '0')},${tenths}`;
}

function vibrate(): void {
    navigator.vibrate?.(10);
}

/**
 * Where the user replies: suggestion chips, then a raised field with an amber send button, then a quiet row
 * of tools under it.
 * With nothing typed, the send button becomes a mic: tap it to record, then send the voice note or cancel it
 * (Escape cancels too).
 * While Later is writing, the send button stops it instead.
 * With `onClear`, a quiet button to the right clears the conversation.
 * With `attachments`, a paperclip on the left attaches files, and files pasted or dropped on the field attach too.
 */
export default function Composer({
    id = 'note-to-later',
    draft,
    onDraftChange,
    onSubmit,
    placeholder = 'Write to Later…',
    suggestions = [],
    onSuggestion,
    streaming = false,
    onCancel,
    voice,
    voiceAction,
    attachments,
    attachmentsAction,
    onClear,
    tools,
    className,
}: {
    id?: string;
    draft: string;
    onDraftChange: (draft: string) => void;
    onSubmit: () => void;
    placeholder?: string;
    suggestions?: string[];
    onSuggestion?: (suggestion: string) => void;
    streaming?: boolean;
    onCancel?: () => void;
    voice?: ComposerVoice;
    voiceAction?: ReactNode;
    attachments?: ComposerAttachments;
    attachmentsAction?: ReactNode;
    onClear?: () => void;
    tools?: ReactNode;
    className?: string;
}) {
    const capturing = voice?.status === 'recording';
    const transcribing = voice?.status === 'transcribing';
    const picker = useRef<HTMLInputElement>(null);
    const files = attachments?.files ?? [];
    const isEmpty = draft.trim() === '' && files.length === 0;
    const showsMic =
        !!voice?.supported &&
        !streaming &&
        (isEmpty || capturing || transcribing);

    const discard = () => {
        voice?.cancel();
        vibrate();
    };

    const record = () => {
        vibrate();
        void voice?.start();
    };

    const onEscape = useEffectEvent(() => discard());

    useEffect(() => {
        if (!capturing) {
            return;
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onEscape();
            }
        };

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [capturing]);

    const level = voice?.levels.at(-1) ?? 0;

    return (
        <div className={cn('flex flex-col gap-2', className)}>
            {suggestions.length > 0 && (
                <div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-2rem),transparent)] px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:[mask-image:none] sm:px-0">
                    {suggestions.map((suggestion, index) => (
                        <Chip
                            key={suggestion}
                            onClick={() => onSuggestion?.(suggestion)}
                            className="shrink-0 motion-safe:animate-pop-in"
                            style={{ animationDelay: `${index * 50}ms` }}
                        >
                            {suggestion}
                        </Chip>
                    ))}
                </div>
            )}

            {files.length > 0 && (
                <ul
                    aria-label="Attached files"
                    className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-2rem),transparent)] px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:[mask-image:none] sm:px-0"
                >
                    {files.map((file, index) => (
                        <li
                            key={`${file.name}-${file.lastModified}-${index}`}
                            className="shrink-0 motion-safe:animate-pop-in"
                        >
                            <AttachedFile
                                file={file}
                                onRemove={() => attachments?.remove(file)}
                            />
                        </li>
                    ))}
                </ul>
            )}

            {attachments && attachments.rejected.length > 0 && (
                <ul role="alert" className="flex flex-col gap-1 px-3">
                    {attachments.rejected.map(({ file, reason }, index) => (
                        <li
                            key={`${file.name}-${index}`}
                            className="text-xs break-words text-late"
                        >
                            {file.name}: {reason}
                        </li>
                    ))}
                </ul>
            )}

            <form
                className={cn(
                    'relative flex items-end gap-1.5 rounded-composer bg-card p-2 pl-5 transition-shadow duration-(--motion-fast) ease-out focus-within:ring-1 focus-within:ring-primary/60',
                    (capturing || attachments) && 'pl-2',
                )}
                onSubmit={(event) => {
                    event.preventDefault();
                    onSubmit();
                }}
                onDragOver={(event) => {
                    if (
                        attachments &&
                        event.dataTransfer.types.includes('Files')
                    ) {
                        event.preventDefault();
                    }
                }}
                onDrop={(event) => {
                    if (attachments && event.dataTransfer.files.length > 0) {
                        event.preventDefault();
                        attachments.add(Array.from(event.dataTransfer.files));
                    }
                }}
            >
                {capturing ? (
                    <div
                        role="status"
                        className="flex min-h-11 min-w-0 flex-1 animate-fade-in items-center gap-3 select-none"
                    >
                        <button
                            type="button"
                            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3 text-sm font-medium text-soft transition-colors duration-(--motion-fast) ease-out hover:bg-accent hover:text-destructive"
                            onClick={discard}
                        >
                            <X className="size-4" />
                            Cancel
                        </button>
                        <span className="flex shrink-0 items-center gap-2 text-sm text-foreground tabular-nums">
                            <span
                                className="size-2.5 rounded-full bg-destructive motion-safe:animate-pulse"
                                aria-hidden
                            />
                            <span className="sr-only">Recording</span>
                            {formatElapsed(voice?.elapsed ?? 0)}
                        </span>
                        <Waveform levels={voice?.levels ?? []} />
                    </div>
                ) : (
                    <>
                        {attachments && (
                            <>
                                <input
                                    ref={picker}
                                    type="file"
                                    multiple
                                    accept={attachments.accept}
                                    tabIndex={-1}
                                    aria-hidden
                                    className="hidden"
                                    onChange={(event) => {
                                        const picked = Array.from(
                                            event.target.files ?? [],
                                        );

                                        event.target.value = '';
                                        attachments.add(picked);
                                    }}
                                />
                                <span className="flex shrink-0 items-center gap-1">
                                    <button
                                        type="button"
                                        className={cn(
                                            iconButtonClassName,
                                            'text-soft hover:bg-accent hover:text-foreground',
                                        )}
                                        aria-label="Attach a photo or file"
                                        title="Attach a photo or file"
                                        disabled={transcribing}
                                        onClick={() => picker.current?.click()}
                                    >
                                        <Paperclip className="size-[18px]" />
                                    </button>
                                    {attachmentsAction && (
                                        <span className="mr-1.5 flex">
                                            {attachmentsAction}
                                        </span>
                                    )}
                                </span>
                            </>
                        )}
                        <label htmlFor={id} className="sr-only">
                            Write to Later
                        </label>
                        <textarea
                            id={id}
                            rows={1}
                            value={draft}
                            onChange={(event) =>
                                onDraftChange(event.target.value)
                            }
                            onPaste={(event) => {
                                const pasted = Array.from(
                                    event.clipboardData.files,
                                );

                                if (attachments && pasted.length > 0) {
                                    event.preventDefault();
                                    attachments.add(pasted);
                                }
                            }}
                            onKeyDown={(event) => {
                                if (
                                    event.key === 'Enter' &&
                                    !event.shiftKey &&
                                    !event.nativeEvent.isComposing
                                ) {
                                    event.preventDefault();
                                    onSubmit();
                                }
                            }}
                            placeholder={
                                transcribing ? 'Writing it down…' : placeholder
                            }
                            className="[field-sizing:content] max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-normal outline-none placeholder:text-muted-foreground focus-visible:outline-none"
                        />
                    </>
                )}

                {streaming ? (
                    <button
                        type="button"
                        className={cn(
                            iconButtonClassName,
                            'bg-accent text-foreground hover:bg-input',
                        )}
                        aria-label="Stop"
                        onClick={onCancel}
                    >
                        <Square className="size-3.5 fill-current" />
                    </button>
                ) : showsMic && voice ? (
                    <span className="flex shrink-0 items-center gap-1">
                        {voiceAction && !capturing && !transcribing && (
                            <span className="flex">{voiceAction}</span>
                        )}
                        <button
                            type="button"
                            className={cn(
                                iconButtonClassName,
                                'relative select-none',
                                capturing
                                    ? 'rounded-full bg-primary text-primary-foreground'
                                    : 'text-soft hover:bg-accent hover:text-foreground',
                            )}
                            aria-label={
                                capturing
                                    ? 'Send the voice note'
                                    : 'Record a voice note'
                            }
                            title={capturing ? 'Send' : 'Record a voice note'}
                            disabled={transcribing}
                            onClick={() =>
                                capturing ? voice.stop() : record()
                            }
                        >
                            {capturing && (
                                <span
                                    aria-hidden
                                    className="absolute inset-0 -z-10 rounded-full bg-primary/30 transition-transform duration-75"
                                    style={{ transform: `scale(${1 + level})` }}
                                />
                            )}
                            {transcribing ? (
                                <Loader2 className="size-[18px] animate-spin" />
                            ) : capturing ? (
                                <ArrowUp
                                    className="size-[18px]"
                                    strokeWidth={2.4}
                                />
                            ) : (
                                <Mic className="size-[18px]" />
                            )}
                        </button>
                    </span>
                ) : (
                    <button
                        type="submit"
                        className={cn(
                            iconButtonClassName,
                            'animate-fade-in bg-primary text-primary-foreground hover:bg-primary-hover',
                        )}
                        aria-label="Send"
                        disabled={isEmpty}
                    >
                        <ArrowUp className="size-[18px]" strokeWidth={2.4} />
                    </button>
                )}

                {onClear && !capturing && (
                    <button
                        type="button"
                        className={cn(
                            iconButtonClassName,
                            'text-muted-foreground hover:bg-accent hover:text-foreground',
                        )}
                        aria-label="Clear the conversation"
                        title="Clear the conversation. Your to-dos stay."
                        disabled={streaming || transcribing}
                        onClick={onClear}
                    >
                        <Eraser className="size-[18px]" />
                    </button>
                )}
            </form>

            {tools && (
                <div className="flex min-h-9 min-w-0 items-center gap-3 px-[21px]">
                    {tools}
                </div>
            )}
        </div>
    );
}

/**
 * A file waiting to be sent: a small preview for images, an icon for the rest, and a button to remove it.
 */
function AttachedFile({
    file,
    onRemove,
}: {
    file: File;
    onRemove: () => void;
}) {
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!file.type.startsWith('image/')) {
            return;
        }

        const url = URL.createObjectURL(file);

        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [file]);

    return (
        <span className="flex h-11 max-w-56 items-center gap-2 rounded-full border border-input bg-card pr-1 pl-1.5 text-[13px] text-soft">
            {preview ? (
                <img
                    src={preview}
                    alt=""
                    className="size-8 shrink-0 rounded-full object-cover"
                />
            ) : (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-muted-foreground">
                    <FileText className="size-4" aria-hidden />
                </span>
            )}
            <span className="min-w-0 truncate">{file.name}</span>
            <button
                type="button"
                className="relative flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-(--motion-fast) ease-out before:absolute before:-inset-1 before:content-[''] hover:bg-accent hover:text-foreground"
                aria-label={`Remove ${file.name}`}
                onClick={onRemove}
            >
                <X className="size-3.5" />
            </button>
        </span>
    );
}

/**
 * The recent loudness as bars, newest on the right.
 */
function Waveform({ levels }: { levels: number[] }) {
    return (
        <span
            aria-hidden
            className="flex h-6 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden"
        >
            {levels.map((level, index) => (
                <span
                    key={index}
                    className="w-[3px] shrink-0 rounded-full bg-primary"
                    style={{ height: `${Math.max(12, level * 100)}%` }}
                />
            ))}
        </span>
    );
}
