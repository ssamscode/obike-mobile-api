<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PasswordResetFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_and_reset_password_end_to_end_flow(): void
    {
        Notification::fake();

        $user = User::create([
            'name' => 'Penyewa Lupa Sandi',
            'email' => 'lupa-sandi@obike.test',
            'password' => 'OldPass123!',
            'role' => 'penyewa',
            'is_active' => true,
        ]);

        // 1. Open /forgot-password with prefilled email
        $this->get('/forgot-password?email=lupa-sandi@obike.test')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/ForgotPassword')
                ->where('prefillEmail', 'lupa-sandi@obike.test')
            );

        // 2. Unknown email shows Indonesian validation error
        $this->post('/forgot-password', ['email' => 'tidak-ada@obike.test'])
            ->assertSessionHasErrors('email');

        // 3. Valid email creates token & flashes local reset_link_preview (array mailer in test)
        $response = $this->post('/forgot-password', ['email' => $user->email]);
        $response->assertRedirect();
        $response->assertSessionHas('success', 'Tautan pengaturan ulang kata sandi telah dikirim ke email Anda.');
        $response->assertSessionHas('reset_link_preview');

        $resetUrl = session('reset_link_preview');
        $this->assertNotEmpty($resetUrl);

        // Extract token from reset URL
        $path = parse_url($resetUrl, PHP_URL_PATH);
        $token = basename((string) $path);

        // 4. Open reset password page
        $this->get($resetUrl)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/ResetPassword')
                ->where('token', $token)
                ->where('email', $user->email)
            );

        // 5. Submit new password -> redirects to /login with success flash
        $this->post('/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'NewStrong123!',
            'password_confirmation' => 'NewStrong123!',
        ])
            ->assertRedirect(route('login'))
            ->assertSessionHas('success', 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.');

        // 6. Login with the new password succeeds
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'NewStrong123!',
        ])->assertRedirect('/penyewa/dashboard');

        $this->assertAuthenticatedAs($user->fresh());
    }
}
