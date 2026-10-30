@php
    $title ??= config('app.name').' — Personal assistant for Slack, GitHub and Telegram';
    $description ??= config('app.description');
    $indexable = request()->routeIs('home', 'design-system');

    $structuredData = [
        '@context' => 'https://schema.org',
        '@graph' => [
            [
                '@type' => 'WebSite',
                '@id' => route('home').'/#website',
                'name' => config('app.name'),
                'url' => route('home'),
                'description' => $description,
                'inLanguage' => 'en',
                'publisher' => ['@id' => 'https://laravel.com/#organization'],
            ],
            [
                '@type' => 'Organization',
                '@id' => 'https://laravel.com/#organization',
                'name' => 'Laravel',
                'url' => 'https://laravel.com',
                'sameAs' => ['https://github.com/laravel', 'https://x.com/laravelphp'],
            ],
            [
                '@type' => 'SoftwareApplication',
                'name' => config('app.name'),
                'url' => route('home'),
                'description' => $description,
                'image' => asset('og-image.png'),
                'applicationCategory' => 'ProductivityApplication',
                'operatingSystem' => 'Web',
                'isAccessibleForFree' => true,
                'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'USD'],
                'featureList' => [
                    'To-dos from Slack, GitHub and Telegram',
                    'A short summary of what you missed when a to-do is due',
                    'Stays quiet when someone already answered',
                ],
                'publisher' => ['@id' => 'https://laravel.com/#organization'],
            ],
        ],
    ];
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="dark">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="color-scheme" content="dark">
        <meta name="theme-color" content="#15120e">
        <meta name="application-name" content="{{ config('app.name') }}">
        <meta name="apple-mobile-web-app-title" content="{{ config('app.name') }}">

        <style>
            html {
                background-color: #15120e;
            }
        </style>

        <meta name="description" content="{{ $description }}">
        <meta name="robots" content="{{ $indexable ? 'index, follow' : 'noindex, nofollow' }}">
        <link rel="canonical" href="{{ url()->current() }}">

        <meta property="og:type" content="website">
        <meta property="og:locale" content="en_US">
        <meta property="og:site_name" content="{{ config('app.name') }}">
        <meta property="og:url" content="{{ url()->current() }}">
        <meta property="og:title" content="{{ $title }}">
        <meta property="og:description" content="{{ $description }}">
        <meta property="og:image" content="{{ asset('og-image.png') }}">
        <meta property="og:image:type" content="image/png">
        <meta property="og:image:width" content="1200">
        <meta property="og:image:height" content="630">
        <meta property="og:image:alt" content="Later, a personal assistant for your day: your day, now. Everything else, later.">

        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $title }}">
        <meta name="twitter:description" content="{{ $description }}">
        <meta name="twitter:image" content="{{ asset('og-image.png') }}">
        <meta name="twitter:image:alt" content="Later, a personal assistant for your day: your day, now. Everything else, later.">

        <link rel="icon" href="/favicon.ico" sizes="32x32">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">
        <link rel="manifest" href="/site.webmanifest">

        @if (request()->routeIs('home'))
            <script type="application/ld+json">{!! json_encode($structuredData, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) !!}</script>
        @endif

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ $title }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
