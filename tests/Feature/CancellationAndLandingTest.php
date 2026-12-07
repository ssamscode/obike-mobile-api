<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Pembayaran;
use App\Models\Sepeda;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CancellationAndLandingTest extends TestCase
{
    use RefreshDatabase;

    private function createMitraAndBike(): array
    {
        $mitra = User::create([
            'name' => 'Mitra VeloHub',
            'email' => 'mitra-cancel@obike.test',
            'password' => 'password123',
            'role' => 'mitra',
            'nama_rental' => 'VeloHub Rental',
            'alamat_lokasi' => 'Jl. Sudirman No. 10',
            'is_active' => true,
        ]);

        $sepeda = Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-CNL-01',
            'nama_sepeda' => 'Polygon Urban Cancel Test',
            'jenis' => 'City Bike',
            'merk' => 'Polygon',
            'tarif_per_jam' => 20000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'Gerbang Utama',
            'status' => 'tersedia',
        ]);

        return [$mitra, $sepeda];
    }

    private function createPenyewa(): User
    {
        return User::create([
            'name' => 'Penyewa Uji',
            'email' => 'penyewa-cancel@obike.test',
            'password' => 'password123',
            'role' => 'penyewa',
            'is_active' => true,
        ]);
    }

    public function test_landing_page_displays_live_featured_bikes_from_database(): void
    {
        [, $sepeda] = $this->createMitraAndBike();

        $response = $this->get('/');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Home')
            ->has('featuredBikes', 1)
            ->where('featuredBikes.0.id', $sepeda->id)
            ->where('featuredBikes.0.nama_sepeda', 'Polygon Urban Cancel Test')
            ->where('featuredBikes.0.available', true)
        );
    }

    public function test_guest_intended_booking_url_is_preserved_after_login(): void
    {
        [, $sepeda] = $this->createMitraAndBike();
        $penyewa = $this->createPenyewa();

        $intendedPath = "/booking/create?sepeda_id={$sepeda->id}";

        $this->get($intendedPath)->assertRedirect('/login');

        $loginResponse = $this->post('/login', [
            'email' => $penyewa->email,
            'password' => 'password123',
        ]);

        $loginResponse->assertRedirect($intendedPath);
    }

    public function test_unpaid_booking_can_be_cancelled_instantly_and_frees_bike(): void
    {
        [, $sepeda] = $this->createMitraAndBike();
        $penyewa = $this->createPenyewa();

        $sepeda->update(['status' => 'dibooking']);

        $start = now()->addHours(2);
        $end = now()->addHours(4);

        $booking = Booking::create([
            'kode_booking' => 'OBK-INST-001',
            'penyewa_id' => $penyewa->id,
            'sepeda_id' => $sepeda->id,
            'tanggal_sewa' => $start->toDateString(),
            'jam_mulai' => $start->format('H:i:s'),
            'jam_selesai' => $end->format('H:i:s'),
            'waktu_mulai' => $start,
            'waktu_selesai' => $end,
            'durasi_jam' => 2,
            'biaya_sewa' => 40000,
            'service_fee' => 6000,
            'total_biaya' => 46000,
            'total_bayar' => 46000,
            'status' => Booking::STATUS_MENUNGGU_PEMBAYARAN,
        ]);

        $response = $this->actingAs($penyewa)->post("/booking/{$booking->id}/cancel", [
            'alasan_pembatalan' => 'Berubah rencana',
        ]);

        $response->assertRedirect();
        $booking->refresh();
        $sepeda->refresh();

        $this->assertSame(Booking::STATUS_DIBATALKAN, $booking->status);
        $this->assertSame('pelanggan', $booking->dibatalkan_oleh);
        $this->assertSame('Berubah rencana', $booking->alasan_pembatalan);
        $this->assertSame('tersedia', $sepeda->status);
    }

    public function test_paid_booking_cancellation_requires_reason_and_mitra_approval_or_rejection(): void
    {
        [$mitra, $sepeda] = $this->createMitraAndBike();
        $penyewa = $this->createPenyewa();

        $sepeda->update(['status' => 'dibooking']);

        $start = now()->addHours(3);
        $end = now()->addHours(5);

        $booking = Booking::create([
            'kode_booking' => 'OBK-PAID-001',
            'penyewa_id' => $penyewa->id,
            'sepeda_id' => $sepeda->id,
            'tanggal_sewa' => $start->toDateString(),
            'jam_mulai' => $start->format('H:i:s'),
            'jam_selesai' => $end->format('H:i:s'),
            'waktu_mulai' => $start,
            'waktu_selesai' => $end,
            'durasi_jam' => 2,
            'biaya_sewa' => 40000,
            'service_fee' => 6000,
            'total_biaya' => 46000,
            'total_bayar' => 46000,
            'status' => Booking::STATUS_DIKONFIRMASI,
        ]);

        $pembayaran = Pembayaran::create([
            'booking_id' => $booking->id,
            'user_id' => $penyewa->id,
            'metode_pembayaran' => 'Midtrans (qris)',
            'nominal' => 46000,
            'status_verifikasi' => Pembayaran::STATUS_VALID,
            'transaction_status' => 'settlement',
        ]);

        // Missing reason should fail validation
        $this->actingAs($penyewa)
            ->post("/booking/{$booking->id}/cancel", ['alasan_pembatalan' => ''])
            ->assertSessionHasErrors('alasan_pembatalan');

        // Valid request moves to Menunggu Konfirmasi Pembatalan
        $this->actingAs($penyewa)
            ->post("/booking/{$booking->id}/cancel", [
                'alasan_pembatalan' => 'Hujan deras di lokasi pengambilan',
            ])
            ->assertRedirect();

        $booking->refresh();
        $this->assertSame(Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN, $booking->status);
        $this->assertSame(Booking::STATUS_DIKONFIRMASI, $booking->status_sebelum_batal);

        // Mitra rejects cancellation -> restores Dikonfirmasi
        $this->actingAs($mitra)
            ->post("/booking/{$booking->id}/cancel/respond", [
                'action' => 'reject',
                'catatan_respon_batal' => 'Unit sudah disiapkan di titik jemput.',
            ])
            ->assertRedirect();

        $booking->refresh();
        $this->assertSame(Booking::STATUS_DIKONFIRMASI, $booking->status);
        $this->assertSame('Unit sudah disiapkan di titik jemput.', $booking->catatan_respon_batal);

        // Customer requests again -> Mitra approves & refunds
        $this->actingAs($penyewa)
            ->post("/booking/{$booking->id}/cancel", [
                'alasan_pembatalan' => 'Keperluan mendadak keluarga',
            ])
            ->assertRedirect();

        $this->actingAs($mitra)
            ->post("/booking/{$booking->id}/cancel/respond", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $booking->refresh();
        $sepeda->refresh();
        $pembayaran->refresh();

        $this->assertSame(Booking::STATUS_DIBATALKAN, $booking->status);
        $this->assertSame('tersedia', $sepeda->status);
        $this->assertSame(Pembayaran::STATUS_DITOLAK, $pembayaran->status_verifikasi);
        $this->assertSame('refunded', $pembayaran->transaction_status);
    }
}
