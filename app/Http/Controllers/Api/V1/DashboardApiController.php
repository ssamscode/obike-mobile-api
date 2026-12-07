<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Sepeda;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardApiController extends Controller
{
    use ApiResponse;

    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->role === 'mitra') {
            return $this->mitraSummary($user);
        }

        if ($user->role === 'admin') {
            return $this->adminSummary($user);
        }

        return $this->penyewaSummary($user);
    }

    private function penyewaSummary(User $user): JsonResponse
    {
        $bookings = Booking::with([
            'sepeda:id,kode_unit,nama_sepeda,jenis,tarif_per_jam,lokasi_rental,lokasi_parkir,latitude,longitude,foto_url,gambar_path,status',
            'pembayaran:id,booking_id,metode_pembayaran,payment_type,status_verifikasi,transaction_status',
        ])
            ->where('penyewa_id', $user->id)
            ->latest()
            ->get();

        $activeBooking = $bookings->first(fn (Booking $b) => ! in_array($b->status, Booking::INACTIVE_STATUSES, true));

        $totalSpent = (int) $bookings
            ->whereIn('status', [Booking::STATUS_DIKONFIRMASI, Booking::STATUS_SELESAI])
            ->sum(fn (Booking $b) => (int) ($b->total_biaya ?: $b->total_bayar));

        return $this->successResponse([
            'role' => 'penyewa',
            'kpi' => [
                'total_trips' => $bookings->count(),
                'completed_trips' => $bookings->where('status', Booking::STATUS_SELESAI)->count(),
                'active_bookings' => $bookings->where('status', Booking::STATUS_DIKONFIRMASI)->count(),
                'menunggu_pembayaran' => $bookings->where('status', Booking::STATUS_MENUNGGU_PEMBAYARAN)->count(),
                'menunggu_verifikasi' => $bookings->where('status', Booking::STATUS_MENUNGGU_VERIFIKASI)->count(),
                'menunggu_batal' => $bookings->where('status', Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN)->count(),
                'total_spent' => $totalSpent,
            ],
            'active_booking' => $activeBooking ? [
                'id' => $activeBooking->id,
                'kode_booking' => $activeBooking->kode_booking,
                'status' => $activeBooking->status,
                'waktu_mulai' => $activeBooking->waktu_mulai?->toIso8601String(),
                'waktu_selesai' => $activeBooking->waktu_selesai?->toIso8601String(),
                'waktu_mulai_formatted' => $activeBooking->waktu_mulai?->format('d M Y, H:i'),
                'waktu_selesai_formatted' => $activeBooking->waktu_selesai?->format('d M Y, H:i'),
                'durasi_jam' => (int) $activeBooking->durasi_jam,
                'total_biaya' => (int) ($activeBooking->total_biaya ?: $activeBooking->total_bayar),
                'sepeda' => $activeBooking->sepeda ? [
                    'id' => $activeBooking->sepeda->id,
                    'kode_unit' => $activeBooking->sepeda->kode_unit,
                    'nama_sepeda' => $activeBooking->sepeda->nama_sepeda,
                    'jenis' => $activeBooking->sepeda->jenis,
                    'lokasi_parkir' => $activeBooking->sepeda->lokasi_parkir,
                    'google_maps_url' => $activeBooking->sepeda->google_maps_url,
                    'image_url' => $activeBooking->sepeda->gambar_path
                        ? asset('storage/' . ltrim($activeBooking->sepeda->gambar_path, '/'))
                        : $activeBooking->sepeda->foto_url,
                ] : null,
                'pembayaran' => $activeBooking->pembayaran ? [
                    'metode_pembayaran' => $activeBooking->pembayaran->metode_pembayaran,
                    'payment_type' => $activeBooking->pembayaran->payment_type,
                    'status_verifikasi' => $activeBooking->pembayaran->status_verifikasi,
                    'transaction_status' => $activeBooking->pembayaran->transaction_status,
                ] : null,
            ] : null,
        ], 'Ringkasan dashboard penyewa berhasil diambil.');
    }

    private function mitraSummary(User $user): JsonResponse
    {
        $sepedas = Sepeda::where('mitra_id', $user->id)->get(['id', 'status']);
        $sepedaIds = $sepedas->pluck('id')->all();

        $bookings = Booking::with('pembayaran:id,booking_id,metode_pembayaran,payment_type,transaction_status,status_verifikasi')
            ->whereIn('sepeda_id', $sepedaIds)
            ->get();

        // Net earnings for Mitra = 85% rental subtotal (biaya_sewa), excluding 15% platform service_fee
        $paidBookings = $bookings->whereIn('status', [Booking::STATUS_DIKONFIRMASI, Booking::STATUS_SELESAI]);
        $netEarnings = (int) $paidBookings->sum('biaya_sewa');
        $grossRevenue = (int) $paidBookings->sum(fn (Booking $b) => (int) ($b->total_biaya ?: $b->total_bayar));

        $pendingVerifications = $bookings->where('status', Booking::STATUS_MENUNGGU_VERIFIKASI)->count();
        $pendingCancellations = $bookings->where('status', Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN)->count();
        $pendingCod = $bookings->filter(function (Booking $b): bool {
            return $b->status === Booking::STATUS_MENUNGGU_PEMBAYARAN
                && $b->pembayaran
                && ($b->pembayaran->payment_type === 'cod' || strtolower((string) $b->pembayaran->metode_pembayaran) === 'cod');
        })->count();

        return $this->successResponse([
            'role' => 'mitra',
            'kpi' => [
                'total_fleet' => $sepedas->count(),
                'available_bikes' => $sepedas->where('status', 'tersedia')->count(),
                'booked_bikes' => $sepedas->where('status', 'dibooking')->count(),
                'maintenance_bikes' => $sepedas->where('status', 'tidak_tersedia')->count(),
                'pending_cod_confirmations' => $pendingCod,
                'pending_verifications' => $pendingVerifications,
                'pending_cancellations' => $pendingCancellations,
                'pending_actions' => $pendingCod + $pendingVerifications + $pendingCancellations,
                'active_rentals' => $bookings->where('status', Booking::STATUS_DIKONFIRMASI)->count(),
                'completed_rentals' => $bookings->where('status', Booking::STATUS_SELESAI)->count(),
                'net_earnings' => $netEarnings,
                'gross_revenue' => $grossRevenue,
                'mitra_share_rate' => round(1 - Booking::SERVICE_FEE_RATE, 2),
            ],
        ], 'Ringkasan dashboard mitra berhasil diambil.');
    }

    private function adminSummary(User $user): JsonResponse
    {
        $paidBookings = Booking::whereIn('status', [Booking::STATUS_DIKONFIRMASI, Booking::STATUS_SELESAI]);

        return $this->successResponse([
            'role' => 'admin',
            'kpi' => [
                'total_users' => User::count(),
                'total_penyewa' => User::where('role', 'penyewa')->count(),
                'total_mitra' => User::where('role', 'mitra')->count(),
                'total_fleet' => Sepeda::count(),
                'available_bikes' => Sepeda::where('status', 'tersedia')->count(),
                'total_bookings' => Booking::count(),
                'platform_service_fee_revenue' => (int) (clone $paidBookings)->sum('service_fee'),
                'gross_transaction_volume' => (int) (clone $paidBookings)->sum('total_biaya'),
            ],
        ], 'Ringkasan dashboard admin berhasil diambil.');
    }
}
