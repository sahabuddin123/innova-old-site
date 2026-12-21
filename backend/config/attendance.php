<?php

return [
    /*
    |--------------------------------------------------------------------------
    | ZKTeco ADMS Public/Reachable Base URL
    |--------------------------------------------------------------------------
    | Set ZKTECO_ADMS_BASE_URL in .env to the exact host/port reachable by your
    | ZKTeco hardware (e.g. https://innovacomputersbd.com or http://192.168.1.35:3000).
    | When null, resolves dynamically from the active deployment Origin or request host.
    */
    'adms_base_url' => env('ZKTECO_ADMS_BASE_URL', null),
];
