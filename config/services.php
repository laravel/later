<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'github' => [
        'client_id' => env('GITHUB_CLIENT_ID'),
        'client_secret' => env('GITHUB_CLIENT_SECRET'),
        'redirect' => env('GITHUB_REDIRECT_URI', '/auth/github/callback'),
        'api_token' => env('GITHUB_API_TOKEN'),
    ],

    'later' => [
        'morning_letter' => env('LATER_MORNING_LETTER'),
        'github_install_url' => env('LATER_GITHUB_INSTALL_URL', 'https://github.com/apps/laravel-later/installations/new'),
    ],

    'slack' => [
        'client_id' => env('SLACK_CLIENT_ID'),
        'client_secret' => env('SLACK_CLIENT_SECRET'),
        'scopes' => [
            'app_mentions:read',
            'assistant:write',
            'channels:history',
            'channels:read',
            'chat:write',
            'chat:write.public',
            'commands',
            'files:read',
            'files:write',
            'groups:history',
            'groups:read',
            'im:history',
            'im:read',
            'im:write',
            'mpim:history',
            'mpim:read',
            'reactions:read',
            'reactions:write',
            'users:read',
        ],
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
