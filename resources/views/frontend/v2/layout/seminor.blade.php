@extends('frontend.v2.app')
@section('title')
    {{ $pageTitle }}
@endsection
@section('content')
    <!-- ==================== Breadcrumb Start Here ==================== -->
    <section class="breadcrumb py-120 bg-main-25 position-relative z-1 overflow-hidden mb-0">
        <img src="{{ asset('frontend/v2/assets/images/shapes/shape1.png') }}" alt="" class="shape one animation-rotation d-md-block d-none">
        <img src="{{ asset('frontend/v2/assets/images/shapes/shape2.png') }}" alt="" class="shape two animation-scalation d-md-block d-none">
        <img src="{{ asset('frontend/v2/assets/images/shapes/shape3.png') }}" alt="" class="shape eight animation-walking d-md-block d-none">
        <img src="{{ asset('frontend/v2/assets/images/shapes/shape5.png') }}" alt="" class="shape six animation-walking d-md-block d-none">
        <img src="{{ asset('frontend/v2/assets/images/shapes/shape4.png') }}" alt="" class="shape four animation-scalation">
        <img src="{{ asset('frontend/v2/assets/images/shapes/shape4.png') }}" alt="" class="shape nine animation-scalation">

        <div class="container">
            <div class="row justify-content-center">
                <div class="col-lg-8">
                    <div class="breadcrumb__wrapper">
                        <h1 class="breadcrumb__title display-4 fw-semibold text-center"> সেমিনার</h1>
                        <ul class="breadcrumb__list d-flex align-items-center justify-content-center gap-4">
                            <li class="breadcrumb__item">
                                <a href="{{ route('frontend.home') }}"
                                    class="breadcrumb__link text-neutral-500 hover-text-main-600 fw-medium">
                                    <i class="text-lg d-inline-flex ph-bold ph-house"></i> হোম</a>
                            </li>
                            <li class="breadcrumb__item">
                                <i class="text-neutral-500 d-flex ph-bold ph-caret-right"></i>
                            </li>
                            <li class="breadcrumb__item">
                                <a href="course.html"
                                    class="breadcrumb__link text-neutral-500 hover-text-main-600 fw-medium"> </a>
                            </li>
                            <li class="breadcrumb__item d-none">
                                <i class="text-neutral-500 d-flex ph-bold ph-caret-right"></i>
                            </li>
                            <li class="breadcrumb__item">
                                <span class="text-main-two-600"> সেমিনার </span>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    </section>
    <!-- ==================== Breadcrumb End Here ==================== -->

    <!-- ============================== Tutor Section Start ============================== -->
    <section class="course-list-view py-120 bg-white">
        <div class="container">
           
            <div class="row gy-4">
                @foreach ($seminor as $item)
                <div class="col-xl-4 col-sm-6">
                    <div class="scale-hover-item bg-main-25 rounded-16 p-12 h-100 border border-neutral-30">
                        <div class="course-item__thumb rounded-12 overflow-hidden position-relative">
                            <a href="{{ route('frontend.seminors.reg', $item->id) }}" class="w-100 h-100" tabindex="0">
                                <img src="{{ storage_asset($item->image) }}" alt="Course Image"
                                    class="scale-hover-item__img rounded-12 cover-img transition-2">
                            </a>
                            <div
                                class="position-absolute inset-inline-end-0 inset-block-end-0 me-16 mb-16 py-12 px-24 rounded-8 bg-main-two-600 text-white fw-medium">
                                <h3 class="mb-0 text-white fw-medium"> {{ \Carbon\Carbon::parse($item->date)->format('d') }}</h3>
                                {{ \Carbon\Carbon::parse($item->date)->format('M') }}
                            </div>
                            <div
                                class="bg-success-600 rounded-8 px-24 py-12 text-white position-absolute inset-block-start-0 inset-inline-start-0 mt-20 ms-20 z-1">
                                {{ \Carbon\Carbon::parse($item->time)->format('h:s A') }}
                            </div>
                        </div>
                        <div class="pt-32 pb-24 px-16 position-relative">
                            <h4 class="mb-28">
                                <a href="{{ route('frontend.seminors.reg', $item->id) }}" class="link text-line-2" tabindex="0">{{$item->title}}</a>
                            </h4>
                            <div class="flex-align gap-8">
                                <span class="text-neutral-500 text-2xl d-flex"><i
                                        class="ph-bold ph-map-pin-line"></i></span>
                                <p class="text-neutral-500 text-lg">{{$item->address}}</p>
                            </div>
                            <div class="flex-between gap-8 pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                                <h4 class="text-main-two-600 mb-0">
                                    {{-- @if ($item->type == 0)
                                        অফলাইন
                                    @else
                                      অনলাইন
                                    @endif --}}
                                    ফ্রি
                                </h4>
                                <a href="{{ route('frontend.seminors.reg', $item->id) }}"
                                    class="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
                                    tabindex="0">
                                    জয়েন করুন
                                    <i class="ph ph-arrow-right"></i>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
                  @endforeach
            </div>

          
        </div>
    </section>
    <!-- ============================== Tutor Section End ============================== -->
@endsection
