<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Sepeda extends Model
{
    use HasFactory;

    public const JENIS_OPTIONS = [
        'City Bike',
        'Mountain Bike (MTB)',
        'Road Bike',
        'Sepeda Listrik',
        'Sepeda Lipat',
    ];

    protected $table = 'sepedas';

    protected $fillable = [
        'mitra_id',
        'kode_unit',
        'nama_sepeda',
        'jenis',
        'merk',
        'spesifikasi',
        'spesifikasi_detail',
        'deskripsi',
        'tarif_per_jam',
        'min_durasi_jam',
        'max_durasi_jam',
        'lokasi_rental',
        'lokasi_parkir',
        'alamat_lengkap',
        'latitude',
        'longitude',
        'foto_url',
        'gambar_path',
        'status',
    ];

    protected $appends = [
        'is_available',
        'status_label',
        'display_foto_url',
        'google_maps_url',
    ];

    protected function casts(): array
    {
        return [
            'tarif_per_jam' => 'integer',
            'min_durasi_jam' => 'integer',
            'max_durasi_jam' => 'integer',
            'spesifikasi_detail' => 'array',
            'latitude' => 'float',
            'longitude' => 'float',
        ];
    }

    public function mitra(): BelongsTo
    {
        return $this->belongsTo(User::class, 'mitra_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class, 'sepeda_id');
    }

    public function getIsAvailableAttribute(): bool
    {
        return $this->status === 'tersedia';
    }

    public function getStatusLabelAttribute(): string
    {
        return match ($this->status) {
            'tersedia' => 'Tersedia',
            'dibooking' => 'Sudah Dibooking',
            'tidak_tersedia' => 'Maintenance / Tidak Tersedia',
            default => 'Tidak Tersedia',
        };
    }

    public function getDisplayFotoUrlAttribute(): ?string
    {
        if ($this->gambar_path) {
            return Storage::disk('public')->url($this->gambar_path);
        }

        return $this->foto_url;
    }

    public function getGoogleMapsUrlAttribute(): ?string
    {
        if ($this->latitude === null || $this->longitude === null) {
            return null;
        }

        return sprintf(
            'https://www.google.com/maps/dir/?api=1&destination=%s,%s',
            $this->latitude,
            $this->longitude
        );
    }
}
