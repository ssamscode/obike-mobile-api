<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Pembayaran;
use App\Models\Sepeda;
use App\Services\MidtransService;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class BookingApiController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly MidtransService $midtrans,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Booking::with([
            'sepeda.mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path',
            'penyewa:id,name,email,no_hp,avatar_path',
            'pembayaran.verifier:id,name',
        ]);

        if ($user->role === 'penyewa') {
            $query->where('penyewa_id', $user->id);
        } elseif ($user->role === 'mitra') {
            $query->whereHas('sepeda', fn ($q) => $q->where('mitra_id', $user->id));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $bookings = $query->latest()->get()->map(fn (Booking $booking) => $this->formatBooking($booking))->values();

        return $this->successResponse([
            'items' => $bookings,
            'total' => $bookings->count(),
        ], 'Daftar pesanan berhasil diambil.');
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $booking = Booking::with([
            'sepeda.mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path',
            'penyewa:id,name,email,no_hp,avatar_path',
            'pembayaran.verifier:id,name',
        ])->find($id);

        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        $isOwner = $booking->penyewa_id === $user->id;
        $isAdmin = $user->role === 'admin';
        $isBikeMitra = $user->role === 'mitra' && $booking->sepeda?->mitra_id === $user->id;

        if (! $isOwner && ! $isAdmin && ! $isBikeMitra) {
            return $this->errorResponse('Anda tidak memiliki izin untuk melihat detail pesanan ini.', 403);
        }

        return $this->successResponse([
            'booking' => $this->formatBooking($booking),
        ], 'Detail E-Ticket pesanan berhasil diambil.');
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $waktuMulaiInput = $request->input('waktu_mulai');
        $waktuSelesaiInput = $request->input('waktu_selesai');
        $durasiJamInput = $request->input('durasi_jam');

        if (! $waktuMulaiInput && $request->filled(['tanggal_sewa', 'jam_mulai'])) {
            $waktuMulaiInput = trim((string) $request->input('tanggal_sewa')) . ' ' . trim((string) $request->input('jam_mulai'));
        }

        if ($waktuMulaiInput && ! $waktuSelesaiInput && is_numeric($durasiJamInput) && (int) $durasiJamInput >= 1) {
            try {
                $waktuSelesaiInput = Carbon::parse($waktuMulaiInput)
                    ->addHours((int) $durasiJamInput)
                    ->format('Y-m-d H:i:s');
            } catch (Throwable) {
                // Handled by date validation below.
            }
        }

        $validator = Validator::make([
            'sepeda_id' => $request->input('sepeda_id'),
            'waktu_mulai' => $waktuMulaiInput,
            'waktu_selesai' => $waktuSelesaiInput,
            'catatan' => $request->input('catatan'),
        ], [
            'sepeda_id' => ['required', 'integer', 'exists:sepedas,id'],
            'waktu_mulai' => ['required', 'date'],
            'waktu_selesai' => ['required', 'date', 'after:waktu_mulai'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ], [
            'sepeda_id.required' => 'Unit sepeda wajib dipilih.',
            'sepeda_id.exists' => 'Unit sepeda yang dipilih tidak ditemukan.',
            'waktu_mulai.required' => 'Waktu mulai sewa wajib diisi.',
            'waktu_mulai.date' => 'Format waktu mulai sewa tidak valid.',
            'waktu_selesai.required' => 'Waktu selesai sewa wajib diisi.',
            'waktu_selesai.date' => 'Format waktu selesai sewa tidak valid.',
            'waktu_selesai.after' => 'Waktu selesai sewa harus lebih akhir dari waktu mulai.',
            'catatan.max' => 'Catatan maksimal 500 karakter.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi pembuatan pesanan gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();
        $waktuMulai = Carbon::parse($validated['waktu_mulai']);
        $waktuSelesai = Carbon::parse($validated['waktu_selesai']);

        if ($waktuMulai->lt(now()->subMinute())) {
            return $this->errorResponse('Waktu mulai sewa tidak boleh berada di masa lalu.', 422, [
                'waktu_mulai' => ['Waktu mulai sewa tidak boleh berada di masa lalu.'],
            ]);
        }

        $durasiJam = max(1, (int) ceil($waktuMulai->diffInMinutes($waktuSelesai) / 60));

        try {
            $booking = DB::transaction(function () use ($user, $validated, $waktuMulai, $waktuSelesai, $durasiJam): Booking {
                /** @var Sepeda $sepeda */
                $sepeda = Sepeda::whereKey($validated['sepeda_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($sepeda->mitra_id !== null && (int) $sepeda->mitra_id === (int) $user->id) {
                    throw ValidationException::withMessages([
                        'sepeda_id' => 'Anda tidak dapat menyewa unit sepeda milik Anda sendiri.',
                    ]);
                }

                if ($sepeda->status !== 'tersedia') {
                    $statusMessage = $sepeda->status === 'dibooking'
                        ? 'Unit sepeda ini sedang disewa oleh pengguna lain dan tidak dapat dipesan saat ini.'
                        : 'Unit sepeda ini sedang tidak tersedia untuk disewa.';

                    throw ValidationException::withMessages([
                        'sepeda_id' => $statusMessage,
                    ]);
                }

                $minDurasi = max(1, (int) ($sepeda->min_durasi_jam ?? 1));
                $maxDurasi = max($minDurasi, (int) ($sepeda->max_durasi_jam ?? 72));

                if ($durasiJam < $minDurasi) {
                    throw ValidationException::withMessages([
                        'durasi_jam' => "Durasi sewa minimal untuk unit ini adalah {$minDurasi} jam.",
                    ]);
                }

                if ($durasiJam > $maxDurasi) {
                    throw ValidationException::withMessages([
                        'durasi_jam' => "Durasi sewa maksimal untuk unit ini adalah {$maxDurasi} jam.",
                    ]);
                }

                $conflictingBooking = Booking::query()
                    ->where('sepeda_id', $sepeda->id)
                    ->activeSchedule()
                    ->where('waktu_mulai', '<', $waktuSelesai)
                    ->where('waktu_selesai', '>', $waktuMulai)
                    ->orderBy('waktu_mulai')
                    ->first();

                if ($conflictingBooking) {
                    $rangeText = $conflictingBooking->waktu_mulai && $conflictingBooking->waktu_selesai
                        ? $conflictingBooking->waktu_mulai->format('d M Y H:i') . ' - ' . $conflictingBooking->waktu_selesai->format('d M Y H:i')
                        : 'jadwal aktif lainnya';

                    throw ValidationException::withMessages([
                        'waktu_mulai' => "Jadwal yang Anda pilih bentrok dengan pesanan aktif pada unit ini ({$rangeText}). Silakan pilih waktu atau unit lain.",
                    ]);
                }

                $pricing = Booking::calculatePricing((int) $sepeda->tarif_per_jam, $durasiJam);

                $booking = Booking::create([
                    'kode_booking' => $this->generateKodeBooking(),
                    'penyewa_id' => $user->id,
                    'sepeda_id' => $sepeda->id,
                    'tanggal_sewa' => $waktuMulai->toDateString(),
                    'jam_mulai' => $waktuMulai->format('H:i:s'),
                    'jam_selesai' => $waktuSelesai->format('H:i:s'),
                    'waktu_mulai' => $waktuMulai,
                    'waktu_selesai' => $waktuSelesai,
                    'durasi_jam' => $durasiJam,
                    'biaya_sewa' => $pricing['biaya_sewa'],
                    'service_fee' => $pricing['service_fee'],
                    'total_biaya' => $pricing['total_biaya'],
                    'total_bayar' => $pricing['total_biaya'],
                    'status' => Booking::STATUS_MENUNGGU_PEMBAYARAN,
                    'catatan' => $validated['catatan'] ?? null,
                ]);

                $sepeda->update(['status' => 'dibooking']);

                return $booking;
            });
        } catch (ValidationException $e) {
            return $this->errorResponse($e->getMessage(), 422, $e->errors());
        }

        $booking->load([
            'sepeda.mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,no_hp,latitude,longitude,avatar_path',
            'penyewa:id,name,email,no_hp,avatar_path',
            'pembayaran',
        ]);

        return $this->successResponse([
            'booking' => $this->formatBooking($booking),
        ], 'Pesanan berhasil dibuat! Silakan lanjutkan ke tahap pembayaran.', 201);
    }

    public function payMidtrans(Request $request, int $id): JsonResponse
    {
        $booking = Booking::with(['pembayaran', 'sepeda.mitra', 'penyewa'])->find($id);
        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        if ($booking->penyewa_id !== $user->id) {
            return $this->errorResponse('Anda tidak memiliki izin untuk membayar pesanan ini.', 403);
        }

        $validator = Validator::make($request->all(), [
            'bukti_transfer' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'catatan_pelanggan' => ['nullable', 'string', 'max:500'],
        ], [
            'bukti_transfer.mimes' => 'Format bukti transfer harus JPG, JPEG, PNG, atau WEBP.',
            'bukti_transfer.max' => 'Ukuran bukti transfer maksimal 2 MB.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi pembayaran Midtrans gagal.', 422, $validator->errors());
        }

        if ($booking->status === Booking::STATUS_DIBATALKAN || $booking->status === Booking::STATUS_SELESAI) {
            return $this->errorResponse('Pesanan dengan status saat ini tidak dapat dibayar.', 422);
        }

        $proofPath = null;
        if ($request->hasFile('bukti_transfer')) {
            $existingProof = $booking->pembayaran?->bukti_transfer;
            $proofPath = $request->file('bukti_transfer')->store('bukti-pembayaran', 'public');
            if ($existingProof && ! str_starts_with($existingProof, 'http') && Storage::disk('public')->exists($existingProof)) {
                Storage::disk('public')->delete($existingProof);
            }
        }

        $existing = $booking->pembayaran;
        $canReuseToken = $existing
            && $existing->snap_token
            && $existing->midtrans_order_id
            && $existing->status_verifikasi !== Pembayaran::STATUS_DITOLAK
            && ! in_array($existing->transaction_status, ['deny', 'cancel', 'expire', 'failure'], true);

        if ($canReuseToken) {
            $snapToken = $existing->snap_token;
            $orderId = $existing->midtrans_order_id;
            $redirectUrl = is_array($existing->raw_response) && ! empty($existing->raw_response['redirect_url'])
                ? $existing->raw_response['redirect_url']
                : $this->midtrans->snapBaseUrl() . '/snap/v2/vtweb/' . $snapToken;

            if ($proofPath || $request->filled('catatan_pelanggan')) {
                $existing->update([
                    'bukti_transfer' => $proofPath ?? $existing->bukti_transfer,
                    'catatan_pelanggan' => $request->input('catatan_pelanggan', $existing->catatan_pelanggan),
                    'waktu_upload' => now(),
                ]);
            }

            $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

            return $this->successResponse([
                'snap_token' => $snapToken,
                'redirect_url' => $redirectUrl,
                'order_id' => $orderId,
                'client_key' => (string) config('midtrans.client_key'),
                'is_production' => (bool) config('midtrans.is_production', false),
                'booking' => $this->formatBooking($booking),
            ], 'Token pembayaran Midtrans siap digunakan.');
        }

        if ($booking->status !== Booking::STATUS_MENUNGGU_PEMBAYARAN) {
            return $this->errorResponse('Pesanan ini tidak lagi berada pada status Menunggu Pembayaran.', 422);
        }

        $orderId = 'OBK-PAY-' . $booking->id . '-' . now()->timestamp;

        try {
            $snap = $this->midtrans->createSnapToken($booking, $orderId);
        } catch (Throwable $e) {
            return $this->errorResponse($e->getMessage(), 502);
        }

        $redirectUrl = $snap['redirect_url'] ?: ($this->midtrans->snapBaseUrl() . '/snap/v2/vtweb/' . $snap['token']);

        DB::transaction(function () use ($booking, $user, $orderId, $snap, $redirectUrl, $proofPath, $request): void {
            $updatePayload = [
                'user_id' => $user->id,
                'midtrans_order_id' => $orderId,
                'snap_token' => $snap['token'],
                'metode_pembayaran' => 'Midtrans',
                'payment_type' => 'midtrans_snap',
                'nominal' => (int) ($booking->total_biaya ?: $booking->total_bayar),
                'status_verifikasi' => Pembayaran::STATUS_PENDING,
                'transaction_status' => 'pending',
                'alasan_penolakan' => null,
                'raw_response' => ['redirect_url' => $redirectUrl],
                'waktu_upload' => now(),
            ];

            if ($proofPath !== null) {
                $updatePayload['bukti_transfer'] = $proofPath;
            }
            if ($request->filled('catatan_pelanggan')) {
                $updatePayload['catatan_pelanggan'] = $request->input('catatan_pelanggan');
            }

            Pembayaran::updateOrCreate(
                ['booking_id' => $booking->id],
                $updatePayload
            );
        });

        $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

        return $this->successResponse([
            'snap_token' => $snap['token'],
            'redirect_url' => $redirectUrl,
            'order_id' => $orderId,
            'client_key' => (string) config('midtrans.client_key'),
            'is_production' => (bool) config('midtrans.is_production', false),
            'booking' => $this->formatBooking($booking),
        ], 'Token pembayaran Midtrans berhasil dibuat.');
    }

    public function payCod(Request $request, int $id): JsonResponse
    {
        $booking = Booking::find($id);
        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        if ($booking->penyewa_id !== $user->id) {
            return $this->errorResponse('Anda tidak memiliki izin untuk mengubah metode pembayaran pesanan ini.', 403);
        }

        try {
            DB::transaction(function () use ($booking, $user): void {
                /** @var Booking $lockedBooking */
                $lockedBooking = Booking::with('pembayaran')
                    ->whereKey($booking->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if (in_array($lockedBooking->status, [
                    Booking::STATUS_DIKONFIRMASI,
                    Booking::STATUS_SELESAI,
                    Booking::STATUS_DIBATALKAN,
                ], true)) {
                    throw ValidationException::withMessages([
                        'metode_pembayaran' => 'Metode COD tidak dapat dipilih untuk status pesanan saat ini.',
                    ]);
                }

                Pembayaran::updateOrCreate(
                    ['booking_id' => $lockedBooking->id],
                    [
                        'user_id' => $user->id,
                        'metode_pembayaran' => 'cod',
                        'payment_type' => 'cod',
                        'nominal' => (int) ($lockedBooking->total_biaya ?: $lockedBooking->total_bayar),
                        'status_verifikasi' => Pembayaran::STATUS_PENDING,
                        'transaction_status' => 'pending_cod',
                        'alasan_penolakan' => null,
                        'verified_by' => null,
                        'verified_at' => null,
                    ]
                );

                $lockedBooking->update([
                    'status' => Booking::STATUS_MENUNGGU_PEMBAYARAN,
                ]);
            });
        } catch (ValidationException $e) {
            return $this->errorResponse($e->getMessage(), 422, $e->errors());
        }

        $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

        return $this->successResponse([
            'booking' => $this->formatBooking($booking),
        ], 'Metode COD / Bayar Tunai di Lokasi berhasil dipilih.');
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $booking = Booking::find($id);
        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        if ($booking->penyewa_id !== $user->id) {
            return $this->errorResponse('Anda tidak memiliki izin untuk membatalkan pesanan ini.', 403);
        }

        if ($booking->status === Booking::STATUS_MENUNGGU_PEMBAYARAN) {
            $validator = Validator::make($request->all(), [
                'alasan_pembatalan' => ['nullable', 'string', 'max:500'],
            ]);

            if ($validator->fails()) {
                return $this->errorResponse('Validasi pembatalan gagal.', 422, $validator->errors());
            }

            $validated = $validator->validated();

            DB::transaction(function () use ($booking, $validated): void {
                /** @var Booking $locked */
                $locked = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();

                $locked->update([
                    'status' => Booking::STATUS_DIBATALKAN,
                    'alasan_pembatalan' => $validated['alasan_pembatalan'] ?? 'Dibatalkan oleh penyewa sebelum pembayaran.',
                    'dibatalkan_oleh' => 'pelanggan',
                    'waktu_pengajuan_batal' => now(),
                ]);

                $this->releaseBikeIfNoOtherActiveBooking($locked);
            });

            $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

            return $this->successResponse([
                'booking' => $this->formatBooking($booking),
            ], 'Pesanan berhasil dibatalkan dan unit sepeda telah tersedia kembali.');
        }

        if (in_array($booking->status, [Booking::STATUS_MENUNGGU_VERIFIKASI, Booking::STATUS_DIKONFIRMASI], true)) {
            $validator = Validator::make($request->all(), [
                'alasan_pembatalan' => ['required', 'string', 'max:500'],
            ], [
                'alasan_pembatalan.required' => 'Alasan pembatalan wajib diisi karena pembayaran telah dikirim/diproses.',
                'alasan_pembatalan.max' => 'Alasan pembatalan maksimal 500 karakter.',
            ]);

            if ($validator->fails()) {
                return $this->errorResponse('Alasan pembatalan wajib diisi.', 422, $validator->errors());
            }

            $validated = $validator->validated();

            DB::transaction(function () use ($booking, $validated): void {
                /** @var Booking $locked */
                $locked = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();

                $locked->update([
                    'status_sebelum_batal' => $locked->status,
                    'status' => Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN,
                    'alasan_pembatalan' => $validated['alasan_pembatalan'],
                    'dibatalkan_oleh' => 'pelanggan',
                    'waktu_pengajuan_batal' => now(),
                    'catatan_respon_batal' => null,
                ]);
            });

            $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

            return $this->successResponse([
                'booking' => $this->formatBooking($booking),
            ], 'Pengajuan pembatalan berhasil dikirim. Menunggu konfirmasi dari Mitra pemilik sepeda.');
        }

        return $this->errorResponse('Pesanan dengan status saat ini tidak dapat dibatalkan.', 422);
    }

    public function codConfirm(Request $request, int $id): JsonResponse
    {
        $booking = Booking::with(['sepeda', 'pembayaran'])->find($id);
        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        $isAdmin = $user->role === 'admin';
        $isBikeMitra = $user->role === 'mitra' && $booking->sepeda?->mitra_id === $user->id;

        if (! $isAdmin && ! $isBikeMitra) {
            return $this->errorResponse('Anda tidak memiliki izin untuk mengonfirmasi pembayaran COD pesanan ini.', 403);
        }

        $isCod = $booking->pembayaran
            && ($booking->pembayaran->payment_type === 'cod' || strtolower((string) $booking->pembayaran->metode_pembayaran) === 'cod');

        if (! $isCod) {
            return $this->errorResponse('Pesanan ini tidak menggunakan metode pembayaran COD.', 422);
        }

        if ($booking->status === Booking::STATUS_DIBATALKAN || $booking->status === Booking::STATUS_SELESAI) {
            return $this->errorResponse('Status pesanan ini tidak dapat dikonfirmasi lagi.', 422);
        }

        DB::transaction(function () use ($booking, $user): void {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::with('pembayaran')
                ->whereKey($booking->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedBooking->pembayaran?->update([
                'status_verifikasi' => Pembayaran::STATUS_VALID,
                'transaction_status' => 'settlement',
                'alasan_penolakan' => null,
                'verified_by' => $user->id,
                'verified_at' => now(),
            ]);

            $lockedBooking->update([
                'status' => Booking::STATUS_DIKONFIRMASI,
            ]);
        });

        $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

        return $this->successResponse([
            'booking' => $this->formatBooking($booking),
        ], 'Pembayaran tunai COD berhasil dikonfirmasi lunas. Pesanan kini aktif.');
    }

    public function cancelRespond(Request $request, int $id): JsonResponse
    {
        $booking = Booking::with(['sepeda', 'pembayaran'])->find($id);
        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        $isAdmin = $user->role === 'admin';
        $isBikeMitra = $user->role === 'mitra' && $booking->sepeda?->mitra_id === $user->id;

        if (! $isAdmin && ! $isBikeMitra) {
            return $this->errorResponse('Anda tidak memiliki izin untuk merespons pengajuan pembatalan ini.', 403);
        }

        if ($booking->status !== Booking::STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN) {
            return $this->errorResponse('Pesanan ini tidak sedang menunggu konfirmasi pembatalan.', 422);
        }

        $validator = Validator::make($request->all(), [
            'action' => ['required', 'in:approve,reject'],
            'catatan_respon_batal' => ['required_if:action,reject', 'nullable', 'string', 'max:500'],
        ], [
            'action.required' => 'Tindakan wajib dipilih (approve/reject).',
            'action.in' => 'Tindakan harus bernilai approve atau reject.',
            'catatan_respon_batal.required_if' => 'Alasan penolakan pembatalan wajib diisi.',
        ]);

        if ($validator->fails()) {
            return $this->errorResponse('Validasi respon pembatalan gagal.', 422, $validator->errors());
        }

        $validated = $validator->validated();

        DB::transaction(function () use ($booking, $user, $validated): void {
            /** @var Booking $locked */
            $locked = Booking::with('pembayaran')->whereKey($booking->id)->lockForUpdate()->firstOrFail();

            if ($validated['action'] === 'approve') {
                $locked->update([
                    'status' => Booking::STATUS_DIBATALKAN,
                    'catatan_respon_batal' => ($validated['catatan_respon_batal'] ?? null) ?: 'Pembatalan disetujui & dana diproses refund.',
                    'status_sebelum_batal' => null,
                ]);

                if ($locked->pembayaran) {
                    $locked->pembayaran->update([
                        'status_verifikasi' => Pembayaran::STATUS_DITOLAK,
                        'transaction_status' => 'refunded',
                        'alasan_penolakan' => 'Pesanan dibatalkan & direfund oleh ' . ($user->role === 'admin' ? 'Admin' : 'Mitra') . '.',
                    ]);
                }

                $this->releaseBikeIfNoOtherActiveBooking($locked);
            } else {
                $previousStatus = in_array($locked->status_sebelum_batal, [
                    Booking::STATUS_MENUNGGU_VERIFIKASI,
                    Booking::STATUS_DIKONFIRMASI,
                ], true) ? $locked->status_sebelum_batal : Booking::STATUS_DIKONFIRMASI;

                $locked->update([
                    'status' => $previousStatus,
                    'catatan_respon_batal' => $validated['catatan_respon_batal'],
                    'status_sebelum_batal' => null,
                ]);
            }
        });

        $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

        $message = $validated['action'] === 'approve'
            ? 'Pembatalan disetujui, status refund dicatat, dan unit sepeda kembali tersedia.'
            : 'Pengajuan pembatalan ditolak. Pesanan dikembalikan ke status aktif sebelumnya.';

        return $this->successResponse([
            'booking' => $this->formatBooking($booking),
        ], $message);
    }

    public function complete(Request $request, int $id): JsonResponse
    {
        $booking = Booking::with('sepeda')->find($id);
        if (! $booking) {
            return $this->errorResponse('Pesanan tidak ditemukan.', 404);
        }

        $user = $request->user();
        $isAdmin = $user->role === 'admin';
        $isBikeMitra = $user->role === 'mitra' && $booking->sepeda?->mitra_id === $user->id;

        if (! $isAdmin && ! $isBikeMitra) {
            return $this->errorResponse('Anda tidak memiliki izin untuk menyelesaikan pesanan ini.', 403);
        }

        if ($booking->status === Booking::STATUS_DIBATALKAN) {
            return $this->errorResponse('Pesanan yang sudah dibatalkan tidak dapat ditandai selesai.', 422);
        }

        DB::transaction(function () use ($booking): void {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();

            $lockedBooking->update([
                'status' => Booking::STATUS_SELESAI,
            ]);

            $this->releaseBikeIfNoOtherActiveBooking($lockedBooking);
        });

        $booking->refresh()->load(['sepeda.mitra', 'penyewa', 'pembayaran.verifier']);

        return $this->successResponse([
            'booking' => $this->formatBooking($booking),
        ], 'Penyewaan telah ditandai Selesai dan status unit sepeda diperbarui.');
    }

    private function releaseBikeIfNoOtherActiveBooking(Booking $booking): void
    {
        if (! $booking->sepeda_id) {
            return;
        }

        $sepeda = Sepeda::whereKey($booking->sepeda_id)->lockForUpdate()->first();
        if (! $sepeda || $sepeda->status !== 'dibooking') {
            return;
        }

        $hasOtherActive = Booking::where('sepeda_id', $sepeda->id)
            ->where('id', '!=', $booking->id)
            ->activeSchedule()
            ->exists();

        if (! $hasOtherActive) {
            $sepeda->update(['status' => 'tersedia']);
        }
    }

    private function generateKodeBooking(): string
    {
        do {
            $kode = 'OBK-' . now()->format('Ymd') . '-' . strtoupper(Str::random(5));
        } while (Booking::where('kode_booking', $kode)->exists());

        return $kode;
    }

    /**
     * @return array<string, mixed>
     */
    private function formatBooking(Booking $booking): array
    {
        $biayaSewa = (int) $booking->biaya_sewa;
        $serviceFee = (int) $booking->service_fee;
        $totalBiaya = (int) ($booking->total_biaya ?: $booking->total_bayar);
        $googleMapsUrl = $booking->sepeda?->google_maps_url
            ?? ($booking->sepeda?->relationLoaded('mitra') ? $booking->sepeda?->mitra?->google_maps_url : null);

        return [
            'id' => $booking->id,
            'kode_booking' => $booking->kode_booking,
            'status' => $booking->status,
            'tanggal_sewa' => $booking->tanggal_sewa?->format('Y-m-d'),
            'jam_mulai' => $booking->jam_mulai,
            'jam_selesai' => $booking->jam_selesai,
            'waktu_mulai' => $booking->waktu_mulai?->toIso8601String(),
            'waktu_selesai' => $booking->waktu_selesai?->toIso8601String(),
            'waktu_mulai_formatted' => $booking->waktu_mulai?->format('d M Y, H:i'),
            'waktu_selesai_formatted' => $booking->waktu_selesai?->format('d M Y, H:i'),
            'durasi_jam' => (int) $booking->durasi_jam,
            'tarif_per_jam' => (int) ($booking->sepeda?->tarif_per_jam ?? 0),
            'biaya_sewa' => $biayaSewa,
            'mitra_share' => $biayaSewa,
            'service_fee' => $serviceFee,
            'platform_fee' => $serviceFee,
            'service_fee_rate' => Booking::SERVICE_FEE_RATE,
            'total_biaya' => $totalBiaya,
            'total_bayar' => (int) $booking->total_bayar,
            'google_maps_url' => $googleMapsUrl,
            'catatan' => $booking->catatan,
            'alasan_pembatalan' => $booking->alasan_pembatalan,
            'dibatalkan_oleh' => $booking->dibatalkan_oleh,
            'waktu_pengajuan_batal' => $booking->waktu_pengajuan_batal?->toIso8601String(),
            'waktu_pengajuan_batal_formatted' => $booking->waktu_pengajuan_batal?->format('d M Y, H:i'),
            'catatan_respon_batal' => $booking->catatan_respon_batal,
            'created_at' => $booking->created_at?->toIso8601String(),
            'created_at_formatted' => $booking->created_at?->format('d M Y, H:i'),
            'sepeda' => $booking->sepeda ? [
                'id' => $booking->sepeda->id,
                'kode_unit' => $booking->sepeda->kode_unit,
                'nama_sepeda' => $booking->sepeda->nama_sepeda,
                'jenis' => $booking->sepeda->jenis,
                'merk' => $booking->sepeda->merk,
                'tarif_per_jam' => (int) $booking->sepeda->tarif_per_jam,
                'lokasi_rental' => $booking->sepeda->lokasi_rental,
                'lokasi_parkir' => $booking->sepeda->lokasi_parkir,
                'alamat_lengkap' => $booking->sepeda->alamat_lengkap,
                'latitude' => $booking->sepeda->latitude,
                'longitude' => $booking->sepeda->longitude,
                'google_maps_url' => $booking->sepeda->google_maps_url,
                'image_url' => $booking->sepeda->gambar_path
                    ? asset('storage/' . ltrim($booking->sepeda->gambar_path, '/'))
                    : $booking->sepeda->foto_url,
                'status' => $booking->sepeda->status,
                'mitra' => $booking->sepeda->relationLoaded('mitra') && $booking->sepeda->mitra ? [
                    'id' => $booking->sepeda->mitra->id,
                    'name' => $booking->sepeda->mitra->name,
                    'nama_rental' => $booking->sepeda->mitra->nama_rental,
                    'alamat_lokasi' => $booking->sepeda->mitra->alamat_lokasi,
                    'alamat_mitra' => $booking->sepeda->mitra->alamat_mitra,
                    'no_hp' => $booking->sepeda->mitra->no_hp,
                    'latitude' => $booking->sepeda->mitra->latitude,
                    'longitude' => $booking->sepeda->mitra->longitude,
                    'google_maps_url' => $booking->sepeda->mitra->google_maps_url,
                    'avatar_url' => $booking->sepeda->mitra->avatar_url,
                ] : null,
            ] : null,
            'penyewa' => $booking->relationLoaded('penyewa') && $booking->penyewa ? [
                'id' => $booking->penyewa->id,
                'name' => $booking->penyewa->name,
                'email' => $booking->penyewa->email,
                'no_hp' => $booking->penyewa->no_hp,
                'avatar_url' => $booking->penyewa->avatar_url,
            ] : null,
            'pembayaran' => $booking->relationLoaded('pembayaran') && $booking->pembayaran ? [
                'id' => $booking->pembayaran->id,
                'midtrans_order_id' => $booking->pembayaran->midtrans_order_id,
                'snap_token' => $booking->pembayaran->snap_token,
                'metode_pembayaran' => $booking->pembayaran->metode_pembayaran,
                'payment_type' => $booking->pembayaran->payment_type,
                'bukti_url' => $booking->pembayaran->bukti_url,
                'nominal' => (int) $booking->pembayaran->nominal,
                'status_verifikasi' => $booking->pembayaran->status_verifikasi,
                'transaction_status' => $booking->pembayaran->transaction_status,
                'catatan_pelanggan' => $booking->pembayaran->catatan_pelanggan,
                'alasan_penolakan' => $booking->pembayaran->alasan_penolakan,
                'waktu_upload_formatted' => $booking->pembayaran->waktu_upload?->format('d M Y, H:i'),
                'verified_at_formatted' => $booking->pembayaran->verified_at?->format('d M Y, H:i'),
                'verifier_name' => $booking->pembayaran->relationLoaded('verifier')
                    ? $booking->pembayaran->verifier?->name
                    : null,
            ] : null,
        ];
    }
}
