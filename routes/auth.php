<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\GitHubController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function () {
    Route::get('login', [AuthenticatedSessionController::class, 'create'])->name('login');

    Route::get('auth/github/redirect', [GitHubController::class, 'redirect'])->name('github.redirect');
    Route::get('auth/github/callback', [GitHubController::class, 'callback'])->name('github.callback');
    Route::post('auth/github/local', [GitHubController::class, 'local'])->middleware('throttle:10,1')->name('github.local');
});

Route::middleware('auth')->group(function () {
    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');
});
