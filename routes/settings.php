<?php

use App\Http\Controllers\Settings\AiAppController;
use App\Http\Controllers\Settings\ConnectedAccountController;
use App\Http\Controllers\Settings\DeliveryController;
use App\Http\Controllers\Settings\DigestController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\StartOverController;
use App\Http\Controllers\Settings\TimezoneController;
use App\Http\Controllers\Settings\TipsController;
use App\Http\Controllers\Settings\TipsTourController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    Route::post('settings/start-over', [StartOverController::class, 'store'])->name('start-over.store');

    Route::patch('settings/delivery', [DeliveryController::class, 'update'])->name('delivery.update');

    Route::post('settings/digest', [DigestController::class, 'store'])->middleware('throttle:5,1')->name('digest.store');

    Route::patch('settings/timezone', [TimezoneController::class, 'update'])->name('timezone.update');

    Route::post('settings/tips', [TipsController::class, 'store'])->name('tips.store');
    Route::delete('settings/tips', [TipsController::class, 'destroy'])->name('tips.destroy');
    Route::patch('settings/tips/tour', [TipsTourController::class, 'update'])->name('tips-tour.update');

    Route::get('settings/connected-accounts', [ConnectedAccountController::class, 'index'])->name('connected-accounts.index');
    Route::delete('settings/connected-accounts/{connectedAccount}', [ConnectedAccountController::class, 'destroy'])->can('delete', 'connectedAccount')->name('connected-accounts.destroy');

    Route::delete('settings/ai-apps/{client}', [AiAppController::class, 'destroy'])->name('ai-apps.destroy');

});
