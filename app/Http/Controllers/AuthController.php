<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    public function showRegister(): Response
    {
        return Inertia::render('Auth/Register');
    }

    public function register(Request $request): RedirectResponse
    {
        $input = $request->all();
        $input['no_hp'] = $this->normalizeIndonesianPhone($request->input('no_hp'));

        $validator = Validator::make($input, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'no_hp' => ['required', 'string', 'max:20', 'regex:/^\+628[1-9][0-9]{7,10}$/'],
            'password' => [
                'required',
                'confirmed',
                Password::min(8)->mixedCase()->numbers()->symbols(),
            ],
            'password_confirmation' => ['required'],
            'role' => ['required', 'in:penyewa,mitra'],
            'nama_rental' => ['required_if:role,mitra', 'nullable', 'string', 'max:255'],
            'alamat_lokasi' => ['required_if:role,mitra', 'nullable', 'string', 'max:500'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.unique' => 'Email ini sudah terdaftar. Gunakan email lain.',
            'no_hp.required' => 'Nomor HP wajib diisi.',
            'no_hp.regex' => 'Nomor HP harus diawali angka 8 dan terdiri dari 9–12 digit setelah +62 (contoh: +62 81234567890).',
            'password.required' => 'Kata sandi wajib diisi.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak cocok.',
            'password.min' => 'Kata sandi harus minimal 8 karakter.',
            'password.mixed' => 'Kata sandi wajib mengandung huruf besar (A-Z) dan huruf kecil (a-z).',
            'password.numbers' => 'Kata sandi wajib mengandung minimal satu angka (0-9).',
            'password.symbols' => 'Kata sandi wajib mengandung minimal satu karakter simbol khusus (seperti _, ., @, #, !, $, %).',
            'password_confirmation.required' => 'Konfirmasi kata sandi wajib diisi.',
            'role.required' => 'Silakan pilih jenis akun.',
            'role.in' => 'Jenis akun yang dipilih tidak valid.',
            'nama_rental.required_if' => 'Nama usaha rental wajib diisi.',
            'alamat_lokasi.required_if' => 'Alamat lokasi pengambilan wajib diisi.',
        ]);

        if ($validator->fails()) {
            return redirect()
                ->route('register')
                ->withErrors($validator)
                ->withInput($request->except('password', 'password_confirmation'));
        }

        $validated = $validator->validated();

        User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'no_hp' => $validated['no_hp'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'nama_rental' => $validated['role'] === 'mitra' ? $validated['nama_rental'] : null,
            'alamat_lokasi' => $validated['role'] === 'mitra' ? $validated['alamat_lokasi'] : null,
        ]);

        return redirect()
            ->route('register')
            ->with('success', 'Registrasi berhasil! Akun Anda telah tersimpan di database.');
    }

    public function create(): Response
    {
        return Inertia::render('Auth/Login');
    }

    public function store(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'password.required' => 'Kata sandi wajib diisi.',
        ]);

        $throttleKey = Str::transliterate(Str::lower($credentials['email']) . '|' . $request->ip());

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            return back()->withErrors([
                'email' => "Terlalu banyak percobaan login. Silakan coba lagi dalam {$seconds} detik.",
            ])->onlyInput('email');
        }

        if (! Auth::attempt([
            'email' => $credentials['email'],
            'password' => $credentials['password'],
        ], $request->boolean('remember'))) {
            RateLimiter::hit($throttleKey, 60);

            return back()->withErrors([
                'email' => 'Email atau kata sandi tidak sesuai.',
            ])->onlyInput('email');
        }

        RateLimiter::clear($throttleKey);

        if ($request->user() && $request->user()->is_active === false) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return back()->withErrors([
                'email' => 'Akun Anda sedang dinonaktifkan oleh administrator. Hubungi dukungan O\'BIKE.',
            ])->onlyInput('email');
        }

        $request->session()->regenerate();

        $role = $request->user()?->role ?? 'penyewa';
        $intended = $request->session()->pull('url.intended');

        if (is_string($intended) && $this->isSafeIntendedUrlForRole($intended, $role)) {
            return redirect()->to($intended);
        }

        return redirect()->to($this->dashboardRouteForRole($role));
    }

    public function redirectDashboard(Request $request): RedirectResponse
    {
        $role = $request->user()?->role ?? 'penyewa';

        return redirect()->to($this->dashboardRouteForRole($role));
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()
            ->route('login')
            ->with('success', 'Anda telah berhasil keluar dari akun.');
    }

    private function normalizeIndonesianPhone(?string $rawPhone): string
    {
        $trimmed = trim((string) $rawPhone);
        if ($trimmed === '') {
            return '';
        }

        $digits = preg_replace('/\D+/', '', $trimmed) ?? '';
        $digits = ltrim($digits, '0');

        while (str_starts_with($digits, '62')) {
            $digits = substr($digits, 2);
            $digits = ltrim($digits, '0');
        }

        if ($digits === '') {
            return $trimmed;
        }

        return '+62' . $digits;
    }

    private function isSafeIntendedUrlForRole(string $url, string $role): bool
    {
        $path = parse_url($url, PHP_URL_PATH) ?: '';

        if ($path === '' || str_starts_with($path, '/login') || str_starts_with($path, '/register')) {
            return false;
        }

        if (str_starts_with($path, '/admin/') && $role !== 'admin') {
            return false;
        }

        if (str_starts_with($path, '/mitra/') && $role !== 'mitra') {
            return false;
        }

        if (str_starts_with($path, '/penyewa/') && $role !== 'penyewa') {
            return false;
        }

        return str_starts_with($path, '/booking') || str_starts_with($path, '/katalog');
    }

    private function dashboardRouteForRole(string $role): string
    {
        return match ($role) {
            'mitra' => route('mitra.dashboard'),
            'admin' => route('admin.dashboard'),
            default => route('penyewa.dashboard'),
        };
    }
}
