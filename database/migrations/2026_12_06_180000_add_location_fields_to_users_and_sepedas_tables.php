<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'alamat_mitra')) {
                $table->text('alamat_mitra')->nullable()->after('alamat_lokasi');
            }
            if (! Schema::hasColumn('users', 'latitude')) {
                $table->decimal('latitude', 10, 7)->nullable()->after('alamat_mitra');
            }
            if (! Schema::hasColumn('users', 'longitude')) {
                $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            }
        });

        Schema::table('sepedas', function (Blueprint $table) {
            if (! Schema::hasColumn('sepedas', 'lokasi_parkir')) {
                $table->string('lokasi_parkir')->nullable()->after('lokasi_rental');
            }
            if (! Schema::hasColumn('sepedas', 'alamat_lengkap')) {
                $table->text('alamat_lengkap')->nullable()->after('lokasi_parkir');
            }
            if (! Schema::hasColumn('sepedas', 'latitude')) {
                $table->decimal('latitude', 10, 7)->nullable()->after('alamat_lengkap');
            }
            if (! Schema::hasColumn('sepedas', 'longitude')) {
                $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $columns = array_values(array_filter(
                ['alamat_mitra', 'latitude', 'longitude'],
                fn (string $col) => Schema::hasColumn('users', $col)
            ));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('sepedas', function (Blueprint $table) {
            $columns = array_values(array_filter(
                ['lokasi_parkir', 'alamat_lengkap', 'latitude', 'longitude'],
                fn (string $col) => Schema::hasColumn('sepedas', $col)
            ));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
