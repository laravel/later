import { router } from '@inertiajs/react';
import { ImagePlus, Paperclip, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_ATTACHMENT_BYTES, prepareAttachment } from '@/lib/attachments';
import { laterToday } from '@/lib/todos';
import { store } from '@/routes/todos';
import type { ColumnValue, Todo } from '@/types';

type Column = Exclude<ColumnValue, 'shipped'>;

/**
 * The to-do shown in your day while the server saves it.
 */
function pendingTodo(
    title: string,
    column: Column,
    attachment: File | null,
    dueAt: string | null,
): Todo {
    return {
        id: -Date.now(),
        title,
        notes: null,
        column,
        due_at: dueAt,
        unless_replied: false,
        source: 'web',
        source_url: null,
        summary: null,
        has_attachment: attachment !== null,
        can_wait_for_replies: false,
        attachment_url: null,
        attachment_is_image: false,
        saved_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
        completed_at: null,
        completed_reason: null,
    };
}

/**
 * The "Add a to-do" row of a section of your day. It opens into a field: type, press Enter, and the to-do is
 * in your day at once while the field stays open for the next one. A file dropped on the section or pasted
 * in rides along as the attachment, or one picked with the photo button. With a day, the to-do comes back that day at
 * 09:00.
 */
export default function QuickAdd({
    column,
    day,
    today,
    now,
    file,
    isOpen,
    onOpenChange,
}: {
    column: Column;
    day?: string;
    today: string;
    now: string;
    file: File | null;
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
}) {
    const field = useRef<HTMLTextAreaElement>(null);
    const picker = useRef<HTMLInputElement>(null);
    const [title, setTitle] = useState('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function attach(picked: File) {
        const prepared = await prepareAttachment(picked);

        if (prepared.size > MAX_ATTACHMENT_BYTES) {
            setError('That file is over 10 MB. Try a smaller one.');

            return;
        }

        setError(null);
        setAttachment(prepared);
    }

    useEffect(() => {
        if (file) {
            void attach(file);
        }
    }, [file]);

    useEffect(() => {
        if (isOpen) {
            field.current?.focus();
        }
    }, [isOpen, file]);

    const preview = useMemo(
        () =>
            attachment?.type.startsWith('image/')
                ? URL.createObjectURL(attachment)
                : null,
        [attachment],
    );

    useEffect(() => {
        if (preview) {
            return () => URL.revokeObjectURL(preview);
        }
    }, [preview]);

    function close() {
        setTitle('');
        setAttachment(null);
        setError(null);
        onOpenChange(false);
    }

    function submit() {
        const typed = title.trim();

        if (typed === '') {
            return;
        }

        const sent = attachment;

        setTitle('');
        setAttachment(null);
        setError(null);

        router
            .optimistic<{ todos: Todo[] }>((props) => ({
                todos: [
                    ...props.todos,
                    pendingTodo(
                        typed,
                        column,
                        sent,
                        day
                            ? `${day} 09:00`
                            : column === 'today'
                              ? laterToday(today, now)
                              : null,
                    ),
                ],
            }))
            .post(
                store.url(),
                {
                    title: typed,
                    column,
                    due_at: day ? `${day}T09:00` : null,
                    attachment: sent,
                },
                {
                    async: true,
                    preserveScroll: true,
                    only: ['todos'],
                    onError: (errors) => {
                        setError(
                            errors.title ??
                                errors.attachment ??
                                errors.column ??
                                errors.due_at ??
                                'Could not save it.',
                        );
                        setTitle((current) => current || typed);
                        setAttachment((current) => current ?? sent);
                    },
                    onHttpException: (response) => {
                        if (response.status !== 413) {
                            return;
                        }

                        setError('That file is too large. Try a smaller one.');
                        setTitle((current) => current || typed);
                        setAttachment((current) => current ?? sent);

                        return false;
                    },
                },
            );
    }

    if (!isOpen) {
        return (
            <button
                type="button"
                onClick={() => onOpenChange(true)}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-2xl px-3 text-left text-sm text-muted-foreground transition-colors duration-(--motion-fast) ease-out hover:bg-card hover:text-foreground"
            >
                <Plus className="size-4" />
                Add a to-do
                {column === 'today' && (
                    <kbd className="ml-auto rounded-md border border-input px-1.5 text-[11px] leading-5 font-medium text-muted-foreground">
                        N
                    </kbd>
                )}
            </button>
        );
    }

    return (
        <div className="flex flex-col gap-2 rounded-2xl bg-card p-3 ring-1 ring-primary/60 motion-safe:animate-fade-up">
            <textarea
                ref={field}
                rows={1}
                value={title}
                placeholder="What should Later bring back?"
                aria-label="New to-do"
                aria-invalid={error ? true : undefined}
                className="field-sizing-content w-full resize-none bg-transparent px-1 py-1 text-[15px] leading-snug outline-none placeholder:text-muted-foreground focus-visible:outline-none"
                onChange={(event) => {
                    setError(null);
                    setTitle(event.target.value);
                }}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                    ) {
                        event.preventDefault();
                        submit();
                    }

                    if (event.key === 'Escape') {
                        event.preventDefault();
                        close();
                    }
                }}
                onBlur={(event) => {
                    const leavingTo = event.relatedTarget as Node | null;

                    if (
                        title.trim() === '' &&
                        attachment === null &&
                        !event.currentTarget.parentElement?.contains(leavingTo)
                    ) {
                        close();
                    }
                }}
                onPaste={(event) => {
                    const pasted = event.clipboardData.files[0];

                    if (pasted) {
                        event.preventDefault();
                        void attach(pasted);
                    }
                }}
            />

            {attachment && (
                <div className="relative w-fit max-w-full">
                    {preview ? (
                        <img
                            src={preview}
                            alt=""
                            className="max-h-24 rounded-xl object-cover"
                        />
                    ) : (
                        <span className="inline-flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                            <Paperclip className="size-3" />
                            {attachment.name}
                        </span>
                    )}
                    <button
                        type="button"
                        aria-label="Remove the attachment"
                        onClick={() => {
                            setAttachment(null);
                            field.current?.focus();
                        }}
                        className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full border border-input bg-background text-muted-foreground hover:text-foreground"
                    >
                        <X className="size-3" />
                    </button>
                </div>
            )}

            {error && (
                <p role="alert" className="px-1 text-xs text-late">
                    {error}
                </p>
            )}

            <div className="flex items-center justify-between gap-2">
                <span className="px-1 text-xs text-muted-foreground">
                    Enter to add · Esc to close
                </span>
                <input
                    ref={picker}
                    type="file"
                    accept="image/*,application/pdf"
                    tabIndex={-1}
                    aria-hidden
                    className="hidden"
                    onChange={(event) => {
                        const picked = event.target.files?.[0];

                        event.target.value = '';

                        if (picked) {
                            void attach(picked);
                        }
                    }}
                />
                <button
                    type="button"
                    aria-label="Attach a photo or file"
                    onClick={() => picker.current?.click()}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-(--motion-fast) ease-out hover:bg-accent hover:text-foreground"
                >
                    <ImagePlus className="size-[18px]" />
                </button>
            </div>
        </div>
    );
}
