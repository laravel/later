<?php

namespace App\Mcp\Servers;

use App\Mcp\Prompts\PlanMyDay;
use App\Mcp\Resources\YourDayApp;
use App\Mcp\Tools\AddTodo;
use App\Mcp\Tools\ShowYourDay;
use App\Mcp\Tools\SnoozeTodo;
use App\Mcp\Tools\UpdateTodo;
use Laravel\Mcp\Server;
use Laravel\Mcp\Server\Attributes\Instructions;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Attributes\Version;
use Laravel\Mcp\Server\Prompt;
use Laravel\Mcp\Server\Tool;

#[Name('Later')]
#[Version('1.0.0')]
#[Instructions('Later is a to-do assistant: it keeps the person\'s to-dos and brings each one back when it is due, on the web, in Slack, in Telegram or on GitHub. Times in Later are "Y-m-d H:i" in the person\'s own timezone. Before you save or move a to-do to a time, call show_your_day to learn the time where they are. To show them their to-dos, call show_your_day.')]
class LaterServer extends Server
{
    /**
     * The tools registered with this MCP server.
     *
     * @var array<int, class-string<Tool>>
     */
    protected array $tools = [
        ShowYourDay::class,
        SnoozeTodo::class,
        AddTodo::class,
        UpdateTodo::class,
    ];

    /**
     * The resources registered with this MCP server.
     *
     * @var array<int, class-string<Server\Resource>>
     */
    protected array $resources = [
        YourDayApp::class,
    ];

    /**
     * The prompts registered with this MCP server.
     *
     * @var array<int, class-string<Prompt>>
     */
    protected array $prompts = [
        PlanMyDay::class,
    ];
}
