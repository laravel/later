<p align="center">
    <img alt="Later Logo Light Mode" src="/public/brand/later-wordmark-ink.svg#gh-light-mode-only" width="240"/>
    <img alt="Later Logo Dark Mode" src="/public/brand/later-wordmark.svg#gh-dark-mode-only" width="240"/>
</p>

## Introduction

Later is a demo of Laravel's Agent Stack. It is a to-do assistant: tell it what to remind you about, and it brings each to-do back when it is due.

You talk to the same agent on the web, in Slack, in Telegram and on GitHub. Each part of the app has a question mark that shows how it is built, with its code.

**[Try Later](https://later.laravel.cloud)**

## Built With

- [Laravel AI SDK](https://github.com/laravel/ai): the agent, its tools, its memory and voice notes.
- [Laravel Converse](https://github.com/laravel/converse): the chat on the web, in Slack, in Telegram and on GitHub.
- [Laravel MCP](https://github.com/laravel/mcp): GitHub's tools for the agent, and Later's own MCP server.
- [Laravel Passport](https://github.com/laravel/passport): the OAuth sign-in that AI apps use before they reach Later's MCP server.

## Later's MCP Server

AI apps such as Claude, ChatGPT and Cursor can use Later too. Add `https://later.laravel.cloud/mcp` as a connector. The app asks you to sign in to Later and allow it, then it can show and change your to-dos.

- `routes/ai.php` registers the server at `/mcp`, behind OAuth.
- `app/Mcp/Servers/LaterServer.php` lists its tools, its app and its prompt.
- `app/Mcp/Tools` holds the tools. `AddTodo` and `UpdateTodo` run the agent's own tools, so a to-do changes the same way from every place.
- `ShowYourDay` shows your day inside the chat, as an MCP App. The page is `resources/views/mcp/your-day-app.blade.php`.

To try it locally, run `php artisan passport:keys` once, then `php artisan mcp:inspector mcp`.

## Build Your Own Agent

- [laravel.com/ai](https://laravel.com/ai): Laravel's Agent Stack.
- [Getting started](https://laravel.com/php/docs/ai-getting-started): add AI to an existing app, or start a new agent with Agent Kit.

## Security Vulnerabilities

Please review [our security policy](https://github.com/laravel/later/security/policy) on how to report security vulnerabilities.
