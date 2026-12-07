<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Pembayaran;
use App\Models\Sepeda;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MidtransPaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'midtrans.merchant_id' => 'G123456789',
            'midtrans.client_key' => 'SB-Mid-client-test-key',
            'midtrans.server_key' => 'SB-Mid-server-test-key',
            'midtrans.is_production' => false,
        ]);
    }

    private function createUnpaidBooking(User $penyewa, ?User $mitra = null): Booking
    {
        $sepeda = Sepeda::create([
            'mitra_id' => $mitra?->id,
            'kode_unit' => 'OBK-MT-' . fake()->unique()->numerify('###'),
            'nama_sepeda' => 'Polygon Siskiu',
            'jenis' => 'Mountain Bike (MTB)',
            'tarif_per_jam' => 20000,
            'lokasi_rental' => 'Titik Dago',
            'status' => 'tersedia',
        ]);

        $start = Carbon::tomorrow()->setTime(10, 0);
        $this->actingAs($penyewa)->post('/booking', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => $start->format('Y-m-d H:i:s'),
            'waktu_selesai' => $start->copy()->addHours(2)->format('Y-m-d H:i:s'),
        ])->assertSessionHasNoErrors();

        return Booking::latest('id')->firstOrFail();
    }

    public function test_snap_token_generation_saves_payment_and_reuses_active_token(): void
    {
        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-abc-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-abc-123',
            ], 201),
        ]);

        $penyewa = User::factory()->create(['role' => 'penyewa']);
        $other = User::factory()->create(['role' => 'penyewa']);
        $booking = $this->createUnpaidBooking($penyewa);

        // User lain ditolak
        $this->actingAs($other)
            ->postJson(route('midtrans.token', $booking))
            ->assertForbidden();

        // Pemilik booking menghasilkan snap token
        $res = $this->actingAs($penyewa)
            ->postJson(route('midtrans.token', $booking))
            ->assertOk()
            ->assertJsonStructure(['snap_token', 'order_id'])
            ->assertJson(['snap_token' => 'snap-token-abc-123']);

        $orderId = $res->json('order_id');
        $pembayaran = $booking->fresh()->pembayaran;

        $this->assertNotNull($pembayaran);
        $this->assertSame($orderId, $pembayaran->midtrans_order_id);
        $this->assertSame('snap-token-abc-123', $pembayaran->snap_token);
        $this->assertSame(46000, $pembayaran->nominal); // 40.000 + 15% (6.000)

        // Panggilan kedua me-reuse token aktif tanpa request ulang ke Midtrans
        $this->actingAs($penyewa)
            ->postJson(route('midtrans.token', $booking))
            ->assertOk()
            ->assertJson([
                'snap_token' => 'snap-token-abc-123',
                'order_id' => $orderId,
            ]);

        Http::assertSentCount(1);
    }

    public function test_midtrans_webhook_verifies_sha512_signature_and_updates_dashboards(): void
    {
        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-webhook',
            ], 201),
        ]);

        $admin = User::factory()->create(['role' => 'admin']);
        $mitra = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Dago Bike']);
        $penyewa = User::factory()->create(['role' => 'penyewa']);
        $booking = $this->createUnpaidBooking($penyewa, $mitra);

        $orderId = $this->actingAs($penyewa)
            ->postJson(route('midtrans.token', $booking))
            ->json('order_id');

        $grossAmount = '46000.00';
        $statusCode = '200';

        // Signature salah -> 403
        $this->postJson('/api/midtrans/notification', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => 'invalid-signature',
            'transaction_status' => 'settlement',
            'payment_type' => 'qris',
        ])->assertForbidden();

        // Signature SHA-512 valid -> settlement -> booking jadi Dikonfirmasi
        $validSignature = hash('sha512', $orderId . $statusCode . $grossAmount . config('midtrans.server_key'));

        $this->postJson('/api/midtrans/notification', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => $validSignature,
            'transaction_status' => 'settlement',
            'payment_type' => 'qris',
        ])->assertOk()
            ->assertJson([
                'booking_status' => Booking::STATUS_DIKONFIRMASI,
                'transaction_status' => 'settlement',
                'status_verifikasi' => Pembayaran::STATUS_VALID,
            ]);

        $booking->refresh();
        $this->assertSame(Booking::STATUS_DIKONFIRMASI, $booking->status);
        $this->assertSame(Pembayaran::STATUS_VALID, $booking->pembayaran->status_verifikasi);
        $this->assertNotNull($booking->pembayaran->verified_at);

        // Langsung tercermin pada KPI Admin (GMV & Fee 15%) dan Pendapatan Bersih Mitra
        $this->actingAs($admin)->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('kpis.total_gmv', 46000)
                ->where('kpis.platform_revenue', 6000)
                ->where('recentBookings.0.is_midtrans', true)
            );

        $this->actingAs($mitra)->get('/mitra/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.pendapatan_bersih', 40000)
            );
    }

    public function test_localhost_sync_endpoint_queries_midtrans_status_and_marks_booking_paid(): void
    {
        $penyewa = User::factory()->create(['role' => 'penyewa']);
        $booking = $this->createUnpaidBooking($penyewa);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-sync',
            ], 201),
            'https://api.sandbox.midtrans.com/v2/*/status' => Http::response([
                'status_code' => '200',
                'transaction_status' => 'settlement',
                'payment_type' => 'bank_transfer',
                'gross_amount' => '46000.00',
            ], 200),
        ]);

        $this->actingAs($penyewa)
            ->postJson(route('midtrans.token', $booking))
            ->assertOk();

        $this->actingAs($penyewa)
            ->postJson(route('midtrans.sync', $booking))
            ->assertOk()
            ->assertJson([
                'booking_status' => Booking::STATUS_DIKONFIRMASI,
                'transaction_status' => 'settlement',
                'status_verifikasi' => Pembayaran::STATUS_VALID,
                'payment_type' => 'bank_transfer',
            ]);

        $this->assertSame(Booking::STATUS_DIKONFIRMASI, $booking->fresh()->status);
    }

    public function test_expired_midtrans_transaction_allows_retry_with_new_token(): void
    {
        $penyewa = User::factory()->create(['role' => 'penyewa']);
        $booking = $this->createUnpaidBooking($penyewa);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::sequence()
                ->push(['token' => 'snap-token-first'], 201)
                ->push(['token' => 'snap-token-retry'], 201),
        ]);

        $orderId = $this->actingAs($penyewa)
            ->postJson(route('midtrans.token', $booking))
            ->json('order_id');

        $sig = hash('sha512', $orderId . '200' . '46000.00' . config('midtrans.server_key'));

        $this->postJson('/api/midtrans/notification', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '46000.00',
            'signature_key' => $sig,
            'transaction_status' => 'expire',
            'payment_type' => 'gopay',
        ])->assertOk();

        $this->assertSame(Booking::STATUS_MENUNGGU_PEMBAYARAN, $booking->fresh()->status);
        $this->assertNull($booking->fresh()->pembayaran->snap_token);

        // Retry menghasilkan token baru
        $this->actingAs($penyewa)
            ->postJson(route('midtrans.token', $booking))
            ->assertOk()
            ->assertJson(['snap_token' => 'snap-token-retry']);
    }
}
