<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Pembayaran;
use App\Services\MidtransService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class MidtransController extends Controller
{
    public function __construct(
        private readonly MidtransService $midtrans
    ) {}

    public function token(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();

        if ($booking->penyewa_id !== $user->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk membayar pesanan ini.',
            ], 403);
        }

        $booking->loadMissing(['pembayaran', 'sepeda', 'penyewa']);

        if ($booking->status !== Booking::STATUS_MENUNGGU_PEMBAYARAN) {
            return response()->json([
                'message' => 'Pesanan ini tidak lagi berada pada status Menunggu Pembayaran.',
            ], 422);
        }

        $existing = $booking->pembayaran;
        $canReuseToken = $existing
            && $existing->snap_token
            && $existing->midtrans_order_id
            && $existing->status_verifikasi !== Pembayaran::STATUS_DITOLAK
            && ! in_array($existing->transaction_status, ['deny', 'cancel', 'expire', 'failure'], true);

        if ($canReuseToken) {
            return response()->json([
                'snap_token' => $existing->snap_token,
                'order_id' => $existing->midtrans_order_id,
            ]);
        }

        $orderId = 'OBK-PAY-' . $booking->id . '-' . now()->timestamp;

        try {
            $snap = $this->midtrans->createSnapToken($booking, $orderId);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }

        DB::transaction(function () use ($booking, $user, $orderId, $snap): void {
            Pembayaran::updateOrCreate(
                ['booking_id' => $booking->id],
                [
                    'user_id' => $user->id,
                    'midtrans_order_id' => $orderId,
                    'snap_token' => $snap['token'],
                    'metode_pembayaran' => 'Midtrans',
                    'payment_type' => 'midtrans_snap',
                    'nominal' => (int) ($booking->total_biaya ?: $booking->total_bayar),
                    'status_verifikasi' => Pembayaran::STATUS_PENDING,
                    'transaction_status' => 'pending',
                    'alasan_penolakan' => null,
                    'waktu_upload' => now(),
                ]
            );
        });

        return response()->json([
            'snap_token' => $snap['token'],
            'order_id' => $orderId,
        ]);
    }

    public function notification(Request $request): JsonResponse
    {
        $orderId = (string) $request->input('order_id', '');
        $statusCode = (string) $request->input('status_code', '');
        $grossAmount = (string) $request->input('gross_amount', '');
        $signatureKey = (string) $request->input('signature_key', '');

        if (! $this->midtrans->isValidSignature($orderId, $statusCode, $grossAmount, $signatureKey)) {
            return response()->json([
                'message' => 'Signature Midtrans tidak valid.',
            ], 403);
        }

        $pembayaran = Pembayaran::where('midtrans_order_id', $orderId)->first();
        if (! $pembayaran) {
            return response()->json([
                'message' => 'Transaksi pembayaran tidak ditemukan.',
            ], 404);
        }

        $updated = $this->midtrans->applyGatewayStatus($pembayaran, $request->all());

        return response()->json([
            'message' => 'Notifikasi Midtrans berhasil diproses.',
            'booking_status' => $updated->booking?->status,
            'transaction_status' => $updated->transaction_status,
            'status_verifikasi' => $updated->status_verifikasi,
        ]);
    }

    public function sync(Request $request, Booking $booking): JsonResponse
    {
        $booking->loadMissing(['pembayaran', 'sepeda']);
        $user = $request->user();

        $isOwner = $booking->penyewa_id === $user->id;
        $isAdmin = $user->role === 'admin';
        $isBikeMitra = $user->role === 'mitra' && $booking->sepeda?->mitra_id === $user->id;

        if (! $isOwner && ! $isAdmin && ! $isBikeMitra) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk memeriksa status pembayaran ini.',
            ], 403);
        }

        $pembayaran = $booking->pembayaran;
        if (! $pembayaran || ! $pembayaran->midtrans_order_id) {
            return response()->json([
                'message' => 'Belum ada transaksi Midtrans yang tercatat untuk pesanan ini.',
            ], 422);
        }

        try {
            $statusPayload = $this->midtrans->getTransactionStatus($pembayaran->midtrans_order_id);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }

        $updated = $this->midtrans->applyGatewayStatus($pembayaran, $statusPayload);

        return response()->json([
            'message' => 'Status pembayaran berhasil disinkronkan dengan Midtrans.',
            'booking_status' => $updated->booking?->status,
            'transaction_status' => $updated->transaction_status,
            'status_verifikasi' => $updated->status_verifikasi,
            'payment_type' => $updated->payment_type,
        ]);
    }
}
