<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Booking extends Model
{
    use HasFactory;

    public const STATUS_MENUNGGU_PEMBAYARAN = 'Menunggu Pembayaran';

    public const STATUS_MENUNGGU_VERIFIKASI = 'Menunggu Verifikasi';

    public const STATUS_DIKONFIRMASI = 'Dikonfirmasi';

    public const STATUS_MENUNGGU_KONFIRMASI_PEMBATALAN = 'Menunggu Konfirmasi Pembatalan';

    public const STATUS_SELESAI = 'Selesai';

    public const STATUS_DIBATALKAN = 'Dibatalkan';

    public const SERVICE_FEE_RATE = 0.15;

    /**
     * Hitung subtotal sewa, biaya layanan aplikasi (15%, dibulatkan ke Rupiah terdekat),
     * dan total pembayaran secara konsisten di backend.
     *
     * @return array{biaya_sewa: int, service_fee: int, total_biaya: int, service_fee_rate: float}
     */
    public static function calculatePricing(int $tarifPerJam, int $durasiJam): array
    {
        $biayaSewa = $tarifPerJam * $durasiJam;
        $serviceFee = (int) round($biayaSewa * self::SERVICE_FEE_RATE);
        $totalBiaya = $biayaSewa + $serviceFee;

        return [
            'biaya_sewa' => $biayaSewa,
            'service_fee' => $serviceFee,
            'total_biaya' => $totalBiaya,
            'service_fee_rate' => self::SERVICE_FEE_RATE,
        ];
    }

    /**
     * Status pesanan yang sudah tidak mengunci jadwal unit sepeda.
     *
     * @var array<int, string>
     */
    public const INACTIVE_STATUSES = [
        self::STATUS_SELESAI,
        self::STATUS_DIBATALKAN,
        'selesai',
        'dibatalkan',
    ];

    protected $table = 'booking';

    protected $fillable = [
        'kode_booking',
        'penyewa_id',
        'sepeda_id',
        'tanggal_sewa',
        'jam_mulai',
        'durasi_jam',
        'jam_selesai',
        'waktu_mulai',
        'waktu_selesai',
        'biaya_sewa',
        'service_fee',
        'total_biaya',
        'total_bayar',
        'status',
        'catatan',
        'alasan_pembatalan',
        'dibatalkan_oleh',
        'waktu_pengajuan_batal',
        'catatan_respon_batal',
        'status_sebelum_batal',
    ];

    protected function casts(): array
    {
        return [
            'tanggal_sewa' => 'date:Y-m-d',
            'waktu_mulai' => 'datetime',
            'waktu_selesai' => 'datetime',
            'waktu_pengajuan_batal' => 'datetime',
            'durasi_jam' => 'integer',
            'biaya_sewa' => 'integer',
            'service_fee' => 'integer',
            'total_biaya' => 'integer',
            'total_bayar' => 'integer',
        ];
    }

    public function penyewa(): BelongsTo
    {
        return $this->belongsTo(User::class, 'penyewa_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'penyewa_id');
    }

    public function sepeda(): BelongsTo
    {
        return $this->belongsTo(Sepeda::class, 'sepeda_id');
    }

    public function pembayaran(): HasOne
    {
        return $this->hasOne(Pembayaran::class, 'booking_id');
    }

    /**
     * Scope pesanan yang masih aktif/mengunci jadwal unit sepeda.
     */
    public function scopeActiveSchedule(Builder $query): Builder
    {
        return $query->whereNotIn('status', self::INACTIVE_STATUSES);
    }
}
