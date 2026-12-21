<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API-Only Backend Entry Route
|--------------------------------------------------------------------------
| Legacy Blade web & admin routes were removed when converting to the
| decoupled Next.js frontend + Laravel API v1 architecture.
*/

Route::get('/', function () {
    return response()->json([
        'success' => true,
        'service' => config('app.name', 'INNOVA Computers BD API'),
        'api' => 'v1',
        'status' => 'ok',
    ]);
});
