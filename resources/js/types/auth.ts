export type User = {
    id: number;
    name: string | null;
    avatar: string;
    timezone: string;
    tips_tour_step: number;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
};

export type Channel = {
    platform: 'github' | 'slack' | 'telegram';
    label: string;
    connected: boolean;
    url: string | null;
    repositories: string[];
};
