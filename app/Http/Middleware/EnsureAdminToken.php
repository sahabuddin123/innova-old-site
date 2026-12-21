<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;

class EnsureAdminToken
{
    public function handle(Request $request, Closure $next)
    {
        if (!$request->user() instanceof Admin) {
            return response()->json([
                'success' => false,
                'message' => 'Forbidden: admin token required.',
            ], 403);
        }

        return $next($request);
    }
}
