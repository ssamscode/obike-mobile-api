<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Sepeda;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SepedaApiController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Sepeda::with('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('nama_sepeda', 'like', "%{$search}%")
                    ->orWhere('kode_unit', 'like', "%{$search}%")
                    ->orWhere('merk', 'like', "%{$search}%")
                    ->orWhere('lokasi_rental', 'like', "%{$search}%")
                    ->orWhere('lokasi_parkir', 'like', "%{$search}%")
                    ->orWhere('alamat_lengkap', 'like', "%{$search}%");
            });
        }

        if ($request->filled('jenis') && $request->input('jenis') !== 'Semua') {
            $query->where('jenis', $request->input('jenis'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('mitra_id')) {
            $query->where('mitra_id', $request->integer('mitra_id'));
        }

        $query->orderByRaw("CASE WHEN status = 'tersedia' THEN 0 WHEN status = 'dibooking' THEN 1 ELSE 2 END")
            ->orderBy('nama_sepeda');

        $perPage = max(1, min(100, (int) $request->input('per_page', 15)));
        $paginated = $query->paginate($perPage);

        return $this->successResponse([
            'items' => collect($paginated->items())->map(fn (Sepeda $sepeda) => $this->formatSepeda($sepeda))->values(),
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
            'jenis_options' => Sepeda::JENIS_OPTIONS,
        ], 'Daftar sepeda berhasil diambil.');
    }

    public function show(int $id): JsonResponse
    {
        $sepeda = Sepeda::with('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path')
            ->find($id);

        if (! $sepeda) {
            return $this->errorResponse('Unit sepeda tidak ditemukan.', 404);
        }

        $bookedSlots = Booking::query()
            ->where('sepeda_id', $sepeda->id)
            ->activeSchedule()
            ->where('waktu_selesai', '>', now())
            ->orderBy('waktu_mulai')
            ->get(['id', 'waktu_mulai', 'waktu_selesai', 'status'])
            ->map(fn (Booking $item) => [
                'id' => $item->id,
                'waktu_mulai' => $item->waktu_mulai?->toIso8601String(),
                'waktu_selesai' => $item->waktu_selesai?->toIso8601String(),
                'label' => $item->waktu_mulai && $item->waktu_selesai
                    ? $item->waktu_mulai->format('d M Y, H:i') . ' - ' . $item->waktu_selesai->format('H:i')
                    : '-',
                'status' => $item->status,
            ])
            ->values();

        return $this->successResponse([
            'sepeda' => $this->formatSepeda($sepeda),
            'booked_slots' => $bookedSlots,
            'service_fee_rate' => Booking::SERVICE_FEE_RATE,
        ], 'Detail unit sepeda berhasil diambil.');
    }

    public function mitraIndex(Request $request): JsonResponse
    {
        $query = Sepeda::with('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path')
            ->where('mitra_id', $request->user()->id);

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('nama_sepeda', 'like', "%{$search}%")
                    ->orWhere('kode_unit', 'like', "%{$search}%")
                    ->orWhere('merk', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('jenis') && $request->input('jenis') !== 'Semua') {
            $query->where('jenis', $request->input('jenis'));
        }

        $sepedas = $query->latest()->get()->map(fn (Sepeda $sepeda) => $this->formatSepeda($sepeda))->values();

        return $this->successResponse([
            'items' => $sepedas,
            'total' => $sepedas->count(),
            'jenis_options' => Sepeda::JENIS_OPTIONS,
        ], 'Daftar armada sepeda mitra berhasil diambil.');
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $input = $this->mergeSpecDetailInput($request->all());

        $validator = Validator::make($input, [
            'kode_unit' => ['nullable', 'string', 'max:40', 'unique:sepedas,kode_unit'],
            'nama_sepeda' => ['required', 'string', 'max:255'],
            'jenis' => ['required', Rule::in(Sepeda::JENIS_OPTIONS)],
            'merk' => ['required', 'string', 'max:120'],
            'frame' => ['nullable', 'string', 'max:150'],
            'transmisi' => ['nullable', 'string', 'max:150'],
            'ukuran_ban' => ['nullable', 'string', 'max:100'],
            'rem' => ['nullable', 'string', 'max:150'],
            'kapasitas_baterai' => ['nullable', 'string', 'max:150'],
            'kelengkapan' => ['nullable', 'string', 'max:255'],
            'deskripsi' => ['nullable', 'string', 'max:1000'],
            'tarif_per_jam' => ['required', 'integer', 'min:1000', 'max:1000000'],
            'min_durasi_jam' => ['nullable', 'integer', 'min:1', 'max:72'],
            'max_durasi_jam' => ['nullable', 'integer', 'min:1', 'max:168'],
            'lokasi_rental' => ['nullable', 'string', 'max:255'],
            'lokasi_parkir' => ['nullable', 'string', 'max:255'],
            'alamat_lengkap' => ['nullable', 'string', 'max:1000'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'status' => ['nullable', Rule::in(['tersedia', 'tidak_tersedia'])],
            'gambar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'kode_unit.unique' => 'Kode unit sudah digunakan oleh sepeda lain.',
            'nama_sepeda.required' => 'Nama sepeda wajib diisi.',
            'jenis.required' => 'Kategori sepeda wajib dipilih.',
            'jenis.in' => 'Kategori sepeda tidak valid.',
            'merk.required' => 'Merek sepeda wajib diisi.',
            'tarif_per_jam.required' => 'Tarif sewa per jam wajib diisi.',
            'tarif_per_jam.min' => 'Tarif sewa minimal Rp 1.000 per jam.',
            'gambar.image' => 'Foto sepeda harus berupa gambar.',
            'gambar.mimes' => 'Format foto sepeda hanya mendukung JPG, JPEG, PNG, atau WEBP.',
            'gambar.max' => 'Ukuran foto sepeda maksimal 2 MB.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi penambahan sepeda gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();
        $minDurasi = (int) ($validated['min_durasi_jam'] ?? 1);
        $maxDurasi = (int) ($validated['max_durasi_jam'] ?? 72);

        if ($maxDurasi < $minDurasi) {
            return $this->errorResponse('Durasi maksimal harus lebih besar atau sama dengan durasi minimal.', 422, [
                'max_durasi_jam' => ['Durasi maksimal harus lebih besar atau sama dengan durasi minimal.'],
            ]);
        }

        $lokasiRental = $validated['lokasi_rental'] ?? $validated['lokasi_parkir'] ?? $user->nama_rental ?? 'Lokasi Mitra';
        $lokasiParkir = $validated['lokasi_parkir'] ?? $lokasiRental;

        $specDetail = $this->extractSpecDetail($validated);
        $specSummary = $this->buildSpecSummary($specDetail);

        $gambarPath = null;
        $fotoUrl = null;
        if ($request->hasFile('gambar')) {
            $gambarPath = $request->file('gambar')->store('sepeda', 'public');
            $fotoUrl = Storage::disk('public')->url($gambarPath);
        }

        $kodeUnit = ! empty($validated['kode_unit'])
            ? strtoupper(trim($validated['kode_unit']))
            : $this->generateKodeUnit();

        $sepeda = Sepeda::create([
            'mitra_id' => $user->id,
            'kode_unit' => $kodeUnit,
            'nama_sepeda' => $validated['nama_sepeda'],
            'jenis' => $validated['jenis'],
            'merk' => $validated['merk'],
            'spesifikasi' => $specSummary,
            'spesifikasi_detail' => $specDetail,
            'deskripsi' => $validated['deskripsi'] ?? null,
            'tarif_per_jam' => (int) $validated['tarif_per_jam'],
            'min_durasi_jam' => $minDurasi,
            'max_durasi_jam' => $maxDurasi,
            'lokasi_rental' => $lokasiRental,
            'lokasi_parkir' => $lokasiParkir,
            'alamat_lengkap' => $validated['alamat_lengkap'] ?? $user->alamat_mitra ?? $user->alamat_lokasi,
            'latitude' => isset($validated['latitude']) && $validated['latitude'] !== '' ? (float) $validated['latitude'] : $user->latitude,
            'longitude' => isset($validated['longitude']) && $validated['longitude'] !== '' ? (float) $validated['longitude'] : $user->longitude,
            'gambar_path' => $gambarPath,
            'foto_url' => $fotoUrl,
            'status' => $validated['status'] ?? 'tersedia',
        ]);

        $sepeda->load('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path');

        return $this->successResponse([
            'sepeda' => $this->formatSepeda($sepeda),
        ], 'Unit sepeda baru berhasil ditambahkan ke armada Anda.', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $sepeda = Sepeda::find($id);
        if (! $sepeda) {
            return $this->errorResponse('Unit sepeda tidak ditemukan.', 404);
        }

        if ($request->user()->role !== 'admin' && $sepeda->mitra_id !== $request->user()->id) {
            return $this->errorResponse('Anda tidak memiliki izin untuk mengelola unit sepeda milik mitra lain.', 403);
        }

        $input = $this->mergeSpecDetailInput($request->all());

        $validator = Validator::make($input, [
            'kode_unit' => ['sometimes', 'nullable', 'string', 'max:40', Rule::unique('sepedas', 'kode_unit')->ignore($sepeda->id)],
            'nama_sepeda' => ['sometimes', 'required', 'string', 'max:255'],
            'jenis' => ['sometimes', 'required', Rule::in(Sepeda::JENIS_OPTIONS)],
            'merk' => ['sometimes', 'required', 'string', 'max:120'],
            'frame' => ['sometimes', 'nullable', 'string', 'max:150'],
            'transmisi' => ['sometimes', 'nullable', 'string', 'max:150'],
            'ukuran_ban' => ['sometimes', 'nullable', 'string', 'max:100'],
            'rem' => ['sometimes', 'nullable', 'string', 'max:150'],
            'kapasitas_baterai' => ['sometimes', 'nullable', 'string', 'max:150'],
            'kelengkapan' => ['sometimes', 'nullable', 'string', 'max:255'],
            'deskripsi' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'tarif_per_jam' => ['sometimes', 'required', 'integer', 'min:1000', 'max:1000000'],
            'min_durasi_jam' => ['sometimes', 'required', 'integer', 'min:1', 'max:72'],
            'max_durasi_jam' => ['sometimes', 'required', 'integer', 'min:1', 'max:168'],
            'lokasi_rental' => ['sometimes', 'required', 'string', 'max:255'],
            'lokasi_parkir' => ['sometimes', 'nullable', 'string', 'max:255'],
            'alamat_lengkap' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'status' => ['sometimes', 'required', Rule::in(['tersedia', 'tidak_tersedia'])],
            'gambar' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi pembaruan sepeda gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();
        $minDurasi = array_key_exists('min_durasi_jam', $validated) ? (int) $validated['min_durasi_jam'] : (int) ($sepeda->min_durasi_jam ?? 1);
        $maxDurasi = array_key_exists('max_durasi_jam', $validated) ? (int) $validated['max_durasi_jam'] : (int) ($sepeda->max_durasi_jam ?? 72);

        if ($maxDurasi < $minDurasi) {
            return $this->errorResponse('Durasi maksimal harus lebih besar atau sama dengan durasi minimal.', 422, [
                'max_durasi_jam' => ['Durasi maksimal harus lebih besar atau sama dengan durasi minimal.'],
            ]);
        }

        $updateData = [];

        if (! empty($validated['kode_unit'])) {
            $updateData['kode_unit'] = strtoupper(trim($validated['kode_unit']));
        }

        foreach (['nama_sepeda', 'jenis', 'merk', 'deskripsi', 'lokasi_rental', 'lokasi_parkir', 'alamat_lengkap'] as $field) {
            if (array_key_exists($field, $validated)) {
                $updateData[$field] = $validated[$field];
            }
        }

        if (array_key_exists('tarif_per_jam', $validated)) {
            $updateData['tarif_per_jam'] = (int) $validated['tarif_per_jam'];
        }
        if (array_key_exists('min_durasi_jam', $validated)) {
            $updateData['min_durasi_jam'] = $minDurasi;
        }
        if (array_key_exists('max_durasi_jam', $validated)) {
            $updateData['max_durasi_jam'] = $maxDurasi;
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

        if (array_key_exists('status', $validated)) {
            $updateData['status'] = $sepeda->status === 'dibooking' ? 'dibooking' : $validated['status'];
        }

        $specKeys = ['frame', 'transmisi', 'ukuran_ban', 'rem', 'kapasitas_baterai', 'kelengkapan'];
        $hasSpecChanges = false;
        $currentSpec = is_array($sepeda->spesifikasi_detail) ? $sepeda->spesifikasi_detail : [];
        foreach ($specKeys as $specKey) {
            if (array_key_exists($specKey, $validated)) {
                $currentSpec[$specKey] = $validated[$specKey];
                $hasSpecChanges = true;
            }
        }

        if ($hasSpecChanges) {
            $specDetail = $this->extractSpecDetail($currentSpec);
            $updateData['spesifikasi_detail'] = $specDetail;
            $updateData['spesifikasi'] = $this->buildSpecSummary($specDetail);
        }

        if ($request->hasFile('gambar')) {
            if ($sepeda->gambar_path && Storage::disk('public')->exists($sepeda->gambar_path)) {
                Storage::disk('public')->delete($sepeda->gambar_path);
            }
            $gambarPath = $request->file('gambar')->store('sepeda', 'public');
            $updateData['gambar_path'] = $gambarPath;
            $updateData['foto_url'] = Storage::disk('public')->url($gambarPath);
        }

        if ($updateData !== []) {
            $sepeda->update($updateData);
            $sepeda->refresh();
        }

        $sepeda->load('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path');

        return $this->successResponse([
            'sepeda' => $this->formatSepeda($sepeda),
        ], 'Data unit sepeda berhasil diperbarui.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $sepeda = Sepeda::find($id);
        if (! $sepeda) {
            return $this->errorResponse('Unit sepeda tidak ditemukan.', 404);
        }

        if ($request->user()->role !== 'admin' && $sepeda->mitra_id !== $request->user()->id) {
            return $this->errorResponse('Anda tidak memiliki izin untuk menghapus unit sepeda milik mitra lain.', 403);
        }

        $hasActiveBookings = Booking::where('sepeda_id', $sepeda->id)
            ->activeSchedule()
            ->exists();

        if ($hasActiveBookings) {
            return $this->errorResponse(
                'Unit sepeda tidak dapat dihapus karena masih memiliki pesanan aktif atau sedang dibayar.',
                422
            );
        }

        if ($sepeda->gambar_path && Storage::disk('public')->exists($sepeda->gambar_path)) {
            Storage::disk('public')->delete($sepeda->gambar_path);
        }

        $sepeda->delete();

        return $this->successResponse(null, 'Unit sepeda berhasil dihapus dari armada.');
    }

    private function formatSepeda(Sepeda $sepeda): array
    {
        $imageUrl = $sepeda->gambar_path
            ? asset('storage/' . ltrim($sepeda->gambar_path, '/'))
            : $sepeda->foto_url;

        return [
            'id' => $sepeda->id,
            'mitra_id' => $sepeda->mitra_id,
            'kode_unit' => $sepeda->kode_unit,
            'nama_sepeda' => $sepeda->nama_sepeda,
            'jenis' => $sepeda->jenis,
            'merk' => $sepeda->merk,
            'spesifikasi' => $sepeda->spesifikasi,
            'spesifikasi_detail' => $sepeda->spesifikasi_detail ?? [],
            'deskripsi' => $sepeda->deskripsi,
            'tarif_per_jam' => (int) $sepeda->tarif_per_jam,
            'min_durasi_jam' => (int) ($sepeda->min_durasi_jam ?? 1),
            'max_durasi_jam' => (int) ($sepeda->max_durasi_jam ?? 72),
            'lokasi_rental' => $sepeda->lokasi_rental,
            'lokasi_parkir' => $sepeda->lokasi_parkir,
            'alamat_lengkap' => $sepeda->alamat_lengkap,
            'latitude' => $sepeda->latitude,
            'longitude' => $sepeda->longitude,
            'google_maps_url' => $sepeda->google_maps_url,
            'image_url' => $imageUrl,
            'foto_url' => $sepeda->display_foto_url,
            'status' => $sepeda->status,
            'status_label' => $sepeda->status_label,
            'is_available' => $sepeda->is_available,
            'mitra' => $sepeda->relationLoaded('mitra') && $sepeda->mitra ? [
                'id' => $sepeda->mitra->id,
                'name' => $sepeda->mitra->name,
                'nama_rental' => $sepeda->mitra->nama_rental,
                'alamat_lokasi' => $sepeda->mitra->alamat_lokasi,
                'alamat_mitra' => $sepeda->mitra->alamat_mitra,
                'no_hp' => $sepeda->mitra->no_hp,
                'latitude' => $sepeda->mitra->latitude,
                'longitude' => $sepeda->mitra->longitude,
                'google_maps_url' => $sepeda->mitra->google_maps_url,
                'avatar_url' => $sepeda->mitra->avatar_url,
            ] : null,
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function mergeSpecDetailInput(array $input): array
    {
        if (! isset($input['spesifikasi_detail'])) {
            return $input;
        }

        $detail = $input['spesifikasi_detail'];
        if (is_string($detail)) {
            $decoded = json_decode($detail, true);
            $detail = is_array($decoded) ? $decoded : [];
        }

        if (is_array($detail)) {
            foreach (['frame', 'transmisi', 'ukuran_ban', 'rem', 'kapasitas_baterai', 'kelengkapan'] as $key) {
                if (! array_key_exists($key, $input) && array_key_exists($key, $detail)) {
                    $input[$key] = $detail[$key];
                }
            }
        }

        return $input;
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, string|null>
     */
    private function extractSpecDetail(array $validated): array
    {
        return [
            'frame' => $validated['frame'] ?? null,
            'transmisi' => $validated['transmisi'] ?? null,
            'ukuran_ban' => $validated['ukuran_ban'] ?? null,
            'rem' => $validated['rem'] ?? null,
            'kapasitas_baterai' => $validated['kapasitas_baterai'] ?? null,
            'kelengkapan' => $validated['kelengkapan'] ?? null,
        ];
    }

    /**
     * @param  array<string, string|null>  $detail
     */
    private function buildSpecSummary(array $detail): string
    {
        $parts = [];
        if (! empty($detail['frame'])) {
            $parts[] = 'Rangka ' . $detail['frame'];
        }
        if (! empty($detail['transmisi'])) {
            $parts[] = $detail['transmisi'];
        }
        if (! empty($detail['ukuran_ban'])) {
            $parts[] = 'Ban ' . $detail['ukuran_ban'];
        }
        if (! empty($detail['rem'])) {
            $parts[] = 'Rem ' . $detail['rem'];
        }
        if (! empty($detail['kapasitas_baterai'])) {
            $parts[] = 'Baterai ' . $detail['kapasitas_baterai'];
        }
        if (! empty($detail['kelengkapan'])) {
            $parts[] = 'Kelengkapan: ' . $detail['kelengkapan'];
        }

        return implode(', ', $parts);
    }

    private function generateKodeUnit(): string
    {
        do {
            $code = 'OBK-' . strtoupper(Str::random(4));
        } while (Sepeda::where('kode_unit', $code)->exists());

        return $code;
    }
}
