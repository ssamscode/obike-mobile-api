<?php

namespace App\Http\Middleware;

use App\Models\Booking;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => fn () => $request->user()?->only([
                    'id',
                    'name',
                    'email',
                    'no_hp',
                    'role',
                    'is_active',
                    'is_verified_mitra',
                    'nama_rental',
                    'alamat_lokasi',
                    'alamat_mitra',
                    'latitude',
                    'longitude',
                    'google_maps_url',
                    'rekening_mitra',
                    'avatar_url',
                ]),
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'reset_link_preview' => fn () => $request->session()->get('reset_link_preview'),
            ],
            'nav' => fn () => [
                'pending_bookings_count' => $request->user()?->role === 'penyewa'
                    ? Booking::where('penyewa_id', $request->user()->id)
                        ->where('status', Booking::STATUS_MENUNGGU_PEMBAYARAN)
                        ->count()
                    : 0,
            ],
            'midtrans' => fn () => [
                'client_key' => config('midtrans.client_key'),
                'is_production' => (bool) config('midtrans.is_production', false),
                'snap_url' => config('midtrans.is_production', false)
                    ? 'https://app.midtrans.com/snap/snap.js'
                    : 'https://app.sandbox.midtrans.com/snap/snap.js',
            ],
        ];
    }
}
