<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Students;
use App\Models\User;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class UserAuthController extends Controller
{
    use ApiResponseTrait;

    public function login(Request $request): JsonResponse
    {
        if ($tsErr = \App\Services\TurnstileService::verifyError($request, 'portal_login')) {
            return $this->apiError($tsErr, 422, ['cf_turnstile_response' => [$tsErr]]);
        }

        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();
        if (!$user || !Hash::check($validated['password'], $user->password)) {
            return $this->apiError('Invalid email or password.', 401);
        }

        if ($user->is_locked) {
            $reason = trim((string) ($user->locked_reason ?? ''));
            $msg = 'Your student portal account has been locked.'
                . ($reason !== '' ? ' Reason: ' . $reason : ' Please contact the institute office.');
            return $this->apiError($msg, 403);
        }

        $user->last_login_at = now();
        $user->save();

        // Per-token expiration: 7 days (10080m) for student portal tokens.
        $expiresAt = now()->addMinutes(10080);
        $token = $user->createToken('user-api', ['*'], $expiresAt)->plainTextToken;
        $student = Students::where('user_id', $user->id)->whereNull('deleted_at')->first();

        return $this->apiSuccess([
            'token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => $user,
            'student' => $student,
            'must_change_password' => (bool) ($user->must_change_password ?? false),
            'last_login_at' => $user->last_login_at?->toIso8601String(),
        ], 'Login successful.');
    }

    public function register(Request $request): JsonResponse
    {
        if ($tsErr = \App\Services\TurnstileService::verifyError($request, 'portal_register')) {
            return $this->apiError($tsErr, 422, ['cf_turnstile_response' => [$tsErr]]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users,email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = User::create([
            'name' => trim(strip_tags($validated['name'])),
            'email' => strtolower(trim($validated['email'])),
            'password' => Hash::make($validated['password']),
        ]);

        $expiresAt = now()->addMinutes(10080);
        $token = $user->createToken('user-api', ['*'], $expiresAt)->plainTextToken;

        return $this->apiSuccess([
            'token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => $user,
            'must_change_password' => false,
        ], 'Registration successful.', 201);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user instanceof User) {
            return $this->apiError('Forbidden: user token required.', 403);
        }

        if ($user->is_locked) {
            $reason = trim((string) ($user->locked_reason ?? ''));
            return $this->apiError(
                'Your student portal account has been locked.' . ($reason !== '' ? ' Reason: ' . $reason : ''),
                403
            );
        }

        $student = Students::where('user_id', $user->id)->whereNull('deleted_at')->first();

        return $this->apiSuccess([
            'user' => $user,
            'student' => $student,
            'must_change_password' => (bool) ($user->must_change_password ?? false),
        ], 'Authenticated user fetched.');
    }

    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user instanceof User) {
            return $this->apiError('Forbidden: user token required.', 403);
        }

        $validated = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        if (!Hash::check($validated['current_password'], $user->password)) {
            return $this->apiError('Current password is incorrect.', 422, [
                'current_password' => ['Current password is incorrect.'],
            ]);
        }

        if (Hash::check($validated['password'], $user->password)) {
            return $this->apiError('New password must be different from the current password.', 422, [
                'password' => ['New password must be different from the current password.'],
            ]);
        }

        $user->password = Hash::make($validated['password']);
        $user->must_change_password = false;
        $user->save();

        return $this->apiSuccess([
            'must_change_password' => false,
        ], 'Password changed successfully.');
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if ($user && !$user->is_locked) {
            $plainToken = Str::random(64);
            DB::table('password_resets')->where('email', $email)->delete();
            DB::table('password_resets')->insert([
                'email' => $email,
                'token' => Hash::make($plainToken),
                'created_at' => now(),
            ]);

            $frontendBase = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
            $resetUrl = $frontendBase . '/portal/reset-password?token=' . urlencode($plainToken) . '&email=' . urlencode($email);

            $body = "Hello {$user->name},\n\n"
                . "We received a request to reset your INNOVA Computers BD Student Portal password.\n"
                . "Reset Link (valid for 60 minutes):\n{$resetUrl}\n\n"
                . "If you did not request this, you can safely ignore this email.\n\n"
                . "— INNOVA Computers BD";

            try {
                Mail::raw($body, function ($message) use ($email) {
                    $message->to($email)->subject('Password Reset Request — INNOVA Student Portal');
                });
            } catch (\Throwable $e) {
                Log::warning('Student password reset email failed to send via mailer; link logged for recovery.', [
                    'email' => $email,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // Always return generic message to prevent email enumeration
        return $this->apiSuccess(
            null,
            'If an account exists for that email address, a password reset link has been sent.'
        );
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'token' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $email = strtolower(trim($validated['email']));
        $record = DB::table('password_resets')->where('email', $email)->first();

        if (!$record) {
            return $this->apiError('Invalid or expired password reset token.', 422);
        }

        $createdAt = $record->created_at ? Carbon::parse($record->created_at) : null;
        if (!$createdAt || $createdAt->diffInMinutes(now()) > 60) {
            DB::table('password_resets')->where('email', $email)->delete();
            return $this->apiError('Password reset token has expired. Please request a new link.', 422);
        }

        if (!Hash::check($validated['token'], $record->token)) {
            return $this->apiError('Invalid or expired password reset token.', 422);
        }

        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();
        if (!$user) {
            return $this->apiError('User account not found.', 404);
        }

        $user->password = Hash::make($validated['password']);
        $user->must_change_password = false;
        $user->save();

        // Revoke active tokens and consume reset token
        $user->tokens()->delete();
        DB::table('password_resets')->where('email', $email)->delete();

        return $this->apiSuccess(null, 'Password has been reset successfully. You can now sign in.');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();
        return $this->apiSuccess(null, 'Logged out successfully.');
    }
}
