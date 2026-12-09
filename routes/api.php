<?php

use App\Http\Controllers\Api\V1\AuthApiController;
use App\Http\Controllers\Api\V1\BookingApiController;
use App\Http\Controllers\Api\V1\DashboardApiController;
use App\Http\Controllers\Api\V1\SepedaApiController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\MidtransController;
use Illuminate\Support\Facades\Route;

Route::post('/midtrans/notification', [MidtransController::class, 'notification'])
    ->name('midtrans.notification');

Route::prefix('v1')->name('api.v1.')->group(function () {
    // Public mobile standard pages
    Route::get('/splash-config', [AuthApiController::class, 'splashConfig'])->name('splash-config');
    Route::get('/about-developer', [AuthApiController::class, 'aboutDeveloper'])->name('about-developer');
    Route::get('/media/{path}', [MediaController::class, 'show'])->where('path', '.*')->name('media.show');

    // Public catalog endpoints
    Route::get('/sepeda', [SepedaApiController::class, 'index'])->name('sepeda.index');
    Route::get('/sepeda/{id}', [SepedaApiController::class, 'show'])->whereNumber('id')->name('sepeda.show');

    // Auth endpoints
    Route::prefix('auth')->name('auth.')->group(function () {
        Route::post('/register', [AuthApiController::class, 'register'])->name('register');
        Route::post('/login', [AuthApiController::class, 'login'])->name('login');
        Route::post('/forgot-password', [AuthApiController::class, 'forgotPassword'])->name('forgot-password');

        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [AuthApiController::class, 'me'])->name('me');
            Route::post('/update-profile', [AuthApiController::class, 'updateProfile'])->name('update-profile');
            Route::post('/logout', [AuthApiController::class, 'logout'])->name('logout');
        });
    });

    // Authenticated mobile endpoints
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/dashboard/summary', [DashboardApiController::class, 'summary'])->name('dashboard.summary');

        // Bookings (role-scoped read)
        Route::get('/bookings', [BookingApiController::class, 'index'])->name('bookings.index');
        Route::get('/bookings/{id}', [BookingApiController::class, 'show'])->whereNumber('id')->name('bookings.show');

        // Penyewa booking & payment actions
        Route::middleware('role:penyewa')->group(function () {
            Route::post('/bookings', [BookingApiController::class, 'store'])->name('bookings.store');
            Route::post('/bookings/{id}/pay/midtrans', [BookingApiController::class, 'payMidtrans'])->whereNumber('id')->name('bookings.pay.midtrans');
            Route::post('/bookings/{id}/pay/cod', [BookingApiController::class, 'payCod'])->whereNumber('id')->name('bookings.pay.cod');
            Route::post('/bookings/{id}/cancel', [BookingApiController::class, 'cancel'])->whereNumber('id')->name('bookings.cancel');
        });

        // Mitra fleet & booking management
        Route::prefix('mitra')->name('mitra.')->middleware('role:mitra')->group(function () {
            Route::get('/sepeda', [SepedaApiController::class, 'mitraIndex'])->name('sepeda.index');
            Route::post('/sepeda', [SepedaApiController::class, 'store'])->name('sepeda.store');
            Route::post('/sepeda/{id}', [SepedaApiController::class, 'update'])->whereNumber('id')->name('sepeda.update.post');
            Route::put('/sepeda/{id}', [SepedaApiController::class, 'update'])->whereNumber('id')->name('sepeda.update');
            Route::delete('/sepeda/{id}', [SepedaApiController::class, 'destroy'])->whereNumber('id')->name('sepeda.destroy');

            Route::post('/bookings/{id}/cod-confirm', [BookingApiController::class, 'codConfirm'])->whereNumber('id')->name('bookings.cod-confirm');
            Route::post('/bookings/{id}/cancel-respond', [BookingApiController::class, 'cancelRespond'])->whereNumber('id')->name('bookings.cancel-respond');
            Route::post('/bookings/{id}/complete', [BookingApiController::class, 'complete'])->whereNumber('id')->name('bookings.complete');
        });
    });
    Route::get('/v1/media/{path}', function (string $path) {
        $cleanPath = ltrim(preg_replace('#^storage/#', '', $path), '/');
        $fullPath = storage_path('app/public/' . $cleanPath);

        if (!file_exists($fullPath)) {
            $fullPath = storage_path('app/' . $cleanPath);
        }

        abort_unless(file_exists($fullPath), 404);
        return response()->file($fullPath);
    })->where('path', '.*');
});
