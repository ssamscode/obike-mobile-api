<?php

namespace Tests\Feature;

use App\Models\Sepeda;
use App\Models\User;
use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminControlTowerTest extends TestCase
{
    use RefreshDatabase;

    public function test_official_admin_seeder_and_login_redirect_work(): void
    {
        $this->seed(AdminUserSeeder::class);

        $admin = User::where('email', 'adminobike@gmail.com')->first();
        $this->assertNotNull($admin);
        $this->assertSame('admin', $admin->role);
        $this->assertSame("Administrator O'BIKE", $admin->name);

        $loginResponse = $this->post('/login', [
            'email' => 'adminobike@gmail.com',
            'password' => 'admin111!',
        ]);

        $loginResponse->assertRedirect('/admin/dashboard');

        $this->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Admin')
                ->has('kpis.platform_revenue')
                ->has('kpis.mitra_net_payout')
                ->has('kpis.pending_reviews')
            );
    }

    public function test_admin_can_override_bike_status_and_cannot_delete_self(): void
    {
        $this->seed(AdminUserSeeder::class);
        $admin = User::where('email', 'adminobike@gmail.com')->firstOrFail();

        $mitra = User::create([
            'name' => 'Mitra Test Admin',
            'email' => 'mitra-admin-test@obike.test',
            'password' => 'password123',
            'role' => 'mitra',
            'nama_rental' => 'Bengkalis Cycles',
            'is_active' => true,
        ]);

        $penyewa = User::create([
            'name' => 'Penyewa Removable',
            'email' => 'penyewa-rm@obike.test',
            'password' => 'password123',
            'role' => 'penyewa',
            'is_active' => true,
        ]);

        $sepeda = Sepeda::create([
            'mitra_id' => $mitra->id,
            'kode_unit' => 'OBK-ADM-01',
            'nama_sepeda' => 'Polygon Admin Test',
            'jenis' => 'City Bike',
            'merk' => 'Polygon',
            'tarif_per_jam' => 15000,
            'min_durasi_jam' => 1,
            'max_durasi_jam' => 24,
            'lokasi_rental' => 'Gerbang Utama',
            'status' => 'tersedia',
        ]);

        // Admin overrides bike status to tidak_tersedia
        $this->actingAs($admin)
            ->patch("/admin/sepeda/{$sepeda->id}/status", ['status' => 'tidak_tersedia'])
            ->assertRedirect();

        $this->assertSame('tidak_tersedia', $sepeda->fresh()->status);

        // Admin cannot delete self
        $this->actingAs($admin)
            ->delete("/admin/users/{$admin->id}")
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseHas('users', ['id' => $admin->id]);

        // Admin can delete inactive penyewa without active bookings
        $this->actingAs($admin)
            ->delete("/admin/users/{$penyewa->id}")
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('users', ['id' => $penyewa->id]);
    }
}
