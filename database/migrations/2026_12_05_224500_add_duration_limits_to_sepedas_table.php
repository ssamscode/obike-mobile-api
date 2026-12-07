<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sepedas', function (Blueprint $table) {
            if (! Schema::hasColumn('sepedas', 'min_durasi_jam')) {
                $table->unsignedSmallInteger('min_durasi_jam')->default(1)->after('tarif_per_jam');
            }

            if (! Schema::hasColumn('sepedas', 'max_durasi_jam')) {
                $table->unsignedSmallInteger('max_durasi_jam')->default(72)->after('min_durasi_jam');
            }
        });
    }

    public function down(): void
    {
        Schema::table('sepedas', function (Blueprint $table) {
            $columns = array_values(array_filter([
                Schema::hasColumn('sepedas', 'min_durasi_jam') ? 'min_durasi_jam' : null,
                Schema::hasColumn('sepedas', 'max_durasi_jam') ? 'max_durasi_jam' : null,
            ]));

            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
