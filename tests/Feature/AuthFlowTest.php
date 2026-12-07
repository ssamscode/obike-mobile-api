<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuthFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_page_renders_with_inertia_shared_props(): void
    {
        $response = $this->get('/register');

        $response->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Auth/Register')
            ->where('auth.user', null)
            ->where('flash.success', null)
            ->where('flash.error', null)
        );
    }

    public function test_penyewa_registration_stays_on_register_without_auto_login_and_hashes_password(): void
    {
        $response = $this->from('/register')->post('/register', [
            'role' => 'penyewa',
            'name' => 'Nadia Kusuma',
            'email' => 'nadia@example.com',
            'no_hp' => '081234567890',
            'password' => 'Obike_2026',
            'password_confirmation' => 'Obike_2026',
            'nama_rental' => 'Should Be Ignored',
            'alamat_lokasi' => 'Should Be Ignored',
        ]);

        $response
            ->assertRedirect(route('register'))
            ->assertSessionHas('success', 'Registrasi berhasil! Akun Anda telah tersimpan di database.');

        $this->assertGuest();

        $user = User::where('email', 'nadia@example.com')->first();
        $this->assertNotNull($user);
        $this->assertSame('penyewa', $user->role);
        $this->assertSame('+6281234567890', $user->no_hp);
        $this->assertNull($user->nama_rental);
        $this->assertNull($user->alamat_lokasi);
        $this->assertNotSame('Obike_2026', $user->password);
        $this->assertTrue(Hash::check('Obike_2026', $user->password));

        $this->get('/register')->assertInertia(fn (Assert $page) => $page
            ->component('Auth/Register')
            ->where('auth.user', null)
            ->where('flash.success', 'Registrasi berhasil! Akun Anda telah tersimpan di database.')
        );
    }

    public function test_mitra_registration_saves_rental_fields_and_stays_guest(): void
    {
        $response = $this->post('/register', [
            'role' => 'mitra',
            'name' => 'Budi Santoso',
            'email' => 'mitra@example.com',
            'no_hp' => '081299998888',
            'password' => 'Nadia.123',
            'password_confirmation' => 'Nadia.123',
            'nama_rental' => 'Dago Bike Rental',
            'alamat_lokasi' => 'Jl. Ir. H. Juanda No. 48, Bandung',
        ]);

        $response
            ->assertRedirect(route('register'))
            ->assertSessionHas('success', 'Registrasi berhasil! Akun Anda telah tersimpan di database.');

        $this->assertGuest();

        $this->assertDatabaseHas('users', [
            'email' => 'mitra@example.com',
            'role' => 'mitra',
            'nama_rental' => 'Dago Bike Rental',
            'alamat_lokasi' => 'Jl. Ir. H. Juanda No. 48, Bandung',
        ]);
    }

    public function test_registration_validates_required_fields_duplicate_email_and_mitra_fields(): void
    {
        User::factory()->create(['email' => 'existing@example.com']);

        $this->from('/register')->post('/register', [
            'role' => 'mitra',
            'name' => '',
            'email' => 'existing@example.com',
            'no_hp' => '',
            'password' => '',
            'password_confirmation' => '',
            'nama_rental' => '',
            'alamat_lokasi' => '',
        ])->assertRedirect('/register')
            ->assertSessionHasErrors([
                'name',
                'email',
                'no_hp',
                'password',
                'password_confirmation',
                'nama_rental',
                'alamat_lokasi',
            ]);
    }

    public function test_registration_enforces_professional_password_rules(): void
    {
        $basePayload = [
            'role' => 'penyewa',
            'name' => 'Tester',
            'email' => 'tester@example.com',
            'no_hp' => '081200001111',
        ];

        $weakPasswords = [
            'Ob_1234' => 'minimal 8 karakter',
            'obike_2026' => 'huruf besar',
            'OBIKE_2026' => 'huruf besar',
            'Obike_bike' => 'angka',
            'Obike2026' => 'simbol khusus',
        ];

        foreach ($weakPasswords as $password => $expectedSnippet) {
            $response = $this->from('/register')->post('/register', [
                ...$basePayload,
                'password' => $password,
                'password_confirmation' => $password,
            ]);

            $response->assertRedirect('/register')->assertSessionHasErrors('password');
            $errorMessage = session('errors')->first('password');
            $this->assertStringContainsString(
                $expectedSnippet,
                $errorMessage,
                "Password [{$password}] produced unexpected message: {$errorMessage}"
            );
        }
    }

    public function test_registration_normalizes_and_validates_indonesian_phone_numbers(): void
    {
        $validVariants = [
            '082163799751' => '+6282163799751',
            '82163799751' => '+6282163799751',
            '+6282163799751' => '+6282163799751',
            '6282163799751' => '+6282163799751',
            '+62 821-6379-9751' => '+6282163799751',
            '+620812345678' => '+62812345678',
            '0812345678901' => '+62812345678901',
        ];

        $index = 0;
        foreach ($validVariants as $inputPhone => $expectedStoredPhone) {
            $email = "phone{$index}@example.com";
            $index++;

            $this->post('/register', [
                'role' => 'penyewa',
                'name' => 'Phone Tester',
                'email' => $email,
                'no_hp' => $inputPhone,
                'password' => 'Obike_2026',
                'password_confirmation' => 'Obike_2026',
            ])->assertRedirect(route('register'))
                ->assertSessionHasNoErrors();

            $this->assertDatabaseHas('users', [
                'email' => $email,
                'no_hp' => $expectedStoredPhone,
            ]);
        }

        $invalidPhones = [
            '071234567890',
            '080123456789',
            '08123456',
            '08123456789012',
            'abcde',
        ];

        foreach ($invalidPhones as $invalidPhone) {
            $this->from('/register')->post('/register', [
                'role' => 'penyewa',
                'name' => 'Invalid Phone',
                'email' => 'invalid-phone@example.com',
                'no_hp' => $invalidPhone,
                'password' => 'Obike_2026',
                'password_confirmation' => 'Obike_2026',
            ])->assertRedirect(route('register'))
                ->assertSessionHasErrors('no_hp');
        }
    }

    public function test_login_redirects_each_role_to_its_dashboard_and_regenerates_session(): void
    {
        $roles = [
            'penyewa' => '/penyewa/dashboard',
            'mitra' => '/mitra/dashboard',
            'admin' => '/admin/dashboard',
        ];

        foreach ($roles as $role => $expectedPath) {
            $user = User::factory()->create([
                'email' => "{$role}@example.com",
                'password' => Hash::make('Obike_2026'),
                'role' => $role,
            ]);

            $this->get('/login')->assertOk();
            $oldSessionId = session()->getId();

            $response = $this->post('/login', [
                'email' => $user->email,
                'password' => 'Obike_2026',
                'remember' => true,
            ]);

            $response->assertRedirect($expectedPath);
            $this->assertAuthenticatedAs($user);
            $this->assertNotSame($oldSessionId, session()->getId());

            $this->post('/logout')->assertRedirect(route('login'));
            $this->assertGuest();
        }
    }

    public function test_login_rejects_invalid_credentials_and_throttles_repeated_failures(): void
    {
        $user = User::factory()->create([
            'email' => 'user@example.com',
            'password' => Hash::make('Obike_2026'),
            'role' => 'penyewa',
        ]);

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->from('/login')->post('/login', [
                'email' => $user->email,
                'password' => 'Salah_2026',
            ])->assertRedirect('/login')
                ->assertSessionHasErrors([
                    'email' => 'Email atau kata sandi tidak sesuai.',
                ]);
        }

        $response = $this->from('/login')->post('/login', [
            'email' => $user->email,
            'password' => 'Salah_2026',
        ]);

        $response->assertRedirect('/login')->assertSessionHasErrors('email');
        $this->assertStringContainsString(
            'Terlalu banyak percobaan login',
            session('errors')->first('email')
        );
    }

    public function test_role_middleware_protects_dashboards_and_blocks_cross_role_access(): void
    {
        $this->get('/penyewa/dashboard')->assertRedirect(route('login'));
        $this->get('/mitra/dashboard')->assertRedirect(route('login'));
        $this->get('/admin/dashboard')->assertRedirect(route('login'));

        $penyewa = User::factory()->create(['role' => 'penyewa']);
        $mitra = User::factory()->create(['role' => 'mitra', 'nama_rental' => 'Bandung Bike']);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($penyewa)->get('/penyewa/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Penyewa')
                ->where('auth.user.role', 'penyewa')
                ->missing('auth.user.password')
            );
        $this->actingAs($penyewa)->get('/mitra/dashboard')->assertForbidden();
        $this->actingAs($penyewa)->get('/admin/dashboard')->assertForbidden();

        $this->actingAs($mitra)->get('/mitra/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Mitra')
                ->where('auth.user.role', 'mitra')
                ->where('auth.user.nama_rental', 'Bandung Bike')
            );
        $this->actingAs($mitra)->get('/penyewa/dashboard')->assertForbidden();
        $this->actingAs($mitra)->get('/admin/dashboard')->assertForbidden();

        $this->actingAs($admin)->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Admin')
                ->where('auth.user.role', 'admin')
            );
        $this->actingAs($admin)->get('/penyewa/dashboard')->assertForbidden();
        $this->actingAs($admin)->get('/mitra/dashboard')->assertForbidden();
    }

    public function test_logout_invalidates_session_regenerates_csrf_token_and_redirects_to_login(): void
    {
        $user = User::factory()->create(['role' => 'penyewa']);

        $this->actingAs($user)->get('/penyewa/dashboard')->assertOk();
        $oldToken = session()->token();

        $response = $this->actingAs($user)->post('/logout');

        $response->assertRedirect(route('login'));
        $this->assertGuest();
        $this->assertNotSame($oldToken, session()->token());
    }
}
