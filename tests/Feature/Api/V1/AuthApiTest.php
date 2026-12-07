<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_splash_config_returns_expected_palette_and_version(): void
    {
        $response = $this->getJson('/api/v1/splash-config');

        $response->assertOk()
            ->assertJson([
                'success' => true,
                'data' => [
                    'app_name' => "O'BIKE Mobile",
                    'app_version' => '1.0.0',
                    'server_status' => 'online',
                    'is_operational' => true,
                    'theme' => [
                        'cream' => '#FAF8F5',
                        'sage' => '#54634C',
                    ],
                ],
                'errors' => null,
            ]);
    }

    public function test_about_developer_returns_structured_metadata(): void
    {
        $response = $this->getJson('/api/v1/about-developer');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.app_name', "O'BIKE Mobile")
            ->assertJsonPath('data.tech_stack', 'Kotlin/Android Studio + Laravel RESTful API + MySQL + Midtrans + Maps')
            ->assertJsonStructure([
                'success',
                'message',
                'data' => [
                    'app_name',
                    'app_version',
                    'description',
                    'tech_stack',
                    'team_members' => [
                        '*' => ['name', 'nim', 'role', 'github', 'avatar_url'],
                    ],
                ],
                'errors',
            ]);
    }

    public function test_unauthenticated_api_request_returns_json_401_without_redirect(): void
    {
        $response = $this->get('/api/v1/auth/me');

        $response->assertStatus(401)
            ->assertJson([
                'success' => false,
                'data' => null,
                'errors' => null,
            ]);
    }

    public function test_user_can_register_as_penyewa_and_mitra(): void
    {
        $penyewaResponse = $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi Penyewa',
            'email' => 'budi@example.com',
            'password' => 'Secret123!',
            'no_hp' => '081234567890',
            'role' => 'penyewa',
        ]);

        $penyewaResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.user.email', 'budi@example.com')
            ->assertJsonPath('data.user.no_hp', '+6281234567890')
            ->assertJsonPath('data.user.role', 'penyewa')
            ->assertJsonPath('data.user.is_active', true);

        $mitraResponse = $this->postJson('/api/v1/auth/register', [
            'name' => 'Siti Mitra',
            'email' => 'siti@example.com',
            'password' => 'Secret123!',
            'no_hp' => '+6285678901234',
            'role' => 'mitra',
            'nama_rental' => 'Siti Bike Rental',
            'alamat_mitra' => 'Jl. Malioboro No. 10, Yogyakarta',
        ]);

        $mitraResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', 'mitra')
            ->assertJsonPath('data.user.nama_rental', 'Siti Bike Rental')
            ->assertJsonPath('data.user.alamat_mitra', 'Jl. Malioboro No. 10, Yogyakarta');
    }

    public function test_login_blocks_inactive_users_and_authenticates_active_users(): void
    {
        User::create([
            'name' => 'Inactive User',
            'email' => 'inactive@example.com',
            'password' => Hash::make('Secret123!'),
            'no_hp' => '+6281234567891',
            'role' => 'penyewa',
            'is_active' => false,
        ]);

        $inactiveResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'inactive@example.com',
            'password' => 'Secret123!',
        ]);

        $inactiveResponse->assertStatus(403)
            ->assertJsonPath('success', false);

        User::create([
            'name' => 'Active User',
            'email' => 'active@example.com',
            'password' => Hash::make('Secret123!'),
            'no_hp' => '+6281234567892',
            'role' => 'penyewa',
            'is_active' => true,
        ]);

        $activeResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'active@example.com',
            'password' => 'Secret123!',
            'device_name' => 'pixel-8',
        ]);

        $activeResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', 'active@example.com')
            ->assertJsonStructure(['data' => ['token', 'token_type', 'user']]);
    }

    public function test_forgot_password_returns_preview_token_in_local_or_array_mail(): void
    {
        User::create([
            'name' => 'Reset User',
            'email' => 'reset@example.com',
            'password' => Hash::make('Secret123!'),
            'no_hp' => '+6281234567893',
            'role' => 'penyewa',
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'reset@example.com',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.email', 'reset@example.com')
            ->assertJsonStructure(['data' => ['email', 'reset_token_preview', 'reset_link_preview']]);
    }

    public function test_me_update_profile_and_logout_flow(): void
    {
        Storage::fake('public');

        $user = User::create([
            'name' => 'Mitra Test',
            'email' => 'mitra.test@example.com',
            'password' => Hash::make('Secret123!'),
            'no_hp' => '+6281234567894',
            'role' => 'mitra',
            'is_active' => true,
            'nama_rental' => 'Rental Lama',
        ]);

        $token = $user->createToken('android-emulator')->plainTextToken;

        $meResponse = $this->withToken($token)->getJson('/api/v1/auth/me');
        $meResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', 'mitra.test@example.com')
            ->assertJsonPath('data.stats.role', 'mitra')
            ->assertJsonPath('data.stats.total_sepeda', 0);

        $updateResponse = $this->withToken($token)->post('/api/v1/auth/update-profile', [
            'name' => 'Mitra Updated',
            'no_hp' => '089876543210',
            'nama_rental' => 'Rental Baru',
            'alamat_mitra' => 'Jl. Sudirman No. 5',
            'latitude' => -7.79558,
            'longitude' => 110.36949,
            'avatar' => UploadedFile::fake()->create('avatar.png', 100, 'image/png'),
        ], ['Accept' => 'application/json']);

        $updateResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.name', 'Mitra Updated')
            ->assertJsonPath('data.user.no_hp', '+6289876543210')
            ->assertJsonPath('data.user.nama_rental', 'Rental Baru')
            ->assertJsonPath('data.user.alamat_mitra', 'Jl. Sudirman No. 5');

        $user->refresh();
        $this->assertNotNull($user->avatar_path);
        Storage::disk('public')->assertExists($user->avatar_path);

        $logoutResponse = $this->withToken($token)->postJson('/api/v1/auth/logout');
        $logoutResponse->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }
}
