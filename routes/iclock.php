<?php

use App\Http\Controllers\IclockController;
use Illuminate\Support\Facades\Route;

// Standard ZKTeco ADMS / iClock HTTP Push endpoints (stateless, no CSRF)
Route::prefix('iclock')->middleware('throttle:600,1')->group(function () {
    Route::get('cdata', [IclockController::class, 'handshake'])->name('iclock.cdata.get');
    Route::get('cdata.aspx', [IclockController::class, 'handshake']);
    Route::post('cdata', [IclockController::class, 'receiveData'])->name('iclock.cdata.post');
    Route::post('cdata.aspx', [IclockController::class, 'receiveData']);
    Route::get('getrequest', [IclockController::class, 'getRequest'])->name('iclock.getrequest');
    Route::get('getrequest.aspx', [IclockController::class, 'getRequest']);
    Route::post('devicecmd', [IclockController::class, 'deviceCmd'])->name('iclock.devicecmd');
    Route::post('devicecmd.aspx', [IclockController::class, 'deviceCmd']);
});
