<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            $this->rebuildBookingTableForSqlite();

            return;
        }

        Schema::table('booking', function (Blueprint $table) {
            if (! Schema::hasColumn('booking', 'alasan_pembatalan')) {
                $table->text('alasan_pembatalan')->nullable()->after('catatan');
            }
            if (! Schema::hasColumn('booking', 'dibatalkan_oleh')) {
                $table->string('dibatalkan_oleh', 30)->nullable()->after('alasan_pembatalan');
            }
            if (! Schema::hasColumn('booking', 'waktu_pengajuan_batal')) {
                $table->timestamp('waktu_pengajuan_batal')->nullable()->after('dibatalkan_oleh');
            }
            if (! Schema::hasColumn('booking', 'catatan_respon_batal')) {
                $table->text('catatan_respon_batal')->nullable()->after('waktu_pengajuan_batal');
            }
            if (! Schema::hasColumn('booking', 'status_sebelum_batal')) {
                $table->string('status_sebelum_batal', 50)->nullable()->after('catatan_respon_batal');
            }
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement(
                "ALTER TABLE `booking` MODIFY COLUMN `status` ENUM(
                    'Menunggu Pembayaran',
                    'Menunggu Verifikasi',
                    'Dikonfirmasi',
                    'Menunggu Konfirmasi Pembatalan',
                    'Selesai',
                    'Dibatalkan'
                ) NOT NULL DEFAULT 'Menunggu Pembayaran'"
            );
        }
    }

    private function rebuildBookingTableForSqlite(): void
    {
        Schema::disableForeignKeyConstraints();

        $existingRows = DB::table('booking')->get();
        Schema::drop('booking');

        Schema::create('booking', function (Blueprint $table) {
            $table->id();
            $table->string('kode_booking')->unique();
            $table->foreignId('penyewa_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('sepeda_id')->constrained('sepedas')->onDelete('cascade');
            $table->dateTime('waktu_mulai')->nullable();
            $table->dateTime('waktu_selesai')->nullable();
            $table->date('tanggal_sewa');
            $table->time('jam_mulai');
            $table->integer('durasi_jam');
            $table->time('jam_selesai');
            $table->decimal('biaya_sewa', 10, 2);
            $table->unsignedBigInteger('total_biaya')->default(0);
            $table->decimal('service_fee', 10, 2)->default(2000.00);
            $table->decimal('total_bayar', 10, 2);
            $table->enum('status', [
                'Menunggu Pembayaran',
                'Menunggu Verifikasi',
                'Dikonfirmasi',
                'Menunggu Konfirmasi Pembatalan',
                'Selesai',
                'Dibatalkan',
            ])->default('Menunggu Pembayaran');
            $table->text('catatan')->nullable();
            $table->text('alasan_pembatalan')->nullable();
            $table->string('dibatalkan_oleh', 30)->nullable();
            $table->timestamp('waktu_pengajuan_batal')->nullable();
            $table->text('catatan_respon_batal')->nullable();
            $table->string('status_sebelum_batal', 50)->nullable();
            $table->timestamps();

            $table->index(['sepeda_id', 'waktu_mulai', 'waktu_selesai'], 'booking_sepeda_schedule_idx');
        });

        foreach ($existingRows as $row) {
            DB::table('booking')->insert((array) $row);
        }

        Schema::enableForeignKeyConstraints();
    }

    public function down(): void
    {
        Schema::table('booking', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('booking', 'alasan_pembatalan') ? 'alasan_pembatalan' : null,
                Schema::hasColumn('booking', 'dibatalkan_oleh') ? 'dibatalkan_oleh' : null,
                Schema::hasColumn('booking', 'waktu_pengajuan_batal') ? 'waktu_pengajuan_batal' : null,
                Schema::hasColumn('booking', 'catatan_respon_batal') ? 'catatan_respon_batal' : null,
                Schema::hasColumn('booking', 'status_sebelum_batal') ? 'status_sebelum_batal' : null,
            ]));

            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
