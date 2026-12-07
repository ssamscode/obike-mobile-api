<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            if (! Schema::hasColumn('pembayaran', 'user_id')) {
                $table->foreignId('user_id')
                    ->nullable()
                    ->after('booking_id')
                    ->constrained('users')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('pembayaran', 'catatan_pelanggan')) {
                $table->text('catatan_pelanggan')->nullable()->after('bukti_transfer');
            }

            if (! Schema::hasColumn('pembayaran', 'alasan_penolakan')) {
                $table->text('alasan_penolakan')->nullable()->after('status_verifikasi');
            }

            if (! Schema::hasColumn('pembayaran', 'verified_by')) {
                $table->foreignId('verified_by')
                    ->nullable()
                    ->after('alasan_penolakan')
                    ->constrained('users')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('pembayaran', 'verified_at')) {
                $table->timestamp('verified_at')->nullable()->after('verified_by');
            }
        });

        Schema::table('sepedas', function (Blueprint $table) {
            if (! Schema::hasColumn('sepedas', 'merk')) {
                $table->string('merk', 120)->nullable()->after('jenis');
            }

            if (! Schema::hasColumn('sepedas', 'deskripsi')) {
                $table->text('deskripsi')->nullable()->after('spesifikasi');
            }

            if (! Schema::hasColumn('sepedas', 'spesifikasi_detail')) {
                $table->json('spesifikasi_detail')->nullable()->after('spesifikasi');
            }

            if (! Schema::hasColumn('sepedas', 'gambar_path')) {
                $table->string('gambar_path')->nullable()->after('foto_url');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'is_active')) {
                $table->boolean('is_active')->default(true)->after('role');
            }

            if (! Schema::hasColumn('users', 'is_verified_mitra')) {
                $table->boolean('is_verified_mitra')->default(false)->after('is_active');
            }

            if (! Schema::hasColumn('users', 'rekening_mitra')) {
                $table->string('rekening_mitra', 255)->nullable()->after('alamat_lokasi');
            }
        });
    }

    public function down(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            if (Schema::hasColumn('pembayaran', 'verified_by')) {
                $table->dropConstrainedForeignId('verified_by');
            }
            if (Schema::hasColumn('pembayaran', 'user_id')) {
                $table->dropConstrainedForeignId('user_id');
            }

            $cols = array_values(array_filter([
                Schema::hasColumn('pembayaran', 'catatan_pelanggan') ? 'catatan_pelanggan' : null,
                Schema::hasColumn('pembayaran', 'alasan_penolakan') ? 'alasan_penolakan' : null,
                Schema::hasColumn('pembayaran', 'verified_at') ? 'verified_at' : null,
            ]));
            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('sepedas', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('sepedas', 'merk') ? 'merk' : null,
                Schema::hasColumn('sepedas', 'deskripsi') ? 'deskripsi' : null,
                Schema::hasColumn('sepedas', 'spesifikasi_detail') ? 'spesifikasi_detail' : null,
                Schema::hasColumn('sepedas', 'gambar_path') ? 'gambar_path' : null,
            ]));
            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('users', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('users', 'is_active') ? 'is_active' : null,
                Schema::hasColumn('users', 'is_verified_mitra') ? 'is_verified_mitra' : null,
                Schema::hasColumn('users', 'rekening_mitra') ? 'rekening_mitra' : null,
            ]));
            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
