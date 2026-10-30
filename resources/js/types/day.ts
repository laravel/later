export type ColumnValue = 'today' | 'someday' | 'shipped';

export type SnoozeOption = {
    value: string;
    label: string;
};

export type Todo = {
    id: number;
    title: string;
    notes: string | null;
    column: ColumnValue;
    due_at: string | null;
    unless_replied: boolean;
    source: 'web' | 'github' | 'slack' | 'telegram';
    source_url: string | null;
    summary: string | null;
    has_attachment: boolean;
    can_wait_for_replies: boolean;
    attachment_url: string | null;
    attachment_is_image: boolean;
    saved_at: string;
    completed_at: string | null;
    completed_reason: string | null;
    history?: { at: string; summary: string }[];
};
