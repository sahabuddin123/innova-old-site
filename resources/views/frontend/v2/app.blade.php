<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>@yield('title') - {{ config('settings.site_name') }}</title>
    <!-- Google Fonts -->
       <link href="https://fonts.googleapis.com/css?family=Hind+Siliguri:300,400,500,600,700|Source+Sans+Pro:300,400,500,600,700|Roboto:300,400,500,700,900&amp;display=swap" rel="stylesheet">
   <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@100;200;300;400;500;600;700;800;900&family=Noto+Sans:ital,wght@1,600&display=swap" rel="stylesheet">
    <link rel="shortcut icon" href="{{ storage_asset(config('settings.site_favicon')) }}" type="image/x-icon">
    <!-- Bootstrap -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/bootstrap.min.css') }}">
    <!-- select2 -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/select2.min.css') }}">
    <!-- Slick -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/slick.css') }}">
    <!-- Slick -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/magnific-popup.css') }}">
    <!-- jquery-ui -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/jquery-ui.css') }}">
    <!-- plyr Css -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/plyr.css') }}">
    <!-- animate -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/animate.css') }}">
    {{-- DataTable --}}
    {{-- <link rel="stylesheet" href="https://cdn.datatables.net/2.1.8/css/dataTables.dataTables.css"> --}}

    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/aos.css') }}">
    <!-- Main css -->
    <link rel="stylesheet" href="{{ asset('frontend/v2/assets/css/main.css') }}">
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@10" defer></script>
        <!-- Include script -->
   {!! htmlScriptTagJsApi() !!}
    <style>
        *, body{
            --heading-font:  "Hind Siliguri", serif;
            --body-font: "Noto Sans Bengali", sans-serif;
        }
        a{
            font-family: "Hind Siliguri";
        }
        p{
            font-family: "Noto Sans Bengali", sans-serif;
        }
    </style>
</head>

<body>

    <!--==================== Preloader Start ====================-->
    <div class="preloader" id="modern-preloader">
        <div class="preloader-center">
            <svg width="60" height="80" viewBox="0 0 60 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g>
                    <polygon class="diamond diamond1" points="30,15 36,18.5 30,22 24,18.5" fill="#1976d2"/>
                    <polygon class="diamond diamond2" points="30,25 36,28.5 30,32 24,28.5" fill="#42a5f5"/>
                    <polygon class="diamond diamond3" points="30,35 36,38.5 30,42 24,38.5" fill="#90caf9"/>
                </g>
            </svg>
        </div>
    </div>
    <!--==================== Preloader End ====================-->

    <!--==================== Overlay Start ====================-->
    <div class="overlay"></div>
    <!--==================== Overlay End ====================-->

    <!--==================== Sidebar Overlay End ====================-->
    <div class="side-overlay"></div>
    <!--==================== Sidebar Overlay End ====================-->

    <!-- ==================== Scroll to Top End Here ==================== -->
    <div class="progress-wrap">
        <svg class="progress-circle svg-content" width="100%" height="100%" viewBox="-1 -1 102 102">
            <path d="M50,1 a49,49 0 0,1 0,98 a49,49 0 0,1 0,-98" />
        </svg>
    </div>
    <!-- ==================== Scroll to Top End Here ==================== -->
<!-- header -->
@include('frontend.v2.partials.header')
{{-- @include('frontend.v2.layout.login-register') --}}
<!-- /header -->
{{-- Content Start --}}
@yield('content')
{{-- Content End --}}
<!-- Footer -->
@include('frontend.v2.partials.footer')
<!-- /Footer -->



    <!-- Jquery js -->
    <script src="{{ asset('frontend/v2/assets/js/jquery-3.7.1.min.js') }}"></script>
    <!-- Bootstrap Bundle Js -->
    <script src="{{ asset('frontend/v2/assets/js/boostrap.bundle.min.js') }}"></script>
    <!-- select2 Js -->
    <script src="{{ asset('frontend/v2/assets/js/select2.min.js') }}"></script>
    <!-- Phosphor Icon Js -->
    <script src="{{ asset('frontend/v2/assets/js/phosphor-icon.js') }}"></script>
    <!-- Slick js -->
    <script src="{{ asset('frontend/v2/assets/js/slick.min.js') }}"></script>
    <!-- Slick js -->
    <script src="{{ asset('frontend/v2/assets/js/counter.min.js') }}"></script>
    <!-- magnific popup -->
    <script src="{{ asset('frontend/v2/assets/js/magnific-popup.min.js') }}"></script>
    <!-- Jquery Ui js -->
    <script src="{{ asset('frontend/v2/assets/js/jquery-ui.js') }}"></script>
    <!-- plyr Js -->
    <script src="{{ asset('frontend/v2/assets/js/plyr.js') }}"></script>
    <!-- vanilla Tilt -->
    <script src="{{ asset('frontend/v2/assets/js/vanilla-tilt.min.js') }}"></script>
    <!-- wow -->
    <script src="{{ asset('frontend/v2/assets/js/wow.min.js') }}"></script>

    <script src="{{ asset('frontend/v2/assets/js/aos.js') }}"></script>

    <!-- main js -->
    <script src="{{ asset('frontend/v2/assets/js/main.js') }}"></script>

    <style>
        .preloader {
            position: fixed;
            left: 0; top: 0; width: 100vw; height: 100vh;
            background: #fff;
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: opacity 0.5s;
        }
        .preloader-center {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
        }
        .preloader.hide {
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.5s;
        }
        .diamond {
            opacity: 0.7;
            transform-origin: 50% 50%;
            animation: diamond-bounce 1.2s infinite;
        }
        .diamond1 {
            animation-delay: 0s;
        }
        .diamond2 {
            animation-delay: 0.2s;
        }
        .diamond3 {
            animation-delay: 0.4s;
        }
        @keyframes diamond-bounce {
            0% { transform: translateY(0) scale(1); opacity: 0.7; }
            20% { transform: translateY(-10px) scale(1.1); opacity: 1; }
            40% { transform: translateY(0) scale(1); opacity: 0.7; }
            60% { transform: translateY(10px) scale(0.95); opacity: 0.5; }
            80% { transform: translateY(0) scale(1); opacity: 0.7; }
            100% { transform: translateY(0) scale(1); opacity: 0.7; }
        }
    </style>
    <script>
        (function() {
            var hidePreloader = function() {
                var el = document.getElementById('modern-preloader');
                if (el) el.classList.add('hide');
            };
            if (document.readyState === 'interactive' || document.readyState === 'complete') {
                hidePreloader();
            } else {
                document.addEventListener('DOMContentLoaded', hidePreloader);
            }
            window.addEventListener('load', hidePreloader);
        })();
    </script>
    @stack('scripts')

</body>

</html>
