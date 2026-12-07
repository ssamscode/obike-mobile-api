<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Sepeda;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class AuthApiController extends Controller
{
    use ApiResponse;

    public function splashConfig(): JsonResponse
    {
        $isMaintenance = app()->isDownForMaintenance();

        return $this->successResponse([
            'app_name' => "O'BIKE Mobile",
            'app_version' => '1.0.0',
            'min_supported_version' => '1.0.0',
            'server_status' => $isMaintenance ? 'maintenance' : 'online',
            'is_operational' => ! $isMaintenance,
            'operational_message' => $isMaintenance
                ? "Sistem O'BIKE sedang dalam pemeliharaan."
                : "Layanan O'BIKE beroperasi normal.",
            'theme' => [
                'cream' => '#FAF8F5',
                'sage' => '#54634C',
                'background' => '#FAF8F5',
                'primary' => '#54634C',
            ],
            'server_time' => now()->toIso8601String(),
        ], 'Splash configuration retrieved successfully.');
    }

    public function aboutDeveloper(): JsonResponse
    {
        return $this->successResponse([
            'app_name' => "O'BIKE Mobile",
            'app_version' => '1.0.0',
            'description' => "O'BIKE Mobile adalah aplikasi penyewaan sepeda berbasis Android yang menghubungkan penyewa dengan mitra rental sepeda secara praktis, transparan, dan terintegrasi dengan pembayaran digital serta navigasi lokasi.",
            'tech_stack' => 'Kotlin/Android Studio + Laravel RESTful API + MySQL + Midtrans + Maps',
            'tech_stack_items' => [
                'Kotlin / Android Studio',
                'Laravel RESTful API',
                'MySQL',
                'Midtrans',
                'Maps',
            ],
            'team_members' => [
                [
                    'name' => 'Developer 1',
                    'nim' => '0000000001',
                    'role' => 'Android & UI/UX Developer',
                    'github' => 'https://github.com/obike-dev-1',
                    'avatar_url' => null,
                ],
                [
                    'name' => 'Developer 2',
                    'nim' => '0000000002',
                    'role' => 'Backend & API Engineer',
                    'github' => 'https://github.com/obike-dev-2',
                    'avatar_url' => null,
                ],
                [
                    'name' => 'Developer 3',
                    'nim' => '0000000003',
                    'role' => 'Database & QA Engineer',
                    'github' => 'https://github.com/obike-dev-3',
                    'avatar_url' => null,
                ],
            ],
        ], 'About developer information retrieved successfully.');
    }

    public function register(Request $request): JsonResponse
    {
        $input = $request->all();
        if ($request->filled('no_hp')) {
            $input['no_hp'] = $this->normalizeIndonesianPhone($request->input('no_hp'));
        }

        $passwordRules = ['required', 'string', 'min:8'];
        if ($request->has('password_confirmation')) {
            $passwordRules[] = 'confirmed';
        }

        $validator = Validator::make($input, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => $passwordRules,
            'no_hp' => ['required', 'string', 'max:20', 'regex:/^\+628[1-9][0-9]{7,10}$/'],
            'role' => ['required', 'in:penyewa,mitra'],
            'nama_rental' => ['nullable', 'string', 'max:255'],
            'alamat_mitra' => ['nullable', 'string', 'max:1000'],
            'alamat_lokasi' => ['nullable', 'string', 'max:500'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.unique' => 'Email ini sudah terdaftar. Gunakan email lain.',
            'password.required' => 'Kata sandi wajib diisi.',
            'password.min' => 'Kata sandi harus minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak cocok.',
            'no_hp.required' => 'Nomor HP wajib diisi.',
            'no_hp.regex' => 'Nomor HP harus diawali angka 8 dan terdiri dari 9-12 digit setelah +62.',
            'role.required' => 'Silakan pilih jenis akun.',
            'role.in' => 'Jenis akun harus penyewa atau mitra.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi registrasi gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();
        $isMitra = $validated['role'] === 'mitra';
        $alamatMitra = $validated['alamat_mitra'] ?? $validated['alamat_lokasi'] ?? null;
        $alamatLokasi = $validated['alamat_lokasi'] ?? $validated['alamat_mitra'] ?? null;

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'no_hp' => $validated['no_hp'],
            'role' => $validated['role'],
            'is_active' => true,
            'nama_rental' => $isMitra ? ($validated['nama_rental'] ?? null) : null,
            'alamat_mitra' => $isMitra ? $alamatMitra : null,
            'alamat_lokasi' => $isMitra ? $alamatLokasi : null,
            'latitude' => $isMitra && isset($validated['latitude']) ? (float) $validated['latitude'] : null,
            'longitude' => $isMitra && isset($validated['longitude']) ? (float) $validated['longitude'] : null,
        ]);

        $user->refresh();

        $deviceName = $validated['device_name'] ?? 'obike-mobile';
        $token = $user->createToken($deviceName)->plainTextToken;

        return $this->successResponse([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => $this->formatUser($user),
        ], 'Registrasi berhasil.', 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ], [
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'password.required' => 'Kata sandi wajib diisi.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi login gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();
        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return $this->errorResponse('Email atau kata sandi tidak sesuai.', 401);
        }

        if ($user->is_active !== true) {
            return $this->errorResponse(
                "Akun Anda sedang dinonaktifkan oleh administrator. Hubungi dukungan O'BIKE.",
                403
            );
        }

        $deviceName = $validated['device_name'] ?? 'obike-mobile';
        $user->tokens()->where('name', $deviceName)->delete();

        $token = $user->createToken($deviceName)->plainTextToken;

        return $this->successResponse([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => $this->formatUser($user),
        ], 'Login berhasil.');
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'string', 'email'],
        ], [
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi email gagal.', 422, $validator->errors());
        }

        $user = User::where('email', $validator->validated()['email'])->first();

        if (! $user) {
            return $this->errorResponse('Kami tidak dapat menemukan akun dengan alamat email tersebut.', 404);
        }

        $token = Password::broker()->createToken($user);
        $user->sendPasswordResetNotification($token);

        $data = [
            'email' => $user->email,
        ];

        if (app()->isLocal() || in_array(config('mail.default'), ['log', 'array'], true)) {
            $data['reset_token_preview'] = $token;
            $data['reset_link_preview'] = route('password.reset', [
                'token' => $token,
                'email' => $user->email,
            ]);
        }

        return $this->successResponse(
            $data,
            'Tautan pengaturan ulang kata sandi telah dikirim ke email Anda.'
        );
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return $this->successResponse([
            'user' => $this->formatUser($user),
            'stats' => $this->buildRoleStats($user),
        ], 'Profil pengguna berhasil diambil.');
    }

    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $input = $request->all();
        if ($request->filled('no_hp')) {
            $input['no_hp'] = $this->normalizeIndonesianPhone($request->input('no_hp'));
        }

        $validator = Validator::make($input, [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'no_hp' => ['sometimes', 'required', 'string', 'max:20', 'regex:/^\+628[1-9][0-9]{7,10}$/'],
            'nama_rental' => ['sometimes', 'nullable', 'string', 'max:255'],
            'alamat_mitra' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'alamat_lokasi' => ['sometimes', 'nullable', 'string', 'max:500'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'rekening_mitra' => ['sometimes', 'nullable', 'string', 'max:255'],
            'avatar' => ['sometimes', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'name.required' => 'Nama lengkap tidak boleh kosong.',
            'no_hp.required' => 'Nomor HP tidak boleh kosong.',
            'no_hp.regex' => 'Nomor HP harus diawali angka 8 dan terdiri dari 9-12 digit setelah +62.',
            'latitude.between' => 'Koordinat latitude tidak valid.',
            'longitude.between' => 'Koordinat longitude tidak valid.',
            'avatar.image' => 'File yang diunggah harus berupa gambar.',
            'avatar.mimes' => 'Format foto profil harus JPG, JPEG, PNG, atau WEBP.',
            'avatar.max' => 'Ukuran foto profil maksimal 2 MB.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi pembaruan profil gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();
        $updateData = [];

        foreach (['name', 'no_hp', 'nama_rental', 'alamat_mitra', 'alamat_lokasi', 'rekening_mitra'] as $field) {
            if (array_key_exists($field, $validated)) {
                $updateData[$field] = $validated[$field];
            }
        }

        if (array_key_exists('alamat_mitra', $validated) && ! array_key_exists('alamat_lokasi', $validated)) {
            $updateData['alamat_lokasi'] = $validated['alamat_mitra'];
        } elseif (array_key_exists('alamat_lokasi', $validated) && ! array_key_exists('alamat_mitra', $validated)) {
            $updateData['alamat_mitra'] = $validated['alamat_lokasi'];
        }

        if (array_key_exists('latitude', $validated)) {
            $updateData['latitude'] = $validated['latitude'] !== null && $validated['latitude'] !== ''
                ? (float) $validated['latitude']
                : null;
        }

        if (array_key_exists('longitude', $validated)) {
            $updateData['longitude'] = $validated['longitude'] !== null && $validated['longitude'] !== ''
                ? (float) $validated['longitude']
                : null;
        }

        if ($request->hasFile('avatar')) {
            if ($user->avatar_path && Storage::disk('public')->exists($user->avatar_path)) {
                Storage::disk('public')->delete($user->avatar_path);
            }

            $updateData['avatar_path'] = $request->file('avatar')->store('avatars', 'public');
        }

        if ($updateData !== []) {
            $user->update($updateData);
            $user->refresh();
        }

        return $this->successResponse([
            'user' => $this->formatUser($user),
        ], 'Profil berhasil diperbarui.');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return $this->successResponse(null, 'Anda telah berhasil keluar dari akun.');
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'no_hp' => $user->no_hp,
            'role' => $user->role,
            'is_active' => (bool) $user->is_active,
            'is_verified_mitra' => (bool) $user->is_verified_mitra,
            'nama_rental' => $user->nama_rental,
            'alamat_lokasi' => $user->alamat_lokasi,
            'alamat_mitra' => $user->alamat_mitra,
            'latitude' => $user->latitude,
            'longitude' => $user->longitude,
            'rekening_mitra' => $user->rekening_mitra,
            'avatar_path' => $user->avatar_path,
            'avatar_url' => $user->avatar_url,
            'google_maps_url' => $user->google_maps_url,
            'created_at' => $user->created_at?->toIso8601String(),
            'updated_at' => $user->updated_at?->toIso8601String(),
        ];
    }

    private function buildRoleStats(User $user): array
    {
        if ($user->role === 'mitra') {
            $mitraBookingQuery = Booking::whereHas('sepeda', fn ($q) => $q->where('mitra_id', $user->id));

            return [
                'role' => 'mitra',
                'total_sepeda' => Sepeda::where('mitra_id', $user->id)->count(),
                'sepeda_tersedia' => Sepeda::where('mitra_id', $user->id)->where('status', 'tersedia')->count(),
                'total_bookings' => (clone $mitraBookingQuery)->count(),
                'active_bookings' => (clone $mitraBookingQuery)->activeSchedule()->count(),
                'completed_bookings' => (clone $mitraBookingQuery)->where('status', Booking::STATUS_SELESAI)->count(),
            ];
        }

        if ($user->role === 'admin') {
            return [
                'role' => 'admin',
                'total_users' => User::count(),
                'total_mitra' => User::where('role', 'mitra')->count(),
                'total_sepeda' => Sepeda::count(),
                'total_bookings' => Booking::count(),
            ];
        }

        $penyewaBookingQuery = Booking::where('penyewa_id', $user->id);

        return [
            'role' => 'penyewa',
            'total_bookings' => (clone $penyewaBookingQuery)->count(),
            'active_bookings' => (clone $penyewaBookingQuery)->activeSchedule()->count(),
            'menunggu_pembayaran' => (clone $penyewaBookingQuery)->where('status', Booking::STATUS_MENUNGGU_PEMBAYARAN)->count(),
            'completed_bookings' => (clone $penyewaBookingQuery)->where('status', Booking::STATUS_SELESAI)->count(),
            'cancelled_bookings' => (clone $penyewaBookingQuery)->where('status', Booking::STATUS_DIBATALKAN)->count(),
        ];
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
}
