<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Illuminate\Http\Middleware\TrustProxies as Middleware;

class TrustProxies extends Middleware
{
    /**
     * The trusted proxies for this application.
     *
     * Trusts only local reverse proxies (Nginx / Next.js SSR on loopback) so
     * clients cannot spoof X-Forwarded-For directly against PHP-FPM FastCGI.
     * If using Cloudflare in front of Nginx, configure Nginx real_ip_header
     * (see deploy/DEPLOY-NGINX.md) instead of trusting '*' here.
     *
     * @var array|string|null
     */
    protected $proxies = ['127.0.0.1', '::1'];

    /**
     * The headers that should be used to detect proxies.
     *
     * @var int
     */
    protected $headers =
        Request::HEADER_X_FORWARDED_FOR |
        Request::HEADER_X_FORWARDED_HOST |
        Request::HEADER_X_FORWARDED_PORT |
        Request::HEADER_X_FORWARDED_PROTO;
}
