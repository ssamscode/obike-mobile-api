<?php

namespace Database\Seeders;

use App\Models\Sepeda;
use Illuminate\Database\Seeder;

class SepedaSeeder extends Seeder
{
    public function run(): void
    {
        $units = [
            [
                'kode_unit' => 'OBK-001',
                'nama_sepeda' => 'Polygon Sierra Lite',
                'jenis' => 'City Bike',
                'spesifikasi' => 'Rangka Alloy ringan, keranjang depan, 7-Speed Shimano, rem V-Brake',
                'tarif_per_jam' => 10000,
                'lokasi_rental' => 'Titik Gerbang Utama',
                'foto_url' => 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=800&q=80',
                'status' => 'tersedia',
            ],
            [
                'kode_unit' => 'OBK-002',
                'nama_sepeda' => 'United Miami XC 27.5',
                'jenis' => 'Mountain Bike (MTB)',
                'spesifikasi' => 'Suspensi depan lock-out, 24-Speed, rem cakram hidrolik',
                'tarif_per_jam' => 15000,
                'lokasi_rental' => 'Titik Fakultas Teknik',
                'foto_url' => 'https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?auto=format&fit=crop&w=800&q=80',
                'status' => 'dibooking',
            ],
            [
                'kode_unit' => 'OBK-003',
                'nama_sepeda' => 'Viar Uno Electric',
                'jenis' => 'Sepeda Listrik',
                'spesifikasi' => 'Baterai 48V 12Ah, jarak tempuh 45 km, pedal assist & throttle',
                'tarif_per_jam' => 25000,
                'lokasi_rental' => 'Titik Perpustakaan Pusat',
                'foto_url' => 'https://images.unsplash.com/photo-1571068316344-75bc76f77890?auto=format&fit=crop&w=800&q=80',
                'status' => 'tersedia',
            ],
            [
                'kode_unit' => 'OBK-004',
                'nama_sepeda' => 'Element Troy 10 Speed',
                'jenis' => 'Sepeda Lipat',
                'spesifikasi' => 'Ban 16 inci, rangka Chromoly ringkas, mudah dibawa ke transportasi umum',
                'tarif_per_jam' => 12000,
                'lokasi_rental' => 'Titik Asrama Mahasiswa',
                'foto_url' => 'https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?auto=format&fit=crop&w=800&q=80',
                'status' => 'tidak_tersedia',
            ],
        ];

        foreach ($units as $unit) {
            Sepeda::updateOrCreate(
                ['kode_unit' => $unit['kode_unit']],
                $unit
            );
        }
    }
}
