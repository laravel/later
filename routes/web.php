<?php

use App\Http\Controllers\ConnectAccountController;
use App\Http\Controllers\DayController;
use App\Http\Controllers\GitHubInstallationController;
use App\Http\Controllers\SlackInstallationController;
use App\Http\Controllers\TodoAttachmentController;
use App\Http\Controllers\TranscriptionController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('welcome', [
    'localLogin' => app()->isLocal(),
]))->name('home');

Route::get('design-system', fn () => Inertia::render('design-system')->withViewData([
    'title' => 'Design system and brand assets · Later',
    'description' => 'Evening Lamp: Later\'s logo, colors, type, messages and motion. Download the wordmark, the mark and the brand kit.',
]))->name('design-system');

Route::get('robots.txt', fn () => response()->view('seo.robots')->header('Content-Type', 'text/plain; charset=UTF-8'))->name('robots');
Route::get('sitemap.xml', fn () => response()->view('seo.sitemap')->header('Content-Type', 'application/xml; charset=UTF-8'))->name('sitemap');

Route::middleware('auth')->group(function () {
    Route::get('day', [DayController::class, 'index'])->name('day');

    Route::post('day/new-conversation', function () {
        return to_route('day')->with('new_conversation', true);
    })->name('day.new-conversation');

    Route::delete('day/welcome', function (Request $request) {
        $request->user()->update(['welcomed_at' => now()]);

        return response()->noContent();
    })->name('day.welcome.destroy');

    Route::delete('day/channels-intro', function (Request $request) {
        $request->user()->update(['channels_introduced_at' => now()]);

        return response()->noContent();
    })->name('day.channels-intro.destroy');

    Route::post('day/transcribe', [TranscriptionController::class, 'store'])->middleware('throttle:10,1')->name('day.transcribe');

    Route::post('todos', [DayController::class, 'store'])->middleware('throttle:30,1')->name('todos.store');
    Route::patch('todos/{todo}/move', [DayController::class, 'move'])->can('update', 'todo')->name('todos.move');
    Route::patch('todos/{todo}', [DayController::class, 'update'])->can('update', 'todo')->name('todos.update');
    Route::post('todos/{todo}/deliver', [DayController::class, 'deliver'])->can('update', 'todo')->middleware('throttle:10,1')->name('todos.deliver');
    Route::delete('todos/{todo}', [DayController::class, 'destroy'])->can('delete', 'todo')->name('todos.destroy');
    Route::get('todos/{todo}/attachment', [TodoAttachmentController::class, 'show'])->can('view', 'todo')->name('todos.attachment');

    Route::get('slack/install', [SlackInstallationController::class, 'create'])->name('slack-installation.create');
    Route::get('slack/install/callback', [SlackInstallationController::class, 'store'])->name('slack-installation.store');

    Route::get('github/install/callback', [GitHubInstallationController::class, 'store'])->middleware('throttle:10,1')->name('github-installation.store');

    Route::middleware('signed')->group(function () {
        Route::get('connect/{platform}/{platformUserId}', [ConnectAccountController::class, 'create'])->name('connect-account.create');
        Route::post('connect/{platform}/{platformUserId}', [ConnectAccountController::class, 'store'])->name('connect-account.store');
    });
});

Route::redirect('dashboard', '/day');
Route::redirect('board', '/day');

require __DIR__.'/auth.php';
require __DIR__.'/settings.php';
