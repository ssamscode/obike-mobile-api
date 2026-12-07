<?php

namespace Tests\Feature\Api\V1;

use App\Models\Booking;
use App\Models\Pembayaran;
use App\Models\Sepeda;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Stage2MobileApiTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role) . ' User',
            'email' => $email,
            'password' => Hash::make('Secret123!'),
            'no_hp' => '+6281234567890',
            'role' => $role,
            'is_active' => true,
            'nama_rental' => $role === 'mitra' ? 'Mitra Bike Hub' : null,
            'alamat_mitra' => $role === 'mitra' ? 'Jl. Malioboro No. 1' : null,
            'latitude' => $role === 'mitra' ? -7.7928 : null,
            'longitude' => $role === 'mitra' ? 110.3658 : null,
        ]);
    }

    public function test_public_catalog_filters_and_detail_with_booked_slots(): void
    {
        $mitra = $this->createUser('mitra', 'mitra.cat@example.com');
        $penyewa = $this->createUser('penyewa', 'penyewa.cat@example.com');

        $sepeda1 = Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-CITY1',
            'nama_sepeda' => 'Polygon Sierra City',
            'jenis' => 'City Bike',
            'merk' => 'Polygon',
            'tarif_per_jam' => 20000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'Stasiun Tugu',
            'lokasi_parkir' => 'Parkir Timur Tugu',
            'latitude' => -7.7892,
            'longitude' => 110.3635,
            'status' => 'tersedia',
        ]);

        Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-MTB1',
            'nama_sepeda' => 'Thrill Ricochet',
            'jenis' => 'Mountain Bike (MTB)',
            'merk' => 'Thrill',
            'tarif_per_jam' => 30000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'Kaliurang',
            'lokasi_parkir' => 'Parkir Kaliurang',
            'status' => 'tidak_tersedia',
        ]);

        Booking::create([
            'kode_booking' => 'OBK-20261208-SLOT1',
            'penyewa_id' => $penyewa->id,
            'sepeda_id' => $sepeda1->id,
            'tanggal_sewa' => now()->addDay()->toDateString(),
            'jam_mulai' => '09:00:00',
            'jam_selesai' => '11:00:00',
            'waktu_mulai' => now()->addDay()->setTime(9, 0),
            'waktu_selesai' => now()->addDay()->setTime(11, 0),
            'durasi_jam' => 2,
            'biaya_sewa' => 40000,
            'service_fee' => 6000,
            'total_biaya' => 46000,
            'total_bayar' => 46000,
            'status' => Booking::STATUS_DIKONFIRMASI,
        ]);

        $listResponse = $this->getJson('/api/v1/sepeda?search=Polygon&jenis=City+Bike&status=tersedia&mitra_id=' . $mitra->id);
        $listResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.kode_unit', 'OBK-CITY1')
            ->assertJsonPath('data.items.0.mitra.nama_rental', 'Mitra Bike Hub');

        $detailResponse = $this->getJson("/api/v1/sepeda/{$sepeda1->id}");
        $detailResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.sepeda.id', $sepeda1->id)
            ->assertJsonCount(1, 'data.booked_slots')
            ->assertJsonPath('data.service_fee_rate', 0.15);
    }

    public function test_mitra_fleet_crud_and_active_booking_delete_guard(): void
    {
        Storage::fake('public');
        $mitra = $this->createUser('mitra', 'mitra.crud@example.com');
        $penyewa = $this->createUser('penyewa', 'penyewa.crud@example.com');
        $mitraToken = $mitra->createToken('mitra-android')->plainTextToken;

        // CREATE
        $createResponse = $this->withToken($mitraToken)->post('/api/v1/mitra/sepeda', [
            'nama_sepeda' => 'United E-Bike',
            'jenis' => 'Sepeda Listrik',
            'merk' => 'United',
            'frame' => 'Alloy 6061',
            'kapasitas_baterai' => '48V 12Ah',
            'tarif_per_jam' => 25000,
            'lokasi_parkir' => 'Alun-Alun Utara',
            'latitude' => -7.8032,
            'longitude' => 110.3649,
            'gambar' => UploadedFile::fake()->create('ebike.png', 120, 'image/png'),
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.sepeda.nama_sepeda', 'United E-Bike')
            ->assertJsonPath('data.sepeda.status', 'tersedia');

        $sepedaId = $createResponse->json('data.sepeda.id');
        $this->assertStringStartsWith('OBK-', $createResponse->json('data.sepeda.kode_unit'));

        // READ own fleet
        $this->withToken($mitraToken)
            ->getJson('/api/v1/mitra/sepeda')
            ->assertOk()
            ->assertJsonCount(1, 'data.items');

        // UPDATE via PUT
        $this->withToken($mitraToken)
            ->putJson("/api/v1/mitra/sepeda/{$sepedaId}", [
                'tarif_per_jam' => 30000,
                'status' => 'tidak_tersedia',
            ])
            ->assertOk()
            ->assertJsonPath('data.sepeda.tarif_per_jam', 30000)
            ->assertJsonPath('data.sepeda.status', 'tidak_tersedia');

        // Block DELETE when active booking exists
        Booking::create([
            'kode_booking' => 'OBK-20261208-ACTV1',
            'penyewa_id' => $penyewa->id,
            'sepeda_id' => $sepedaId,
            'tanggal_sewa' => now()->addDay()->toDateString(),
            'jam_mulai' => '10:00:00',
            'jam_selesai' => '12:00:00',
            'waktu_mulai' => now()->addDay()->setTime(10, 0),
            'waktu_selesai' => now()->addDay()->setTime(12, 0),
            'durasi_jam' => 2,
            'biaya_sewa' => 60000,
            'service_fee' => 9000,
            'total_biaya' => 69000,
            'total_bayar' => 69000,
            'status' => Booking::STATUS_DIKONFIRMASI,
        ]);

        $this->withToken($mitraToken)
            ->deleteJson("/api/v1/mitra/sepeda/{$sepedaId}")
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        // Complete booking then DELETE succeeds
        Booking::where('sepeda_id', $sepedaId)->update(['status' => Booking::STATUS_SELESAI]);

        $this->withToken($mitraToken)
            ->deleteJson("/api/v1/mitra/sepeda/{$sepedaId}")
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_booking_creation_pricing_cod_confirm_complete_and_dashboard_summary(): void
    {
        $mitra = $this->createUser('mitra', 'mitra.flow@example.com');
        $penyewa = $this->createUser('penyewa', 'penyewa.flow@example.com');

        $sepeda = Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-FLOW1',
            'nama_sepeda' => 'Brompton Folding',
            'jenis' => 'Sepeda Lipat',
            'merk' => 'Brompton',
            'tarif_per_jam' => 20000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'Tugu Jogja',
            'lokasi_parkir' => 'Area Tugu',
            'latitude' => -7.7829,
            'longitude' => 110.3671,
            'status' => 'tersedia',
        ]);

        $penyewaToken = $penyewa->createToken('penyewa-android')->plainTextToken;
        $mitraToken = $mitra->createToken('mitra-android')->plainTextToken;

        $start = now()->addHours(2)->startOfHour();
        $end = (clone $start)->addHours(3);

        // Create booking (3 hours * 20,000 = 60,000; 15% service_fee = 9,000; total = 69,000)
        $bookResponse = $this->withToken($penyewaToken)->postJson('/api/v1/bookings', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => $start->toIso8601String(),
            'waktu_selesai' => $end->toIso8601String(),
            'catatan' => 'Bawa helm ukuran M',
        ]);

        $bookResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.booking.biaya_sewa', 60000)
            ->assertJsonPath('data.booking.service_fee', 9000)
            ->assertJsonPath('data.booking.total_biaya', 69000)
            ->assertJsonPath('data.booking.status', Booking::STATUS_MENUNGGU_PEMBAYARAN);

        $bookingId = $bookResponse->json('data.booking.id');

        // Overlapping booking rejected
        $this->withToken($penyewaToken)->postJson('/api/v1/bookings', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => $start->copy()->addHour()->toIso8601String(),
            'waktu_selesai' => $end->copy()->addHour()->toIso8601String(),
        ])->assertStatus(422);

        // Select COD
        $this->withToken($penyewaToken)
            ->postJson("/api/v1/bookings/{$bookingId}/pay/cod")
            ->assertOk()
            ->assertJsonPath('data.booking.pembayaran.transaction_status', 'pending_cod');

        // Mitra confirms COD
        app('auth')->forgetGuards();
        $this->withToken($mitraToken)
            ->postJson("/api/v1/mitra/bookings/{$bookingId}/cod-confirm")
            ->assertOk()
            ->assertJsonPath('data.booking.status', Booking::STATUS_DIKONFIRMASI)
            ->assertJsonPath('data.booking.pembayaran.status_verifikasi', Pembayaran::STATUS_VALID);

        // Dashboard summary checks (Mitra net_earnings = 60,000 excluding 9,000 service_fee)
        $this->withToken($mitraToken)
            ->getJson('/api/v1/dashboard/summary')
            ->assertOk()
            ->assertJsonPath('data.role', 'mitra')
            ->assertJsonPath('data.kpi.net_earnings', 60000)
            ->assertJsonPath('data.kpi.gross_revenue', 69000);

        app('auth')->forgetGuards();
        $this->withToken($penyewaToken)
            ->getJson('/api/v1/dashboard/summary')
            ->assertOk()
            ->assertJsonPath('data.role', 'penyewa')
            ->assertJsonPath('data.kpi.total_trips', 1)
            ->assertJsonPath('data.active_booking.id', $bookingId);

        // Mitra completes rental -> bike restored to tersedia
        app('auth')->forgetGuards();
        $this->withToken($mitraToken)
            ->postJson("/api/v1/mitra/bookings/{$bookingId}/complete")
            ->assertOk()
            ->assertJsonPath('data.booking.status', Booking::STATUS_SELESAI)
            ->assertJsonPath('data.booking.sepeda.status', 'tersedia');
    }

    public function test_midtrans_snap_token_and_two_path_cancellation_flow(): void
    {
        Storage::fake('public');
        config()->set('midtrans.server_key', 'SB-Mid-server-test-key');
        config()->set('midtrans.client_key', 'SB-Mid-client-test-key');
        config()->set('midtrans.is_production', false);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-12345',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-12345',
            ], 201),
        ]);

        $mitra = $this->createUser('mitra', 'mitra.cancel@example.com');
        $penyewa = $this->createUser('penyewa', 'penyewa.cancel@example.com');

        $sepeda = Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-CNCL1',
            'nama_sepeda' => 'Polygon Strattos',
            'jenis' => 'Road Bike',
            'merk' => 'Polygon',
            'tarif_per_jam' => 25000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'UGM',
            'lokasi_parkir' => 'GSP UGM',
            'status' => 'tersedia',
        ]);

        $penyewaToken = $penyewa->createToken('penyewa-android')->plainTextToken;
        $mitraToken = $mitra->createToken('mitra-android')->plainTextToken;

        // Path 1: Instant cancel while unpaid
        $b1 = $this->withToken($penyewaToken)->postJson('/api/v1/bookings', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => now()->addHours(3)->toIso8601String(),
            'durasi_jam' => 2,
        ])->json('data.booking.id');

        $this->withToken($penyewaToken)
            ->postJson("/api/v1/bookings/{$b1}/cancel")
            ->assertOk()
            ->assertJsonPath('data.booking.status', Booking::STATUS_DIBATALKAN)
            ->assertJsonPath('data.booking.sepeda.status', 'tersedia');

        // Path 2: Create booking, request Midtrans Snap token, confirm, then request cancel + Mitra approve
        $b2 = $this->withToken($penyewaToken)->postJson('/api/v1/bookings', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => now()->addHours(4)->toIso8601String(),
            'durasi_jam' => 2,
        ])->json('data.booking.id');

        $midtransResponse = $this->withToken($penyewaToken)->post("/api/v1/bookings/{$b2}/pay/midtrans", [
            'bukti_transfer' => UploadedFile::fake()->create('proof.png', 100, 'image/png'),
        ], ['Accept' => 'application/json']);

        $midtransResponse->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-12345')
            ->assertJsonPath('data.redirect_url', 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-12345');

        // Simulate paid booking
        Booking::whereKey($b2)->update(['status' => Booking::STATUS_DIKONFIRMASI]);

        // Penyewa submits paid cancellation request
        $this->withToken($penyewaToken)
            ->postJson("/api/v1/bookings/{$b2}/cancel", [
                'alasan_pembatalan' => 'Hujan deras di lokasi',
            ])
            ->assertOk()
            ->assertJsonPath('data.booking.status', Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN);

        // Mitra approves cancellation -> Dibatalkan + refunded + bike tersedia
        app('auth')->forgetGuards();
        $this->withToken($mitraToken)
            ->postJson("/api/v1/mitra/bookings/{$b2}/cancel-respond", [
                'action' => 'approve',
                'catatan_respon_batal' => 'Refund diproses ke rekening penyewa.',
            ])
            ->assertOk()
            ->assertJsonPath('data.booking.status', Booking::STATUS_DIBATALKAN)
            ->assertJsonPath('data.booking.pembayaran.transaction_status', 'refunded')
            ->assertJsonPath('data.booking.sepeda.status', 'tersedia');
    }
}
