<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Http;
use Illuminate\Pagination\Paginator;
use lemonpatwari\BanglaNumber\NumberToBangla;


class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     *
     * @return void
     */
    public function register()
    {
        //
        $this->app->singleton(NumberToBangla::class);
    }

    /**
     * Bootstrap any application services.
     *
     * @return void
     */
    public function boot()
    {
        Schema::defaultStringLength(191);
        Paginator::useBootstrap();

        Validator::extend('recaptcha', function ($attribute, $value) {
            $secret = config('recaptcha.api_secret_key', env('RECAPTCHA_SECRET_KEY'));
            if (empty($secret)) {
                return true;
            }
            try {
                $response = Http::asForm()->timeout(5)->post('https://www.google.com/recaptcha/api/siteverify', [
                    'secret' => $secret,
                    'response' => $value,
                    'remoteip' => request()->ip(),
                ]);
                return (bool) $response->json('success', false);
            } catch (\Throwable $e) {
                return false;
            }
        }, 'Please verify that you are not a robot.');
    }
}
