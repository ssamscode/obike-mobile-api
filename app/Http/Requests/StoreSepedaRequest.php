<?php

namespace App\Http\Requests;

use App\Models\Sepeda;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSepedaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null && in_array($this->user()->role, ['mitra', 'admin'], true);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $sepedaId = $this->route('sepeda')?->id;

        return [
            'kode_unit' => [
                'nullable',
                'string',
                'max:40',
                Rule::unique('sepedas', 'kode_unit')->ignore($sepedaId),
            ],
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
            'min_durasi_jam' => ['required', 'integer', 'min:1', 'max:72'],
            'max_durasi_jam' => ['required', 'integer', 'gte:min_durasi_jam', 'max:168'],
            'lokasi_rental' => ['required', 'string', 'max:255'],
            'lokasi_parkir' => ['nullable', 'string', 'max:255'],
            'alamat_lengkap' => ['nullable', 'string', 'max:1000'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'status' => ['required', Rule::in(['tersedia', 'tidak_tersedia'])],
            'gambar' => ['nullable', 'image', 'mimes:jpg,jpeg,png', 'max:2048'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'kode_unit.unique' => 'Kode unit sudah digunakan oleh sepeda lain.',
            'nama_sepeda.required' => 'Nama sepeda wajib diisi.',
            'jenis.required' => 'Kategori sepeda wajib dipilih.',
            'merk.required' => 'Merek sepeda wajib diisi.',
            'tarif_per_jam.required' => 'Tarif sewa per jam wajib diisi.',
            'tarif_per_jam.min' => 'Tarif sewa minimal Rp 1.000 per jam.',
            'min_durasi_jam.required' => 'Durasi sewa minimal wajib diisi.',
            'max_durasi_jam.gte' => 'Durasi maksimal harus lebih besar atau sama dengan durasi minimal.',
            'lokasi_rental.required' => 'Lokasi pengambilan wajib diisi.',
            'latitude.numeric' => 'Koordinat latitude harus berupa angka.',
            'latitude.between' => 'Koordinat latitude harus berada di antara -90 hingga 90.',
            'longitude.numeric' => 'Koordinat longitude harus berupa angka.',
            'longitude.between' => 'Koordinat longitude harus berada di antara -180 hingga 180.',
            'gambar.image' => 'Foto sepeda harus berupa gambar.',
            'gambar.mimes' => 'Format foto sepeda hanya mendukung JPG, JPEG, atau PNG.',
            'gambar.max' => 'Ukuran foto sepeda maksimal 2 MB.',
        ];
    }
}
