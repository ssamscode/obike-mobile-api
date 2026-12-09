<?php

use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\KatalogController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\MidtransController;
use App\Http\Controllers\MitraDashboardController;
use App\Http\Controllers\MitraSepedaController;
use App\Http\Controllers\PembayaranController;
use App\Http\Controllers\PenyewaDashboardController;
use App\Http\Controllers\ProfileAvatarController;
use App\Http\Controllers\ProfileController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
Route::post('/register', [AuthController::class, 'register'])->name('register.process');

// Rute Guest (belum login)
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'create'])->name('login');
    Route::post('/login', [AuthController::class, 'store'])->name('login.store');
    Route::get('/forgot-password', [PasswordResetLinkController::class, 'create'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetLinkController::class, 'store'])->name('password.email');
    Route::get('/reset-password/{token}', [NewPasswordController::class, 'create'])->name('password.reset');
    Route::post('/reset-password', [NewPasswordController::class, 'store'])->name('password.store');
});

// Rute Terautentikasi (wajib login)
Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'destroy'])->name('logout');

    Route::get('/dashboard', [AuthController::class, 'redirectDashboard'])->name('dashboard');

    Route::middleware('role:penyewa')->group(function () {
        Route::get('/penyewa/dashboard', [PenyewaDashboardController::class, 'index'])->name('penyewa.dashboard');
        Route::get('/pelanggan/dashboard', fn() => redirect()->route('penyewa.dashboard'))->name('pelanggan.dashboard');
    });

    Route::middleware('role:mitra')->group(function () {
        Route::get('/mitra/dashboard', [MitraDashboardController::class, 'index'])->name('mitra.dashboard');
        Route::post('/mitra/sepeda', [MitraSepedaController::class, 'store'])->name('mitra.sepeda.store');
        Route::post('/mitra/sepeda/{sepeda}', [MitraSepedaController::class, 'update'])->name('mitra.sepeda.update');
        Route::delete('/mitra/sepeda/{sepeda}', [MitraSepedaController::class, 'destroy'])->name('mitra.sepeda.destroy');
    });

    Route::middleware('role:admin')->group(function () {
        Route::get('/admin/dashboard', [AdminDashboardController::class, 'index'])->name('admin.dashboard');
        Route::patch('/admin/users/{user}/toggle-active', [AdminDashboardController::class, 'toggleUserActive'])->name('admin.users.toggle-active');
        Route::patch('/admin/users/{user}/toggle-verify-mitra', [AdminDashboardController::class, 'toggleVerifyMitra'])->name('admin.users.toggle-verify-mitra');
        Route::delete('/admin/users/{user}', [AdminDashboardController::class, 'destroyUser'])->name('admin.users.destroy');
        Route::patch('/admin/sepeda/{sepeda}/status', [AdminDashboardController::class, 'updateSepedaStatus'])->name('admin.sepeda.status');
    });

    Route::get('/katalog', [KatalogController::class, 'index'])->name('katalog.index');
    Route::get('/katalog/{sepeda}', [KatalogController::class, 'show'])->name('katalog.show');

    Route::get('/booking', [BookingController::class, 'index'])->name('booking.index');
    Route::get('/booking/create/{sepeda?}', [BookingController::class, 'create'])->name('booking.create');
    Route::post('/booking', [BookingController::class, 'store'])->name('booking.store');
    Route::get('/booking/{booking}', [BookingController::class, 'show'])->name('booking.show');

    // SB-06: Unggah Bukti Pembayaran (Penyewa), Midtrans Snap, COD, Pembatalan Dua Jalur, & Verifikasi
    Route::post('/booking/{booking}/pembayaran', [PembayaranController::class, 'store'])->name('pembayaran.store');
    Route::post('/booking/{booking}/pembayaran/proof', [PembayaranController::class, 'attachProof'])->name('pembayaran.proof');
    Route::post('/booking/{booking}/cod', [PembayaranController::class, 'selectCod'])->name('pembayaran.cod.select');
    Route::post('/booking/{booking}/cod/confirm', [PembayaranController::class, 'confirmCod'])->name('pembayaran.cod.confirm');
    Route::post('/booking/{booking}/midtrans/token', [MidtransController::class, 'token'])->name('midtrans.token');
    Route::post('/booking/{booking}/midtrans/sync', [MidtransController::class, 'sync'])->name('midtrans.sync');
    Route::post('/booking/{booking}/cancel', [BookingController::class, 'cancel'])->name('booking.cancel');
    Route::post('/booking/{booking}/cancel/respond', [BookingController::class, 'respondCancellation'])->name('booking.cancel.respond');
    Route::post('/pembayaran/{pembayaran}/verify', [PembayaranController::class, 'verify'])->name('pembayaran.verify');
    Route::post('/booking/{booking}/complete', [BookingController::class, 'complete'])->name('booking.complete');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password.update');
    Route::post('/profile/password/reset-link', [ProfileController::class, 'sendPasswordResetLink'])->name('profile.password.reset-link');

    Route::post('/profile/avatar', [ProfileAvatarController::class, 'update'])->name('profile.avatar.update');
    Route::delete('/profile/avatar', [ProfileAvatarController::class, 'destroy'])->name('profile.avatar.destroy');
});

// Fallback penyaji file gambar storage untuk PHP built-in server (Windows)
Route::get('/storage/{path}', [MediaController::class, 'show'])
    ->where('path', '.*')
    ->name('storage.media');
