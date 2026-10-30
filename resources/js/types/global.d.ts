import type { Auth, Channel } from '@/types/auth';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            channels: Channel[];
            [key: string]: unknown;
        };
    }
}
