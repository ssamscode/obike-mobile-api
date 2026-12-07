<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Sepeda;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProfileSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_from_profile_settings(): void
    {
        $this->get('/profile')->assertRedirect(route('login'));
    }

    public function test_profile_settings_renders_with_booking_stats_and_history(): void
    {
        $user = User::factory()->create(['role' => 'penyewa']);
        $sepeda = Sepeda::create([
            'kode_unit' => 'OBK-901',
            'nama_sepeda' => 'Polygon Sierra Lite',
            'jenis' => 'City Bike',
            'tarif_per_jam' => 10000,
            'lokasi_rental' => 'Titik Gerbang Utama',
            'status' => 'tersedia',
        ]);

        $start = Carbon::tomorrow()->setTime(10, 0);
        $this->actingAs($user)->post('/booking', [
            'sepeda_id' => $sepeda->id,
            'waktu_mulai' => $start->format('Y-m-d H:i:s'),
            'waktu_selesai' => $start->copy()->addHours(2)->format('Y-m-d H:i:s'),
        ])->assertSessionHasNoErrors();

        $this->actingAs($user)
            ->get('/profile')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Profile/Settings')
                ->where('bookingStats.total', 1)
                ->where('bookingStats.menunggu_pembayaran', 1)
                ->has('recentBookings', 1)
            );
    }

    public function test_penyewa_and_mitra_can_update_biodata(): void
    {
        $penyewa = User::factory()->create(['role' => 'penyewa']);

        $this->actingAs($penyewa)
            ->patch('/profile', [
                'name' => 'Nadia Updated',
                'no_hp' => '082163799751',
            ])
            ->assertRedirect(route('profile.edit'))
            ->assertSessionHasNoErrors();

        $penyewa->refresh();
        $this->assertSame('Nadia Updated', $penyewa->name);
        $this->assertSame('+6282163799751', $penyewa->no_hp);

        $mitra = User::factory()->create([
            'role' => 'mitra',
            'nama_rental' => 'Old Rental',
            'alamat_lokasi' => 'Old Address',
        ]);

        $this->actingAs($mitra)
            ->patch('/profile', [
                'name' => 'Mitra Baru',
                'no_hp' => '+6281234567890',
                'nama_rental' => 'Dago Bike Baru',
                'alamat_lokasi' => 'Jl. Dago No. 10, Bandung',
            ])
            ->assertRedirect(route('profile.edit'))
            ->assertSessionHasNoErrors();

        $mitra->refresh();
        $this->assertSame('Dago Bike Baru', $mitra->nama_rental);
        $this->assertSame('Jl. Dago No. 10, Bandung', $mitra->alamat_lokasi);
    }

    public function test_user_can_change_password_and_request_reset_link(): void
    {
        $user = User::factory()->create([
            'role' => 'penyewa',
            'password' => Hash::make('Obike_2026'),
        ]);

        // Password saat ini salah -> ditolak
        $this->actingAs($user)
            ->from('/profile')
            ->put('/profile/password', [
                'current_password' => 'Salah_2026',
                'password' => 'Baru_2026!',
                'password_confirmation' => 'Baru_2026!',
            ])
            ->assertSessionHasErrors('current_password');

        // Password baru valid -> berhasil
        $this->actingAs($user)
            ->put('/profile/password', [
                'current_password' => 'Obike_2026',
                'password' => 'Baru_2026!',
                'password_confirmation' => 'Baru_2026!',
            ])
            ->assertRedirect(route('profile.edit'))
            ->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check('Baru_2026!', $user->fresh()->password));

        // Permintaan link reset password berjalan tanpa error rute
        $this->actingAs($user)
            ->post('/profile/password/reset-link')
            ->assertRedirect(route('profile.edit'))
            ->assertSessionHas('success');
    }
}
