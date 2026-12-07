<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PenyewaDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $bookings = Booking::with([
            'sepeda:id,kode_unit,nama_sepeda,jenis,tarif_per_jam,lokasi_rental,foto_url,gambar_path,status',
            'pembayaran:id,booking_id,metode_pembayaran,status_verifikasi,alasan_penolakan,waktu_upload',
        ])
            ->where('penyewa_id', $user->id)
            ->latest()
            ->get();

        $stats = [
            'aktif' => $bookings->where('status', Booking::STATUS_DIKONFIRMASI)->count(),
            'menunggu_pembayaran' => $bookings->where('status', Booking::STATUS_MENUNGGU_PEMBAYARAN)->count(),
            'menunggu_verifikasi' => $bookings->where('status', Booking::STATUS_MENUNGGU_VERIFIKASI)->count(),
            'selesai' => $bookings->where('status', Booking::STATUS_SELESAI)->count(),
        ];

        $formattedBookings = $bookings->map(fn (Booking $booking) => [
            'id' => $booking->id,
            'kode_booking' => $booking->kode_booking,
            'status' => $booking->status,
            'waktu_mulai_formatted' => $booking->waktu_mulai?->format('d M Y, H:i'),
            'waktu_selesai_formatted' => $booking->waktu_selesai?->format('d M Y, H:i'),
            'durasi_jam' => $booking->durasi_jam,
            'biaya_sewa' => (int) $booking->biaya_sewa,
            'service_fee' => (int) $booking->service_fee,
            'total_biaya' => (int) ($booking->total_biaya ?: $booking->total_bayar),
            'alasan_pembatalan' => $booking->alasan_pembatalan,
            'catatan_respon_batal' => $booking->catatan_respon_batal,
            'sepeda' => $booking->sepeda ? [
                'id' => $booking->sepeda->id,
                'kode_unit' => $booking->sepeda->kode_unit,
                'nama_sepeda' => $booking->sepeda->nama_sepeda,
                'jenis' => $booking->sepeda->jenis,
                'lokasi_rental' => $booking->sepeda->lokasi_rental,
                'foto_url' => $booking->sepeda->display_foto_url,
            ] : null,
            'pembayaran' => $booking->pembayaran ? [
                'status_verifikasi' => $booking->pembayaran->status_verifikasi,
                'alasan_penolakan' => $booking->pembayaran->alasan_penolakan,
                'metode_pembayaran' => $booking->pembayaran->metode_pembayaran,
            ] : null,
        ])->values();

        $ongoingBookings = $formattedBookings
            ->filter(fn (array $b) => in_array($b['status'], [
                Booking::STATUS_MENUNGGU_PEMBAYARAN,
                Booking::STATUS_MENUNGGU_VERIFIKASI,
                Booking::STATUS_DIKONFIRMASI,
                Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN,
            ], true))
            ->take(3)
            ->values();

        return Inertia::render('Dashboard/Penyewa', [
            'stats' => $stats,
            'ongoingBookings' => $ongoingBookings,
            'bookings' => $formattedBookings,
        ]);
    }
}
