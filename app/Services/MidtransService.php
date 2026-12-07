<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Pembayaran;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class MidtransService
{
    public function snapBaseUrl(): string
    {
        return config('midtrans.is_production', false)
            ? 'https://app.midtrans.com'
            : 'https://app.sandbox.midtrans.com';
    }

    public function apiBaseUrl(): string
    {
        return config('midtrans.is_production', false)
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com';
    }

    /**
     * @return array{token: string, redirect_url: ?string}
     */
    public function createSnapToken(Booking $booking, string $orderId): array
    {
        $serverKey = (string) config('midtrans.server_key');
        if ($serverKey === '') {
            throw new RuntimeException('MIDTRANS_SERVER_KEY belum dikonfigurasi pada file .env.');
        }

        $booking->loadMissing(['sepeda', 'penyewa']);

        $grossAmount = (int) ($booking->total_biaya ?: $booking->total_bayar);
        $biayaSewa = (int) $booking->biaya_sewa;
        $serviceFee = (int) $booking->service_fee;

        $itemDetails = [];
        if ($biayaSewa > 0 && ($biayaSewa + $serviceFee) === $grossAmount) {
            $bikeName = $booking->sepeda?->nama_sepeda ?: 'Unit Sepeda O\'BIKE';
            $itemDetails[] = [
                'id' => 'BIKE-' . $booking->sepeda_id,
                'price' => $biayaSewa,
                'quantity' => 1,
                'name' => Str::limit("Sewa {$bikeName} ({$booking->durasi_jam} jam)", 50, ''),
            ];

            if ($serviceFee > 0) {
                $itemDetails[] = [
                    'id' => 'APP-SERVICE-FEE',
                    'price' => $serviceFee,
                    'quantity' => 1,
                    'name' => 'Biaya Layanan Aplikasi (15%)',
                ];
            }
        } else {
            $itemDetails[] = [
                'id' => 'BOOKING-' . $booking->id,
                'price' => $grossAmount,
                'quantity' => 1,
                'name' => Str::limit("Pembayaran {$booking->kode_booking}", 50, ''),
            ];
        }

        $payload = [
            'transaction_details' => [
                'order_id' => $orderId,
                'gross_amount' => $grossAmount,
            ],
            'item_details' => $itemDetails,
            'customer_details' => [
                'first_name' => $booking->penyewa?->name ?: 'Penyewa O\'BIKE',
                'email' => $booking->penyewa?->email ?: 'customer@obike.local',
                'phone' => $booking->penyewa?->no_hp ?: '',
            ],
            'credit_card' => [
                'secure' => (bool) config('midtrans.is_3ds', true),
            ],
        ];

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->asJson()
            ->timeout(15)
            ->post($this->snapBaseUrl() . '/snap/v1/transactions', $payload);

        if (! $response->successful() || empty($response->json('token'))) {
            $errorMsg = $response->json('error_messages.0')
                ?? $response->json('status_message')
                ?? 'Gagal membuat token pembayaran Midtrans.';

            throw new RuntimeException($errorMsg);
        }

        return [
            'token' => (string) $response->json('token'),
            'redirect_url' => $response->json('redirect_url'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getTransactionStatus(string $orderId): array
    {
        $serverKey = (string) config('midtrans.server_key');
        if ($serverKey === '') {
            throw new RuntimeException('MIDTRANS_SERVER_KEY belum dikonfigurasi pada file .env.');
        }

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->get($this->apiBaseUrl() . "/v2/{$orderId}/status");

        if (! $response->successful()) {
            $errorMsg = $response->json('status_message') ?? 'Gagal memeriksa status transaksi ke Midtrans.';
            throw new RuntimeException($errorMsg);
        }

        return $response->json() ?? [];
    }

    public function isValidSignature(
        string $orderId,
        string $statusCode,
        string $grossAmount,
        string $signatureKey
    ): bool {
        $serverKey = (string) config('midtrans.server_key');
        if ($serverKey === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId . $statusCode . $grossAmount . $serverKey);

        return hash_equals($expected, $signatureKey);
    }

    /**
     * Terapkan pembaruan status dari Webhook atau Status Sync secara atomik.
     *
     * @param  array<string, mixed>  $payload
     */
    public function applyGatewayStatus(Pembayaran $pembayaran, array $payload): Pembayaran
    {
        return DB::transaction(function () use ($pembayaran, $payload): Pembayaran {
            /** @var Pembayaran $lockedPayment */
            $lockedPayment = Pembayaran::with('booking')
                ->whereKey($pembayaran->id)
                ->lockForUpdate()
                ->firstOrFail();

            $transactionStatus = strtolower((string) ($payload['transaction_status'] ?? 'pending'));
            $fraudStatus = strtolower((string) ($payload['fraud_status'] ?? ''));
            $paymentType = (string) ($payload['payment_type'] ?? $lockedPayment->payment_type ?? '');

            $methodLabel = $paymentType !== ''
                ? 'Midtrans (' . strtoupper(str_replace('_', ' ', $paymentType)) . ')'
                : 'Midtrans';

            $isPaid = $transactionStatus === 'settlement'
                || ($transactionStatus === 'capture' && ($fraudStatus === '' || $fraudStatus === 'accept'));

            if ($isPaid) {
                $lockedPayment->update([
                    'metode_pembayaran' => $methodLabel,
                    'payment_type' => $paymentType ?: $lockedPayment->payment_type,
                    'status_verifikasi' => Pembayaran::STATUS_VALID,
                    'transaction_status' => $transactionStatus,
                    'alasan_penolakan' => null,
                    'verified_at' => $lockedPayment->verified_at ?? now(),
                    'raw_response' => $payload,
                ]);

                if ($lockedPayment->booking && $lockedPayment->booking->status !== Booking::STATUS_SELESAI) {
                    $lockedPayment->booking->update([
                        'status' => Booking::STATUS_DIKONFIRMASI,
                    ]);
                }
            } elseif ($transactionStatus === 'pending') {
                $lockedPayment->update([
                    'metode_pembayaran' => $methodLabel,
                    'payment_type' => $paymentType ?: $lockedPayment->payment_type,
                    'status_verifikasi' => Pembayaran::STATUS_PENDING,
                    'transaction_status' => 'pending',
                    'raw_response' => $payload,
                ]);
            } elseif (in_array($transactionStatus, ['deny', 'cancel', 'expire', 'failure'], true)) {
                $lockedPayment->update([
                    'metode_pembayaran' => $methodLabel,
                    'payment_type' => $paymentType ?: $lockedPayment->payment_type,
                    'status_verifikasi' => Pembayaran::STATUS_DITOLAK,
                    'transaction_status' => $transactionStatus,
                    'alasan_penolakan' => "Transaksi Midtrans berstatus {$transactionStatus}. Silakan lakukan pembayaran ulang.",
                    'snap_token' => null,
                    'raw_response' => $payload,
                ]);

                if (
                    $lockedPayment->booking
                    && ! in_array($lockedPayment->booking->status, [Booking::STATUS_DIKONFIRMASI, Booking::STATUS_SELESAI], true)
                ) {
                    $lockedPayment->booking->update([
                        'status' => Booking::STATUS_MENUNGGU_PEMBAYARAN,
                    ]);
                }
            }

            return $lockedPayment->fresh(['booking']);
        });
    }
}
