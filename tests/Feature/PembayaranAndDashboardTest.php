<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Pembayaran;
use App\Models\Sepeda;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PembayaranAndDashboardTest extends TestCase
{
    use RefreshDatabase;

    private function createBookingFor(User $penyewa, Sepeda $sepeda, int $hours = 2): Booking
    {
        $start = Carbon::tomorrow()->setTime(10, 0);
        $this->actingAs($penyewa)->post('/booking', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => $start->format('Y-m-d H:i:s'),
            'waktu_selesai' => $start->copy()->addHours($hours)->format('Y-m-d H:i:s'),
        ])->assertSessionHasNoErrors();

        return Booking::latest('id')->firstOrFail();
    }

    public function test_sb06_payment_upload_validates_strict_jpg_png_and_transitions_status(): void
    {
        Storage::fake('public');

        $penyewa = User::factory()->create(['role' => 'penyewa']);
        $otherUser = User::factory()->create(['role' => 'penyewa']);
        $sepeda = Sepeda::create([
            'kode_unit' => 'OBK-601',
            'nama_sepeda' => 'Polygon Strattos',
            'jenis' => 'Road Bike',
            'tarif_per_jam' => 20000,
            'lokasi_rental' => 'Titik Gerbang Utama',
            'status' => 'tersedia',
        ]);

        $booking = $this->createBookingFor($penyewa, $sepeda, 2);
        $this->assertSame(Booking::STATUS_MENUNGGU_PEMBAYARAN, $booking->status);

        // Tolak format PDF, EXE, WEBP
        foreach (['bukti.pdf', 'malware.exe', 'foto.webp'] as $badFile) {
            $this->actingAs($penyewa)
                ->from(route('booking.show', $booking))
                ->post(route('pembayaran.store', $booking), [
                    'metode_pembayaran' => 'Transfer Bank',
                    'bukti_transfer' => UploadedFile::fake()->create($badFile, 100),
                ])
                ->assertSessionHasErrors('bukti_transfer');
        }

        // Tolak file > 2MB
        $this->actingAs($penyewa)
            ->from(route('booking.show', $booking))
            ->post(route('pembayaran.store', $booking), [
                'metode_pembayaran' => 'Transfer Bank',
                'bukti_transfer' => UploadedFile::fake()->image('besar.jpg')->size(3000),
            ])
            ->assertSessionHasErrors('bukti_transfer');

        // Tolak penyewa lain
        $this->actingAs($otherUser)
            ->post(route('pembayaran.store', $booking), [
                'metode_pembayaran' => 'Transfer Bank',
                'bukti_transfer' => UploadedFile::fake()->image('bukti.png'),
            ])
            ->assertForbidden();

        // Unggah PNG valid -> transaksi tersimpan & booking otomatis jadi Menunggu Verifikasi
        $this->actingAs($penyewa)
            ->post(route('pembayaran.store', $booking), [
                'metode_pembayaran' => 'QRIS',
                'bukti_transfer' => UploadedFile::fake()->image('bukti-qris.png', 600, 800),
                'catatan_pelanggan' => 'Sudah transfer via QRIS BCA',
            ])
            ->assertRedirect(route('booking.show', $booking))
            ->assertSessionHasNoErrors();

        $booking->refresh();
        $pembayaran = $booking->pembayaran;

        $this->assertNotNull($pembayaran);
        $this->assertSame(Booking::STATUS_MENUNGGU_VERIFIKASI, $booking->status);
        $this->assertSame(Pembayaran::STATUS_PENDING, $pembayaran->status_verifikasi);
        $this->assertSame('QRIS', $pembayaran->metode_pembayaran);
        $this->assertSame(46000, $pembayaran->nominal); // 40.000 + 15% (6.000)
        Storage::disk('public')->assertExists($pembayaran->bukti_transfer);
    }

    public function test_sb06_payment_reject_reupload_approve_and_complete_frees_bike(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $mitraOwner = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Dago Bike']);
        $mitraOther = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Other Bike']);
        $penyewa = User::factory()->create(['role' => 'penyewa']);

        $sepeda = Sepeda::create([
            'mitra_id' => $mitraOwner->id,
            'kode_unit' => 'OBK-602',
            'nama_sepeda' => 'United Clovis',
            'jenis' => 'Mountain Bike (MTB)',
            'tarif_per_jam' => 15000,
            'lokasi_rental' => 'Titik Dago',
            'status' => 'tersedia',
        ]);

        $booking = $this->createBookingFor($penyewa, $sepeda, 2);

        $this->actingAs($penyewa)->post(route('pembayaran.store', $booking), [
            'metode_pembayaran' => 'Transfer Bank',
            'bukti_transfer' => UploadedFile::fake()->image('bukti1.jpg'),
        ])->assertSessionHasNoErrors();

        $pembayaran = $booking->fresh()->pembayaran;

        // Penyewa & Mitra lain tidak boleh verifikasi
        $this->actingAs($penyewa)
            ->post(route('pembayaran.verify', $pembayaran), ['action' => 'approve'])
            ->assertForbidden();
        $this->actingAs($mitraOther)
            ->post(route('pembayaran.verify', $pembayaran), ['action' => 'approve'])
            ->assertForbidden();

        // Admin menolak tanpa alasan -> error validasi
        $this->actingAs($admin)
            ->post(route('pembayaran.verify', $pembayaran), ['action' => 'reject'])
            ->assertSessionHasErrors('alasan_penolakan');

        // Admin menolak dengan alasan -> status booking kembali Menunggu Pembayaran
        $this->actingAs($admin)
            ->post(route('pembayaran.verify', $pembayaran), [
                'action' => 'reject',
                'alasan_penolakan' => 'Foto buram, nominal tidak terbaca.',
            ])
            ->assertSessionHasNoErrors();

        $this->assertSame(Pembayaran::STATUS_DITOLAK, $pembayaran->fresh()->status_verifikasi);
        $this->assertSame(Booking::STATUS_MENUNGGU_PEMBAYARAN, $booking->fresh()->status);

        // Penyewa unggah ulang bukti valid
        $this->actingAs($penyewa)->post(route('pembayaran.store', $booking), [
            'metode_pembayaran' => 'E-Wallet',
            'bukti_transfer' => UploadedFile::fake()->image('bukti2.png'),
        ])->assertSessionHasNoErrors();

        $this->assertSame(Booking::STATUS_MENUNGGU_VERIFIKASI, $booking->fresh()->status);

        // Mitra pemilik unit memverifikasi lunas
        $this->actingAs($mitraOwner)
            ->post(route('pembayaran.verify', $pembayaran), ['action' => 'approve'])
            ->assertSessionHasNoErrors();

        $pembayaran->refresh();
        $this->assertSame(Pembayaran::STATUS_VALID, $pembayaran->status_verifikasi);
        $this->assertSame($mitraOwner->id, $pembayaran->verified_by);
        $this->assertNotNull($pembayaran->verified_at);
        $this->assertSame(Booking::STATUS_DIKONFIRMASI, $booking->fresh()->status);

        // Mitra menyelesaikan sewa -> unit sepeda otomatis kembali 'tersedia'
        $this->actingAs($mitraOwner)
            ->post(route('booking.complete', $booking))
            ->assertSessionHasNoErrors();

        $this->assertSame(Booking::STATUS_SELESAI, $booking->fresh()->status);
        $this->assertSame('tersedia', $sepeda->fresh()->status);
    }

    public function test_mitra_fleet_crud_and_ownership_protection(): void
    {
        Storage::fake('public');

        $mitraA = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Mitra A']);
        $mitraB = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Mitra B']);

        // Mitra A tambah unit dengan spesifikasi lengkap
        $this->actingAs($mitraA)->post(route('mitra.sepeda.store'), [
            'nama_sepeda' => 'Element Ecosmo Z9',
            'jenis' => 'Sepeda Lipat',
            'merk' => 'Element',
            'frame' => 'Alloy',
            'transmisi' => 'Sensah 9-Speed',
            'ukuran_ban' => '20 inci',
            'rem' => 'Cakram Hidrolik',
            'kelengkapan' => 'Helm, Kunci Gembok',
            'deskripsi' => 'Ringkas dan nyaman untuk komuter.',
            'tarif_per_jam' => 14000,
            'min_durasi_jam' => 2,
            'max_durasi_jam' => 12,
            'lokasi_rental' => 'Stasiun Bandung',
            'status' => 'tersedia',
            'gambar' => UploadedFile::fake()->image('ecosmo.jpg'),
        ])->assertSessionHasNoErrors();

        $sepeda = Sepeda::where('nama_sepeda', 'Element Ecosmo Z9')->firstOrFail();
        $this->assertSame($mitraA->id, $sepeda->mitra_id);
        $this->assertSame('Element', $sepeda->merk);
        $this->assertSame(2, $sepeda->min_durasi_jam);
        $this->assertSame(12, $sepeda->max_durasi_jam);
        $this->assertStringContainsString('Rangka Alloy', $sepeda->spesifikasi);
        Storage::disk('public')->assertExists($sepeda->gambar_path);

        // Mitra B dilarang edit atau hapus unit Mitra A
        $this->actingAs($mitraB)->post(route('mitra.sepeda.update', $sepeda), [
            'nama_sepeda' => 'Hijacked',
            'jenis' => 'Sepeda Lipat',
            'merk' => 'Element',
            'tarif_per_jam' => 10000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 10,
            'lokasi_rental' => 'Test',
            'status' => 'tersedia',
        ])->assertForbidden();

        $this->actingAs($mitraB)->delete(route('mitra.sepeda.destroy', $sepeda))->assertForbidden();

        // Mitra A hapus unit miliknya sendiri
        $this->actingAs($mitraA)->delete(route('mitra.sepeda.destroy', $sepeda))->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('sepedas', ['id' => $sepeda->id]);
    }

    public function test_dashboards_render_real_kpis_and_admin_can_suspend_user_and_verify_mitra(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $mitra = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Velo Mitra']);
        $penyewa = User::factory()->create([
            'role' => 'penyewa',
            'password' => Hash::make('Obike_2026'),
        ]);

        // Dashboard Penyewa & Mitra render dengan prop nyata
        $this->actingAs($penyewa)->get('/penyewa/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Dashboard/Penyewa')->has('stats'));

        $this->actingAs($mitra)->get('/mitra/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Dashboard/Mitra')->has('stats'));

        // Dashboard Admin render dengan KPIs
        $this->actingAs($admin)->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Dashboard/Admin')->has('kpis'));

        // Admin verifikasi mitra
        $this->actingAs($admin)
            ->patch(route('admin.users.toggle-verify-mitra', $mitra))
            ->assertSessionHasNoErrors();
        $this->assertTrue($mitra->fresh()->is_verified_mitra);

        // Admin suspend penyewa -> tidak bisa login lagi
        $this->actingAs($admin)
            ->patch(route('admin.users.toggle-active', $penyewa))
            ->assertSessionHasNoErrors();
        $this->assertFalse($penyewa->fresh()->is_active);

        $this->post('/logout');

        $this->post('/login', [
            'email' => $penyewa->email,
            'password' => 'Obike_2026',
        ])->assertSessionHasErrors('email');
        $this->assertGuest();
    }
}
