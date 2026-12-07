<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Sepeda;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MitraDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $mitra = $request->user();

        $sepedas = Sepeda::where('mitra_id', $mitra->id)
            ->latest()
            ->get()
            ->map(fn (Sepeda $sepeda) => [
                'id' => $sepeda->id,
                'kode_unit' => $sepeda->kode_unit,
                'nama_sepeda' => $sepeda->nama_sepeda,
                'jenis' => $sepeda->jenis,
                'merk' => $sepeda->merk,
                'spesifikasi' => $sepeda->spesifikasi,
                'spesifikasi_detail' => $sepeda->spesifikasi_detail ?? [],
                'deskripsi' => $sepeda->deskripsi,
                'tarif_per_jam' => (int) $sepeda->tarif_per_jam,
                'min_durasi_jam' => (int) ($sepeda->min_durasi_jam ?? 1),
                'max_durasi_jam' => (int) ($sepeda->max_durasi_jam ?? 72),
                'lokasi_rental' => $sepeda->lokasi_rental,
                'lokasi_parkir' => $sepeda->lokasi_parkir,
                'alamat_lengkap' => $sepeda->alamat_lengkap,
                'latitude' => $sepeda->latitude,
                'longitude' => $sepeda->longitude,
                'google_maps_url' => $sepeda->google_maps_url,
                'foto_url' => $sepeda->display_foto_url,
                'status' => $sepeda->status,
                'status_label' => $sepeda->status_label,
            ]);

        $sepedaIds = $sepedas->pluck('id')->all();

        $bookings = Booking::with([
            'sepeda:id,kode_unit,nama_sepeda,jenis',
            'penyewa:id,name,email,no_hp',
            'pembayaran',
        ])
            ->whereIn('sepeda_id', $sepedaIds)
            ->latest()
            ->get();

        // Pendapatan bersih mitra: hanya subtotal sewa (biaya_sewa), tidak termasuk biaya layanan 15% platform
        $netEarnings = (int) $bookings
            ->whereIn('status', [Booking::STATUS_DIKONFIRMASI, Booking::STATUS_SELESAI])
            ->sum('biaya_sewa');

        $stats = [
            'total_unit' => $sepedas->count(),
            'tersedia' => $sepedas->where('status', 'tersedia')->count(),
            'dibooking' => $sepedas->where('status', 'dibooking')->count(),
            'maintenance' => $sepedas->where('status', 'tidak_tersedia')->count(),
            'menunggu_verifikasi' => $bookings->where('status', Booking::STATUS_MENUNGGU_VERIFIKASI)->count(),
            'menunggu_batal' => $bookings->where('status', Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN)->count(),
            'pendapatan_bersih' => $netEarnings,
        ];

        $incomingBookings = $bookings->map(fn (Booking $booking) => [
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
            'waktu_pengajuan_batal_formatted' => $booking->waktu_pengajuan_batal?->format('d M Y, H:i'),
            'catatan_respon_batal' => $booking->catatan_respon_batal,
            'sepeda' => $booking->sepeda ? [
                'id' => $booking->sepeda->id,
                'kode_unit' => $booking->sepeda->kode_unit,
                'nama_sepeda' => $booking->sepeda->nama_sepeda,
            ] : null,
            'penyewa' => $booking->penyewa ? [
                'name' => $booking->penyewa->name,
                'email' => $booking->penyewa->email,
                'no_hp' => $booking->penyewa->no_hp,
            ] : null,
            'pembayaran' => $booking->pembayaran ? [
                'id' => $booking->pembayaran->id,
                'metode_pembayaran' => $booking->pembayaran->metode_pembayaran,
                'payment_type' => $booking->pembayaran->payment_type,
                'transaction_status' => $booking->pembayaran->transaction_status,
                'bukti_url' => $booking->pembayaran->bukti_url,
                'nominal' => (int) $booking->pembayaran->nominal,
                'status_verifikasi' => $booking->pembayaran->status_verifikasi,
                'alasan_penolakan' => $booking->pembayaran->alasan_penolakan,
                'catatan_pelanggan' => $booking->pembayaran->catatan_pelanggan,
                'waktu_upload_formatted' => $booking->pembayaran->waktu_upload?->format('d M Y, H:i'),
            ] : null,
        ])->values();

        return Inertia::render('Dashboard/Mitra', [
            'stats' => $stats,
            'sepedas' => $sepedas,
            'incomingBookings' => $incomingBookings,
            'jenisOptions' => Sepeda::JENIS_OPTIONS,
        ]);
    }
}
