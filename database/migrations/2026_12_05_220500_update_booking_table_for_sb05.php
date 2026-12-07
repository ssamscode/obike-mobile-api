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
            if (! Schema::hasColumn('booking', 'waktu_mulai')) {
                $table->dateTime('waktu_mulai')->nullable()->after('sepeda_id');
            }

            if (! Schema::hasColumn('booking', 'waktu_selesai')) {
                $table->dateTime('waktu_selesai')->nullable()->after('waktu_mulai');
            }

            if (! Schema::hasColumn('booking', 'total_biaya')) {
                $table->unsignedBigInteger('total_biaya')->default(0)->after('biaya_sewa');
            }

            if (! Schema::hasColumn('booking', 'catatan')) {
                $table->text('catatan')->nullable()->after('status');
            }
        });

        // Backfill waktu_mulai, waktu_selesai, dan total_biaya untuk data lama jika ada
        DB::table('booking')
            ->whereNull('waktu_mulai')
            ->whereNotNull('tanggal_sewa')
            ->whereNotNull('jam_mulai')
            ->orderBy('id')
            ->chunkById(100, function ($rows) {
                foreach ($rows as $row) {
                    $mulai = "{$row->tanggal_sewa} {$row->jam_mulai}";
                    $selesai = "{$row->tanggal_sewa} {$row->jam_selesai}";
                    DB::table('booking')
                        ->where('id', $row->id)
                        ->update([
                            'waktu_mulai' => $mulai,
                            'waktu_selesai' => $selesai,
                            'total_biaya' => (int) ($row->total_bayar ?: $row->biaya_sewa ?: 0),
                        ]);
                }
            });

        // Tambahkan index untuk mempercepat pengecekan overlap jadwal (anti-doublebooking)
        Schema::table('booking', function (Blueprint $table) {
            $table->index(['sepeda_id', 'waktu_mulai', 'waktu_selesai'], 'booking_sepeda_schedule_idx');
        });

        // Pada MySQL, pastikan FK booking.sepeda_id merujuk ke tabel sepedas (bukan tabel lama 'sepeda')
        if (DB::getDriverName() === 'mysql' && Schema::hasTable('sepedas')) {
            $foreignKeys = DB::select(
                "SELECT CONSTRAINT_NAME, REFERENCED_TABLE_NAME
                 FROM information_schema.KEY_COLUMN_USAGE
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME = 'booking'
                   AND COLUMN_NAME = 'sepeda_id'
                   AND REFERENCED_TABLE_NAME IS NOT NULL"
            );

            $needsSepedasFk = true;
            foreach ($foreignKeys as $fk) {
                if ($fk->REFERENCED_TABLE_NAME === 'sepedas') {
                    $needsSepedasFk = false;
                } else {
                    DB::statement("ALTER TABLE `booking` DROP FOREIGN KEY `{$fk->CONSTRAINT_NAME}`");
                }
            }

            if ($needsSepedasFk) {
                Schema::table('booking', function (Blueprint $table) {
                    $table->foreign('sepeda_id', 'booking_sepeda_id_sepedas_foreign')
                        ->references('id')
                        ->on('sepedas')
                        ->onDelete('cascade');
                });
            }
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
                'Selesai',
                'Dibatalkan',
            ])->default('Menunggu Pembayaran');
            $table->text('catatan')->nullable();
            $table->timestamps();

            $table->index(['sepeda_id', 'waktu_mulai', 'waktu_selesai'], 'booking_sepeda_schedule_idx');
        });

        foreach ($existingRows as $row) {
            DB::table('booking')->insert([
                'id' => $row->id,
                'kode_booking' => $row->kode_booking,
                'penyewa_id' => $row->penyewa_id,
                'sepeda_id' => $row->sepeda_id,
                'waktu_mulai' => "{$row->tanggal_sewa} {$row->jam_mulai}",
                'waktu_selesai' => "{$row->tanggal_sewa} {$row->jam_selesai}",
                'tanggal_sewa' => $row->tanggal_sewa,
                'jam_mulai' => $row->jam_mulai,
                'durasi_jam' => $row->durasi_jam,
                'jam_selesai' => $row->jam_selesai,
                'biaya_sewa' => $row->biaya_sewa,
                'total_biaya' => (int) ($row->total_bayar ?: $row->biaya_sewa ?: 0),
                'service_fee' => $row->service_fee,
                'total_bayar' => $row->total_bayar,
                'status' => $row->status,
                'catatan' => null,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ]);
        }

        Schema::enableForeignKeyConstraints();
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            $foreignKeys = DB::select(
                "SELECT CONSTRAINT_NAME
                 FROM information_schema.KEY_COLUMN_USAGE
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME = 'booking'
                   AND CONSTRAINT_NAME = 'booking_sepeda_id_sepedas_foreign'"
            );

            if (! empty($foreignKeys)) {
                DB::statement('ALTER TABLE `booking` DROP FOREIGN KEY `booking_sepeda_id_sepedas_foreign`');
            }
        }

        Schema::table('booking', function (Blueprint $table) {
            $table->dropIndex('booking_sepeda_schedule_idx');

            $columnsToDrop = array_values(array_filter([
                Schema::hasColumn('booking', 'waktu_mulai') ? 'waktu_mulai' : null,
                Schema::hasColumn('booking', 'waktu_selesai') ? 'waktu_selesai' : null,
                Schema::hasColumn('booking', 'total_biaya') ? 'total_biaya' : null,
                Schema::hasColumn('booking', 'catatan') ? 'catatan' : null,
            ]));

            if (! empty($columnsToDrop)) {
                $table->dropColumn($columnsToDrop);
            }
        });
    }
};
