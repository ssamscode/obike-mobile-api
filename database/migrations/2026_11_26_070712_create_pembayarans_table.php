<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pembayaran', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->unique()->constrained('booking')->onDelete('cascade');
            $table->string('metode_pembayaran')->default('QRIS / Transfer Bank');
            $table->string('bukti_transfer');
            $table->decimal('nominal', 10, 2);
            $table->enum('status_verifikasi', ['Pending', 'Valid', 'Ditolak'])->default('Pending');
            $table->timestamp('waktu_upload')->useCurrent();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pembayaran');
    }
};
