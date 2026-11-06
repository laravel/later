<?php

use App\Mcp\Servers\LaterServer;
use Illuminate\Support\Facades\Route;
use Laravel\Mcp\Facades\Mcp;

Route::middleware('throttle:mcp-oauth')->group(function () {
    Mcp::oauthRoutes();
});

Mcp::web('/mcp', LaterServer::class)
    ->middleware(['auth:api', 'throttle:120,1'])
    ->name('mcp.later');
