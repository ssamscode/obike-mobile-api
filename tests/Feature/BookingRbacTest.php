<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Sepeda;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BookingRbacTest extends TestCase
{
    use RefreshDatabase;

    private function seedUsersAndBike(): array
    {
        $mitra = User::create([
            'name' => 'Mitra RBAC',
            'email' => 'mitra-rbac@obike.test',
            'password' => 'password123',
            'role' => 'mitra',
            'nama_rental' => 'Bengkalis Ride',
            'is_active' => true,
        ]);

        $admin = User::create([
            'name' => 'Admin RBAC',
            'email' => 'admin-rbac@obike.test',
            'password' => 'password123',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $penyewa = User::create([
            'name' => 'Penyewa RBAC',
            'email' => 'penyewa-rbac@obike.test',
            'password' => 'password123',
            'role' => 'penyewa',
            'is_active' => true,
        ]);

        $sepeda = Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-RBAC-01',
            'nama_sepeda' => 'Polygon RBAC City',
            'jenis' => 'City Bike',
            'merk' => 'Polygon',
            'tarif_per_jam' => 15000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'Gerbang Utama Bengkalis',
            'status' => 'tersedia',
        ]);

        return [$mitra, $admin, $penyewa, $sepeda];
    }

    public function test_mitra_can_preview_katalog_but_cannot_access_or_submit_booking(): void
    {
        [$mitra, , , $sepeda] = $this->seedUsersAndBike();

        $this->actingAs($mitra)
            ->get('/katalog')
            ->assertStatus(200);

        $this->actingAs($mitra)
            ->get("/booking/create?sepeda_id={$sepeda->id}")
            ->assertRedirect(route('mitra.dashboard'))
            ->assertSessionHas('error', 'Akun Mitra tidak dapat melakukan penyewaan sepeda. Gunakan akun Pelanggan untuk menyewa.');

        $this->actingAs($mitra)
            ->post('/booking', [
                'sepeda_id' => $sepeda->id,
                'waktu_mulai' => now()->addHours(2)->format('Y-m-d H:i:s'),
                'waktu_selesai' => now()->addHours(4)->format('Y-m-d H:i:s'),
                'durasi_jam' => 2,
            ])
            ->assertRedirect(route('mitra.dashboard'))
            ->assertSessionHas('error', 'Akun Mitra tidak dapat melakukan penyewaan sepeda. Gunakan akun Pelanggan untuk menyewa.');

        $this->assertSame(0, Booking::count());
    }

    public function test_admin_can_preview_katalog_but_cannot_access_or_submit_booking(): void
    {
        [, $admin, , $sepeda] = $this->seedUsersAndBike();

        $this->actingAs($admin)
            ->get('/katalog')
            ->assertStatus(200);

        $this->actingAs($admin)
            ->get("/booking/create?sepeda_id={$sepeda->id}")
            ->assertRedirect(route('admin.dashboard'))
            ->assertSessionHas('error', 'Akun Admin hanya memiliki akses monitoring dan tidak dapat melakukan pemesanan.');

        $this->actingAs($admin)
            ->post('/booking', [
                'sepeda_id' => $sepeda->id,
                'waktu_mulai' => now()->addHours(2)->format('Y-m-d H:i:s'),
                'waktu_selesai' => now()->addHours(4)->format('Y-m-d H:i:s'),
                'durasi_jam' => 2,
            ])
            ->assertRedirect(route('admin.dashboard'))
            ->assertSessionHas('error', 'Akun Admin hanya memiliki akses monitoring dan tidak dapat melakukan pemesanan.');

        $this->assertSame(0, Booking::count());
    }

    public function test_penyewa_can_still_access_booking_create_and_create_booking(): void
    {
        [, , $penyewa, $sepeda] = $this->seedUsersAndBike();

        $this->actingAs($penyewa)
            ->get("/booking/create?sepeda_id={$sepeda->id}")
            ->assertStatus(200);

        $this->actingAs($penyewa)
            ->post('/booking', [
                'sepeda_id' => $sepeda->id,
                'waktu_mulai' => now()->addHours(2)->format('Y-m-d H:i:s'),
                'waktu_selesai' => now()->addHours(4)->format('Y-m-d H:i:s'),
                'durasi_jam' => 2,
            ])
            ->assertRedirect();

        $this->assertSame(1, Booking::count());
    }

    public function test_unavailable_and_booked_bikes_are_viewable_but_cannot_be_booked(): void
    {
        [$mitra, , $penyewa, $sepeda] = $this->seedUsersAndBike();

        foreach (['dibooking', 'tidak_tersedia'] as $status) {
            $sepeda->update(['status' => $status]);

            // Penyewa & Mitra dapat melihat detail unit lengkap melalui /katalog/{sepeda}
            $this->actingAs($penyewa)
                ->get("/katalog/{$sepeda->id}")
                ->assertStatus(200);

            $this->actingAs($mitra)
                ->get("/katalog/{$sepeda->id}")
                ->assertStatus(200);

            // Penyewa juga dapat membuka /booking/create untuk melihat detail tanpa redirect paksa
            $this->actingAs($penyewa)
                ->get("/booking/create?sepeda_id={$sepeda->id}")
                ->assertStatus(200);

            // Namun POST /booking wajib ditolak di backend (anti-bypass DevTools)
            $this->actingAs($penyewa)
                ->post('/booking', [
                    'sepeda_id' => $sepeda->id,
                    'waktu_mulai' => now()->addHours(2)->format('Y-m-d H:i:s'),
                    'waktu_selesai' => now()->addHours(4)->format('Y-m-d H:i:s'),
                    'durasi_jam' => 2,
                ])
                ->assertSessionHasErrors('sepeda_id');
        }

        $this->assertSame(0, Booking::count());
    }
}
