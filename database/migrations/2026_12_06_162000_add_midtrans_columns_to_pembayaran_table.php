<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            if (Schema::hasColumn('pembayaran', 'bukti_transfer')) {
                $table->string('bukti_transfer')->nullable()->change();
            }

            if (! Schema::hasColumn('pembayaran', 'midtrans_order_id')) {
                $table->string('midtrans_order_id', 100)->nullable()->unique()->after('booking_id');
            }

            if (! Schema::hasColumn('pembayaran', 'snap_token')) {
                $table->string('snap_token', 255)->nullable()->after('midtrans_order_id');
            }

            if (! Schema::hasColumn('pembayaran', 'payment_type')) {
                $table->string('payment_type', 80)->nullable()->after('metode_pembayaran');
            }

            if (! Schema::hasColumn('pembayaran', 'transaction_status')) {
                $table->string('transaction_status', 50)->nullable()->after('status_verifikasi');
            }

            if (! Schema::hasColumn('pembayaran', 'raw_response')) {
                $table->longText('raw_response')->nullable()->after('verified_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('pembayaran', 'midtrans_order_id') ? 'midtrans_order_id' : null,
                Schema::hasColumn('pembayaran', 'snap_token') ? 'snap_token' : null,
                Schema::hasColumn('pembayaran', 'payment_type') ? 'payment_type' : null,
                Schema::hasColumn('pembayaran', 'transaction_status') ? 'transaction_status' : null,
                Schema::hasColumn('pembayaran', 'raw_response') ? 'raw_response' : null,
            ]));

            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
