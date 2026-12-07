<?php

namespace App\Http\Controllers;

use App\Models\Sepeda;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(): Response
    {
        $featuredBikes = Schema::hasTable('sepedas')
            ? Sepeda::with('mitra:id,name,nama_rental')
                ->orderByRaw("CASE WHEN status = 'tersedia' THEN 0 WHEN status = 'dibooking' THEN 1 ELSE 2 END")
                ->orderBy('nama_sepeda')
                ->limit(4)
                ->get()
                ->map(fn (Sepeda $bike) => [
                    'id' => $bike->id,
                    'kode_unit' => $bike->kode_unit,
                    'nama_sepeda' => $bike->nama_sepeda,
                    'jenis' => $bike->jenis,
                    'partner' => $bike->mitra?->nama_rental ?: $bike->mitra?->name ?: 'O\'BIKE Official',
                    'lokasi_rental' => $bike->lokasi_rental,
                    'tarif_per_jam' => (int) $bike->tarif_per_jam,
                    'status' => $bike->status,
                    'status_label' => $bike->status_label,
                    'available' => $bike->is_available,
                    'image' => $bike->display_foto_url
                        ?: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=800&q=80',
                ])
                ->values()
            : collect();

        return Inertia::render('Home', [
            'featuredBikes' => $featuredBikes,
        ]);
    }
}
