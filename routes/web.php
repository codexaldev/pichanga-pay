<?php

use App\Http\Controllers\CalendarController;
use App\Http\Controllers\FriendController;
use App\Http\Controllers\MatchController;
use App\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Route;

// Vista 1: Cobro del Partido Actual
Route::get('/', [MatchController::class, 'index'])->name('match.index');
Route::patch('/match', [MatchController::class, 'updateMeta'])->name('match.update');
Route::post('/match/divide', [MatchController::class, 'divideCost'])->name('match.divide');
Route::post('/match/players/quick-add', [MatchController::class, 'quickAddPlayer'])->name('match.players.quick-add');
Route::post('/match/players/{friend}/toggle', [MatchController::class, 'togglePlayer'])->name('match.players.toggle');
Route::post('/match/players/{friend}/pay', [MatchController::class, 'setPayment'])->name('match.players.pay');
Route::delete('/match/players/{friend}', [MatchController::class, 'removePlayer'])->name('match.players.remove');
Route::post('/match/finish', [MatchController::class, 'finish'])->name('match.finish');

// Vista 2: Amigos
Route::get('/amigos', [FriendController::class, 'index'])->name('friends.index');
Route::post('/friends', [FriendController::class, 'store'])->name('friends.store');
Route::put('/friends/{friend}', [FriendController::class, 'update'])->name('friends.update');
Route::delete('/friends/{friend}', [FriendController::class, 'destroy'])->name('friends.destroy');

// Vista 3: Calendario de Partidos
Route::get('/calendario', [CalendarController::class, 'index'])->name('calendar.index');

// Vista 4: Ajustes y Respaldo
Route::get('/ajustes', [SettingsController::class, 'index'])->name('settings.index');
Route::put('/settings', [SettingsController::class, 'update'])->name('settings.update');
Route::post('/settings/reset-cycle', [SettingsController::class, 'resetCycle'])->name('settings.reset-cycle');
Route::get('/settings/export', [SettingsController::class, 'exportBackup'])->name('settings.export');
Route::post('/settings/import', [SettingsController::class, 'importBackup'])->name('settings.import');
Route::post('/settings/demo', [SettingsController::class, 'loadDemo'])->name('settings.demo');
Route::post('/settings/clear', [SettingsController::class, 'clearAll'])->name('settings.clear');
