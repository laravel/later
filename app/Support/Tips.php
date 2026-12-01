<?php

namespace App\Support;

use App\Models\User;
use Tempest\Highlight\Highlighter;

class Tips
{
    /**
     * Get every tip, with its code highlighted by Tempest, keyed by the part of the page it explains.
     *
     * The `{digest_at}` and `{timezone}` in the code become the user's own, so the digest tip shows the time they picked.
     *
     * @return array<string, array{package: string, title: string, body: string, docs: string, snippets: list<array{file: string, language: string, html: string}>}>
     */
    public static function all(?User $user = null): array
    {
        $highlighter = new Highlighter;

        $replacements = [
            '{digest_at}' => substr($user->digest_at ?? User::DEFAULT_DIGEST_AT, 0, 5),
            '{timezone}' => $user->timezone ?? 'UTC',
        ];

        return array_map(fn (array $tip) => [
            'package' => $tip['package'],
            'title' => $tip['title'],
            'body' => $tip['body'],
            'docs' => $tip['docs'],
            'snippets' => array_map(fn (array $snippet) => [
                'file' => $snippet['file'],
                'language' => $snippet['language'],
                'html' => $highlighter->parse(strtr($snippet['code'], $replacements), $snippet['language']),
            ], isset($tip['snippets']) ? $tip['snippets'] : [[
                'file' => $tip['file'],
                'language' => $tip['language'],
                'code' => $tip['code'],
            ]]),
        ], static::definitions());
    }

    /**
     * The tips: how a part of Later is built with Laravel's Agent Stack, in plain words and simplified code.
     *
     * A tip shows one snippet, or several in `snippets` when it spans the server and the browser.
     *
     * @return array<string, array{package: string, title: string, body: string, docs: string, file: string, language: string, code: string}|array{package: string, title: string, body: string, docs: string, snippets: list<array{file: string, language: string, code: string}>}>
     */
    protected static function definitions(): array
    {
        return [
            'app' => [
                'package' => 'Starter kit',
                'title' => 'What Later is built on',
                'body' => 'Later is a Laravel app, started from Laravel\'s React starter kit. Behind the scenes, three packages do the AI work: the Laravel AI SDK for the agent, Converse to bring it here and to Slack, Telegram and GitHub, and Laravel MCP for GitHub\'s tools and for Later\'s own MCP server.',
                'docs' => 'https://laravel.com/php/docs/starter-kits',
                'file' => 'composer.json',
                'language' => 'json',
                'code' => <<<'JSON'
                {
                    "require": {
                        "laravel/framework": "^13.0",
                        "inertiajs/inertia-laravel": "^3.0",
                        "laravel/ai": "^1.0",
                        "laravel/converse": "^0.1",
                        "laravel/mcp": "^1.0",
                        "laravel/passport": "^13.0"
                    }
                }
                JSON,
            ],
            'chat' => [
                'package' => 'Converse',
                'title' => 'This chat',
                'body' => 'You\'re talking to Later right here. Behind the scenes, the page gets your conversation from Converse, and its React `<Chat>` component shows the messages, sends what you type and shows each answer as it\'s written.',
                'docs' => 'https://laravel.com/php/docs/converse#rendering-the-chat',
                'snippets' => [
                    [
                        'file' => 'app/Http/Controllers/DayController.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        return Inertia::render('day', [
                            'chat' => Converse::chat('later'),
                        ]);
                        PHP,
                    ],
                    [
                        'file' => 'resources/js/pages/day.tsx',
                        'language' => 'tsx',
                        'code' => <<<'TSX'
                        import { Chat } from '@laravel/converse-react';

                        export default function Day({ chat }) {
                            return (
                                <Chat chat={chat}>
                                    {({ messages, composer }) => (
                                        <>
                                            {messages.map((message) => (
                                                <Message message={message} />
                                            ))}

                                            <Composer composer={composer} />
                                        </>
                                    )}
                                </Chat>
                            );
                        }
                        TSX,
                    ],
                ],
            ],
            'bot' => [
                'package' => 'Converse',
                'title' => 'Later is on Slack, Telegram and GitHub too',
                'body' => 'You can also talk to Later on Slack, Telegram and GitHub. Behind the scenes, Later is set up once with Converse, with the list of places it answers. Every message, from anywhere, reaches the same agent.',
                'docs' => 'https://laravel.com/php/docs/converse#defining-bots',
                'snippets' => [
                    [
                        'file' => 'routes/bot.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        Converse::agent('later', Later::class)
                            ->connections([
                                'web',
                                'slack',
                                'telegram',
                                'github',
                            ]);
                        PHP,
                    ],
                ],
            ],
            'slack' => [
                'package' => 'Converse',
                'title' => 'Later in Slack',
                'body' => 'Send Later a direct message in Slack, or mention it in a channel. Behind the scenes, Slack sends each message to Converse, and Converse hands it to the same agent as this page.',
                'docs' => 'https://laravel.com/php/docs/converse#slack',
                'snippets' => [
                    [
                        'file' => 'config/converse.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        'connections' => [
                            'slack' => [
                                'driver' => 'slack',
                                'bot_token' => env('SLACK_BOT_TOKEN'),
                                'webhook_secret' => env('SLACK_WEBHOOK_SECRET'),
                            ],
                        ],
                        PHP,
                    ],
                    [
                        'file' => 'routes/bot.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        Converse::agent('later', Later::class)
                            ->connections(['web', 'slack']);
                        PHP,
                    ],
                    [
                        'file' => 'Terminal',
                        'language' => 'bash',
                        'code' => <<<'BASH'
                        php artisan converse:setup slack
                        BASH,
                    ],
                ],
            ],
            'telegram' => [
                'package' => 'Converse',
                'title' => 'Later in Telegram',
                'body' => 'Message the Later bot in Telegram, as you would a friend. Voice notes work too. Behind the scenes, Telegram sends each message to Converse, and Converse hands it to the same agent as this page.',
                'docs' => 'https://laravel.com/php/docs/converse#telegram',
                'snippets' => [
                    [
                        'file' => 'config/converse.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        'connections' => [
                            'telegram' => [
                                'driver' => 'telegram',
                                'bot_token' => env('TELEGRAM_BOT_TOKEN'),
                                'webhook_secret' => env('TELEGRAM_WEBHOOK_SECRET'),
                            ],
                        ],
                        PHP,
                    ],
                    [
                        'file' => 'Terminal',
                        'language' => 'bash',
                        'code' => <<<'BASH'
                        php artisan converse:setup telegram
                        BASH,
                    ],
                ],
            ],
            'github_app' => [
                'package' => 'Converse',
                'title' => 'Later on GitHub',
                'body' => 'Mention @later in an issue or a pull request, and it answers there in a comment. Behind the scenes, Later is a GitHub App. GitHub sends each comment to Converse, and each issue or pull request is its own conversation.',
                'docs' => 'https://laravel.com/php/docs/converse#github',
                'snippets' => [
                    [
                        'file' => 'config/converse.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        'connections' => [
                            'github' => [
                                'driver' => 'github',
                                'app_id' => env('GITHUB_APP_ID'),
                                'private_key' => env('GITHUB_PRIVATE_KEY'),
                                'webhook_secret' => env('GITHUB_WEBHOOK_SECRET'),
                            ],
                        ],
                        PHP,
                    ],
                    [
                        'file' => 'routes/bot.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        Converse::agent('later', Later::class)
                            ->connections(['web', 'github']);
                        PHP,
                    ],
                    [
                        'file' => 'Terminal',
                        'language' => 'bash',
                        'code' => <<<'BASH'
                        php artisan converse:setup github
                        BASH,
                    ],
                ],
            ],
            'agent' => [
                'package' => 'AI SDK',
                'title' => 'Who is answering you',
                'body' => 'This answer comes from Later, an agent built with the Laravel AI SDK. Behind the scenes, an agent is a PHP class with instructions: plain text that tells the model who it is and how to behave. It also lists the tools it can use, and the AI providers it can use, in order. When OpenAI is down, Anthropic answers instead.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk',
                'file' => 'app/Ai/Agents/Later.php',
                'language' => 'php',
                'code' => <<<'PHP'
                #[Provider([Lab::OpenAI, Lab::Anthropic])]
                class Later implements Agent, Conversational, HasTools
                {
                    use Promptable, RemembersConversations;

                    public function instructions(): string
                    {
                        return 'You are Later. You save things for later, '
                            .'and bring them back when they are due.';
                    }

                    public function tools(): iterable
                    {
                        return [
                            new AddTodo,
                            new ListTodos,
                            // ...
                        ];
                    }
                }
                PHP,
            ],
            'add_todo' => [
                'package' => 'AI SDK',
                'title' => 'The `add_todo` tool',
                'body' => 'To save your to-do, Later used its `add_todo` tool. Behind the scenes, a tool is a PHP class the agent can call. The model fills in the title and the time, and the tool saves the to-do.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#tools',
                'file' => 'app/Ai/Tools/AddTodo.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class AddTodo implements Tool
                {
                    public function description(): string
                    {
                        return 'Save a to-do.';
                    }

                    public function schema(JsonSchema $schema): array
                    {
                        return [
                            'title' => $schema->string()->required(),
                            'due_at' => $schema->string(),
                        ];
                    }

                    public function handle(Request $request): string
                    {
                        $todo = Todo::create([
                            'title' => $request['title'],
                            'due_at' => $request['due_at'],
                        ]);

                        return $todo->toJson();
                    }
                }
                PHP,
            ],
            'list_todos' => [
                'package' => 'AI SDK',
                'title' => 'The `list_todos` tool',
                'body' => 'To see your day, Later used its `list_todos` tool. Behind the scenes, the model reads the description of each tool to pick the right one. This one runs a plain database query.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#tools',
                'file' => 'app/Ai/Tools/ListTodos.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class ListTodos implements Tool
                {
                    public function description(): string
                    {
                        return 'List the to-dos, the soonest first.';
                    }

                    public function handle(Request $request): string
                    {
                        return Todo::whereNull('completed_at')
                            ->orderBy('due_at')
                            ->get()
                            ->toJson();
                    }
                }
                PHP,
            ],
            'reschedule_todos' => [
                'package' => 'AI SDK',
                'title' => 'The `reschedule_todos` tool',
                'body' => 'To move several to-dos at once, Later used its `reschedule_todos` tool. Behind the scenes, moving a few just happens. Moving more than three asks for your OK first.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#human-tool-approval',
                'file' => 'app/Ai/Tools/RescheduleTodos.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class RescheduleTodos implements Approvable, Tool
                {
                    use InteractsWithApprovals;

                    protected function needsApproval(Request $request): Approval|bool
                    {
                        return count($request['ids']) > 3
                            ? Approval::required('Move these to-dos?')
                            : false;
                    }

                    public function handle(Request $request): string
                    {
                        Todo::whereKey($request['ids'])
                            ->update(['due_at' => $request['due_at']]);

                        // ...
                    }
                }
                PHP,
            ],
            'delete_todo' => [
                'package' => 'AI SDK',
                'title' => 'Deleting needs your OK',
                'body' => 'To delete a to-do, Later used its `delete_todo` tool. Behind the scenes, deleting can\'t be undone, so the tool asks for your OK. It only runs after you approve.',
                'docs' => 'https://laravel.com/php/docs/converse#tool-approvals',
                'file' => 'app/Ai/Tools/DeleteTodo.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class DeleteTodo implements Approvable, Tool
                {
                    use InteractsWithApprovals;

                    protected function needsApproval(Request $request): Approval|bool
                    {
                        return Approval::required('Delete it? This cannot be undone.');
                    }

                    public function handle(Request $request): string
                    {
                        Todo::findOrFail($request['id'])->delete();

                        // ...
                    }
                }
                PHP,
            ],
            'nudge' => [
                'package' => 'Converse',
                'title' => 'The `nudge` tool',
                'body' => 'To follow up for you, Later used its `nudge` tool. Behind the scenes, it posts a short message in the Slack or GitHub thread the to-do came from. It only runs after you approve.',
                'docs' => 'https://laravel.com/php/docs/converse#agent-tools',
                'file' => 'app/Ai/Tools/Nudge.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class Nudge implements Approvable, Tool
                {
                    use InteractsWithApprovals;

                    protected function needsApproval(Request $request): Approval|bool
                    {
                        return Approval::required('Post this follow-up in the thread?');
                    }

                    public function handle(Request $request): string
                    {
                        // The Slack or GitHub thread the to-do came from.
                        $todo->thread()->send($request['text']);

                        // ...
                    }
                }
                PHP,
            ],
            'catch_up' => [
                'package' => 'AI SDK',
                'title' => 'The `catch_up` agent',
                'body' => 'To read the thread, Later asked a second, smaller agent called `catch_up`. Behind the scenes, Later uses that agent like a tool. It reads the saved thread and hands back a short summary.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#sub-agents',
                'snippets' => [
                    [
                        'file' => 'app/Ai/Agents/CatchUp.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        class CatchUp implements Agent, CanActAsTool, HasTools
                        {
                            use Promptable;

                            public function instructions(): string
                            {
                                return 'Read the saved thread. Answer with a short summary.';
                            }

                            public function tools(): iterable
                            {
                                return [new ReadSavedThread];
                            }
                        }
                        PHP,
                    ],
                    [
                        'file' => 'app/Ai/Agents/Later.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        public function tools(): iterable
                        {
                            return [
                                // ...
                                new CatchUp,
                            ];
                        }
                        PHP,
                    ],
                ],
            ],
            'ask' => [
                'package' => 'AI SDK',
                'title' => 'Answers as buttons',
                'body' => 'Later asked you a question, such as "9:00 or after lunch?", with the answers as buttons. Behind the scenes, Later used its `ask` tool to list the answers, and the chat shows them as buttons. Your tap is sent as your reply.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#tools',
                'file' => 'app/Ai/Tools/Ask.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class Ask implements Tool
                {
                    public function description(): string
                    {
                        return 'Offer the answers to your question as buttons.';
                    }

                    public function schema(JsonSchema $schema): array
                    {
                        return [
                            'options' => $schema->array()
                                ->items($schema->string())
                                ->max(4),
                        ];
                    }

                    // ...
                }

                // Later calls: ask(options: ['9:00', 'After lunch'])
                PHP,
            ],
            'update_settings' => [
                'package' => 'AI SDK',
                'title' => 'The `update_settings` tool',
                'body' => 'To change your settings, Later used its `update_settings` tool. Behind the scenes, one tool covers your timezone, where Later sends your to-dos, and when the digest goes out. So "I moved to New York" just works.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#tools',
                'file' => 'app/Ai/Tools/UpdateSettings.php',
                'language' => 'php',
                'code' => <<<'PHP'
                class UpdateSettings implements Tool
                {
                    public function description(): string
                    {
                        return 'Change the timezone, where to-dos are sent, or the digest time.';
                    }

                    public function handle(Request $request): string
                    {
                        $request->user()->update([
                            'timezone' => $request['timezone'],
                            'digest_at' => $request['digest_at'],
                        ]);

                        // ...
                    }
                }
                PHP,
            ],
            'commands' => [
                'package' => 'Converse',
                'title' => 'No AI needed',
                'body' => 'This answer came from plain PHP, not the agent. Behind the scenes, `/today` and the buttons on a card go to a Converse handler. It answers at once and costs nothing. The agent answers everything else.',
                'docs' => 'https://laravel.com/php/docs/converse#handlers',
                'snippets' => [
                    [
                        'file' => 'routes/bot.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        Converse::agent('later', Later::class)
                            ->handler(Commands::class);
                        PHP,
                    ],
                    [
                        'file' => 'app/Bots/Commands.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        class Commands implements HandlesCommands
                        {
                            public function handleCommand(Command $command): void
                            {
                                // "/today": plain PHP, no AI.
                                $command->thread()->send(TodoCard::today());
                            }
                        }
                        PHP,
                    ],
                ],
            ],
            'voice' => [
                'package' => 'AI SDK',
                'title' => 'Voice notes',
                'body' => 'Tap the mic and talk. Behind the scenes, the recording goes to the server, the Laravel AI SDK turns it into text, and the text reaches Later like anything you type.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#transcription',
                'file' => 'app/Http/Controllers/TranscriptionController.php',
                'language' => 'php',
                'code' => <<<'PHP'
                $text = Transcription::fromUpload($request->file('audio'))
                    ->generate()
                    ->text;

                return response()->json(['text' => $text]);
                PHP,
            ],
            'attachments' => [
                'package' => 'Converse',
                'title' => 'Photos and files',
                'body' => 'Attach photos or files, or drop them on the field. Behind the scenes, Converse sends them with your message, and Later reads them with your words. When Later saves the to-do, the files stay with it.',
                'docs' => 'https://laravel.com/php/docs/converse#sending-files-from-the-browser',
                'snippets' => [
                    [
                        'file' => 'resources/js/pages/day.tsx',
                        'language' => 'tsx',
                        'code' => <<<'TSX'
                        <Chat chat={chat}>
                            {({ composer }) => (
                                <input
                                    type="file"
                                    multiple
                                    accept={composer.accept}
                                    onChange={(event) =>
                                        composer.addFiles(event.target.files)
                                    }
                                />
                            )}
                        </Chat>
                        TSX,
                    ],
                    [
                        'file' => 'app/Ai/Tools/AddTodo.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        public function handle(Request $request): string
                        {
                            // ...

                            foreach ($this->thread->attachments() as $file) {
                                $file->store("todos/{$todo->id}/{$file->name()}");
                            }
                        }
                        PHP,
                    ],
                ],
            ],
            'digest' => [
                'package' => 'Converse',
                'title' => 'The daily digest',
                'body' => 'Each day at the time you pick, Later sends you a short list of what\'s due. Behind the scenes, the bot has a schedule, so Later writes to you in your direct messages without being asked. When nothing is due, it sends nothing.',
                'docs' => 'https://laravel.com/php/docs/converse#scheduled-turns',
                'file' => 'routes/bot.php',
                'language' => 'php',
                'code' => <<<'PHP'
                Converse::agent('later', Later::class)
                    ->schedule('Send today\'s digest: what is due and what waits on someone.', 'digest')
                    ->in('slack', '@taylor')
                    ->dailyAt('{digest_at}')
                    ->timezone('{timezone}');
                PHP,
            ],
            'morning_letter' => [
                'package' => 'Converse',
                'title' => 'The morning letter',
                'body' => 'Each weekday at 9:00, Later posts what everyone has due in your team\'s Slack channel. Nobody asks first. Behind the scenes, the bot has a schedule, so Later starts the conversation itself. When nothing is due, it posts nothing.',
                'docs' => 'https://laravel.com/php/docs/converse#scheduled-turns',
                'file' => 'routes/bot.php',
                'language' => 'php',
                'code' => <<<'PHP'
                Converse::agent('later', Later::class)
                    ->schedule('Write a short morning letter. Post nothing when nothing is due.')
                    ->in('slack', '#team')
                    ->weekdays()
                    ->dailyAt('09:00');
                PHP,
            ],
            'github' => [
                'package' => 'MCP',
                'title' => 'GitHub, through MCP',
                'body' => 'Later can look up a pull request before saving it. Behind the scenes, it uses GitHub\'s MCP server, a standard way to give an agent tools. GitHub\'s tools join Later\'s own, and they can only read.',
                'docs' => 'https://laravel.com/php/docs/ai-sdk#mcp-tools',
                'snippets' => [
                    [
                        'file' => 'config/mcp.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        'clients' => [
                            'github' => [
                                'url' => 'https://api.githubcopilot.com/mcp/',
                                'token' => env('MCP_GITHUB_TOKEN'),
                                'headers' => ['X-MCP-Readonly' => 'true'],
                            ],
                        ],
                        PHP,
                    ],
                    [
                        'file' => 'app/Ai/Agents/Later.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        public function tools(): iterable
                        {
                            return [
                                new AddTodo,
                                // ...
                                ...Mcp::client('github')->tools()->all(),
                            ];
                        }
                        PHP,
                    ],
                ],
            ],
            'mcp_server' => [
                'package' => 'MCP',
                'title' => 'Later in Claude, ChatGPT and Cursor',
                'body' => 'AI apps such as Claude can use Later too. Behind the scenes, Later has its own MCP server, made with Laravel MCP. Its tools run the agent\'s tools, so your to-dos change the same way everywhere. The app signs in with OAuth first, and shows your day in the chat.',
                'docs' => 'https://laravel.com/php/docs/mcp',
                'snippets' => [
                    [
                        'file' => 'routes/ai.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        Mcp::oauthRoutes();

                        Mcp::web('/mcp', LaterServer::class)
                            ->middleware('auth:api');
                        PHP,
                    ],
                    [
                        'file' => 'app/Mcp/Tools/ShowYourDay.php',
                        'language' => 'php',
                        'code' => <<<'PHP'
                        #[RendersApp(resource: YourDayApp::class)]
                        class ShowYourDay extends Tool
                        {
                            public function handle(Request $request): ResponseFactory
                            {
                                return Response::structured(
                                    static::dayOf($request->user()),
                                );
                            }
                        }
                        PHP,
                    ],
                ],
            ],
        ];
    }
}
