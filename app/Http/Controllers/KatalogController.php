<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Sepeda;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class KatalogController extends Controller
{
    public function index(Request $request): Response
    {
        $query = Sepeda::with('mitra:id,name,nama_rental,alamat_mitra,latitude,longitude');

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('nama_sepeda', 'like', "%{$search}%")
                    ->orWhere('kode_unit', 'like', "%{$search}%")
                    ->orWhere('lokasi_rental', 'like', "%{$search}%")
                    ->orWhere('lokasi_parkir', 'like', "%{$search}%")
                    ->orWhere('alamat_lengkap', 'like', "%{$search}%");
            });
        }

        if ($request->filled('jenis') && $request->input('jenis') !== 'Semua') {
            $query->where('jenis', $request->input('jenis'));
        }

        $onlyAvailable = $request->boolean('hanya_tersedia') || $request->input('status') === 'tersedia';
        if ($onlyAvailable) {
            $query->where('status', 'tersedia');
        }

        // Urutkan unit yang 'tersedia' di bagian atas agar memudahkan penyewa
        $sepedas = $query
            ->orderByRaw("CASE WHEN status = 'tersedia' THEN 0 WHEN status = 'dibooking' THEN 1 ELSE 2 END")
            ->orderBy('nama_sepeda')
            ->get();

        $jenisList = ['Semua', 'City Bike', 'Mountain Bike (MTB)', 'Road Bike', 'Sepeda Listrik', 'Sepeda Lipat'];

        return Inertia::render('Katalog/Index', [
            'sepedas' => $sepedas,
            'jenisList' => $jenisList,
            'filters' => [
                'search' => $request->input('search', ''),
                'jenis' => $request->input('jenis', 'Semua'),
                'hanya_tersedia' => $onlyAvailable,
            ],
        ]);
    }

    public function show(Sepeda $sepeda): Response
    {
        $sepeda->loadMissing('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,latitude,longitude,no_hp,avatar_path');

        $sepedas = Sepeda::with('mitra:id,name,nama_rental,alamat_lokasi,alamat_mitra,latitude,longitude,no_hp,avatar_path')
            ->orderByRaw("CASE WHEN status = 'tersedia' THEN 0 WHEN status = 'dibooking' THEN 1 ELSE 2 END")
            ->orderBy('nama_sepeda')
            ->get();

        $activeSchedules = Booking::query()
            ->activeSchedule()
            ->where('waktu_selesai', '>', now())
            ->orderBy('waktu_mulai')
            ->get(['id', 'sepeda_id', 'waktu_mulai', 'waktu_selesai', 'status'])
            ->groupBy('sepeda_id')
            ->map(fn ($items) => $items->map(fn (Booking $item) => [
                'id' => $item->id,
                'waktu_mulai' => $item->waktu_mulai?->toIso8601String(),
                'waktu_selesai' => $item->waktu_selesai?->toIso8601String(),
                'label' => $item->waktu_mulai && $item->waktu_selesai
                    ? $item->waktu_mulai->format('d M Y, H:i') . ' - ' . $item->waktu_selesai->format('H:i')
                    : '-',
                'status' => $item->status,
            ])->values());

        return Inertia::render('Booking/Create', [
            'selectedSepeda' => $sepeda,
            'sepedas' => $sepedas,
            'activeSchedules' => $activeSchedules,
            'serviceFeeRate' => Booking::SERVICE_FEE_RATE,
        ]);
    }
}
