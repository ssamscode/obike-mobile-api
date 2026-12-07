<?php

namespace App\Http\Requests;

use App\Models\Sepeda;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $waktuMulai = $this->input('waktu_mulai');
        $waktuSelesai = $this->input('waktu_selesai');
        $durasiJam = $this->input('durasi_jam');

        if (! $waktuMulai && $this->filled(['tanggal_sewa', 'jam_mulai'])) {
            $waktuMulai = trim($this->input('tanggal_sewa')) . ' ' . trim($this->input('jam_mulai'));
        }

        if ($waktuMulai && ! $waktuSelesai && is_numeric($durasiJam) && (int) $durasiJam >= 1) {
            try {
                $waktuSelesai = Carbon::parse($waktuMulai)
                    ->addHours((int) $durasiJam)
                    ->format('Y-m-d H:i:s');
            } catch (\Throwable) {
                // Biarkan aturan validasi date menangani format waktu tidak valid.
            }
        }

        if ($waktuMulai && $waktuSelesai && ! $durasiJam) {
            try {
                $start = Carbon::parse($waktuMulai);
                $end = Carbon::parse($waktuSelesai);
                if ($end->gt($start)) {
                    $durasiJam = (int) ceil($start->diffInMinutes($end) / 60);
                }
            } catch (\Throwable) {
                // Biarkan aturan validasi date menangani format waktu tidak valid.
            }
        }

        $this->merge([
            'waktu_mulai' => $waktuMulai,
            'waktu_selesai' => $waktuSelesai,
            'durasi_jam' => is_numeric($durasiJam) ? (int) $durasiJam : $durasiJam,
        ]);
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'sepeda_id' => ['required', 'integer', 'exists:sepedas,id'],
            'waktu_mulai' => ['required', 'date'],
            'waktu_selesai' => ['required', 'date', 'after:waktu_mulai'],
            'durasi_jam' => ['required', 'integer', 'min:1'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sepeda_id.required' => 'Unit sepeda wajib dipilih.',
            'sepeda_id.exists' => 'Unit sepeda yang dipilih tidak ditemukan.',
            'waktu_mulai.required' => 'Tanggal dan jam mulai sewa wajib diisi.',
            'waktu_mulai.date' => 'Format waktu mulai sewa tidak valid.',
            'waktu_selesai.required' => 'Waktu selesai sewa wajib diisi.',
            'waktu_selesai.date' => 'Format waktu selesai sewa tidak valid.',
            'waktu_selesai.after' => 'Waktu selesai sewa harus lebih akhir dari waktu mulai.',
            'durasi_jam.required' => 'Durasi sewa wajib diisi.',
            'durasi_jam.integer' => 'Durasi sewa harus berupa angka bulat (jam).',
            'durasi_jam.min' => 'Durasi sewa minimal adalah 1 jam.',
            'catatan.max' => 'Catatan maksimal 500 karakter.',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['sepeda_id', 'waktu_mulai', 'waktu_selesai'])) {
                    return;
                }

                try {
                    $waktuMulai = Carbon::parse($this->input('waktu_mulai'));
                    $waktuSelesai = Carbon::parse($this->input('waktu_selesai'));
                } catch (\Throwable) {
                    return;
                }

                if ($waktuMulai->lt(now()->subMinute())) {
                    $validator->errors()->add(
                        'waktu_mulai',
                        'Waktu mulai sewa tidak boleh berada di masa lalu.'
                    );
                }

                $sepeda = Sepeda::find($this->input('sepeda_id'));
                $minDurasi = max(1, (int) ($sepeda?->min_durasi_jam ?? 1));
                $maxDurasi = max($minDurasi, (int) ($sepeda?->max_durasi_jam ?? 72));

                $diffMinutes = $waktuMulai->diffInMinutes($waktuSelesai, false);
                if ($diffMinutes < ($minDurasi * 60)) {
                    $message = "Durasi sewa minimal untuk unit ini adalah {$minDurasi} jam.";
                    $validator->errors()->add('waktu_selesai', $message);
                    $validator->errors()->add('durasi_jam', $message);
                }

                $computedHours = (int) ceil($diffMinutes / 60);
                if ($computedHours > $maxDurasi) {
                    $validator->errors()->add(
                        'durasi_jam',
                        "Durasi sewa maksimal untuk unit ini adalah {$maxDurasi} jam."
                    );
                }
            },
        ];
    }
}
