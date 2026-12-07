<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'users';

    protected $fillable = [
        'name',
        'email',
        'password',
        'no_hp',
        'role',
        'is_active',
        'is_verified_mitra',
        'nama_rental',
        'alamat_lokasi',
        'alamat_mitra',
        'latitude',
        'longitude',
        'rekening_mitra',
        'avatar_path',
    ];

    protected $appends = [
        'avatar_url',
        'google_maps_url',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'is_verified_mitra' => 'boolean',
            'latitude' => 'float',
            'longitude' => 'float',
        ];
    }

    // Relasi: Satu Mitra memiliki banyak Sepeda
    public function sepeda()
    {
        return $this->hasMany(Sepeda::class, 'mitra_id');
    }

    // Relasi: Satu Penyewa memiliki banyak Booking
    public function booking()
    {
        return $this->hasMany(Booking::class, 'penyewa_id');
    }

    public function bookings()
    {
        return $this->hasMany(Booking::class, 'penyewa_id');
    }

    public function getAvatarUrlAttribute(): ?string
    {
        if (! $this->avatar_path) {
            return null;
        }

        return Storage::disk('public')->url($this->avatar_path);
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
