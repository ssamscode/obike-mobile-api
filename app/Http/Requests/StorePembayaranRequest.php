<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePembayaranRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'metode_pembayaran' => [
                'required',
                'string',
                'in:Transfer Bank,E-Wallet,QRIS,COD / Bayar di Lokasi',
            ],
            'bukti_transfer' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png',
                'max:2048',
            ],
            'catatan_pelanggan' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'metode_pembayaran.required' => 'Silakan pilih metode pembayaran.',
            'metode_pembayaran.in' => 'Metode pembayaran yang dipilih tidak valid.',
            'bukti_transfer.required' => 'Bukti pembayaran wajib diunggah.',
            'bukti_transfer.file' => 'Bukti pembayaran harus berupa file yang valid.',
            'bukti_transfer.mimes' => 'Format file tidak didukung. Unggah bukti pembayaran berformat JPG, JPEG, atau PNG saja.',
            'bukti_transfer.max' => 'Ukuran file bukti pembayaran maksimal 2 MB.',
            'catatan_pelanggan.max' => 'Catatan maksimal 500 karakter.',
        ];
    }
}
