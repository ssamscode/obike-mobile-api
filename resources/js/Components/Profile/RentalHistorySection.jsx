import React from "react";
import { Link } from "@inertiajs/react";

const formatRupiah = (amount) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(amount || 0));

const getStatusBadgeClasses = (status) => {
    switch (status) {
        case "Menunggu Pembayaran":
        case "Menunggu Verifikasi":
            return "bg-status-pending-bg text-status-pending-text";
        case "Dikonfirmasi":
        case "Selesai":
            return "bg-status-available-bg text-status-available-text";
        case "Dibatalkan":
            return "bg-status-occupied-bg text-status-occupied-text";
        default:
            return "bg-surface-container text-on-surface-container";
    }
};

export default function RentalHistorySection({
    recentBookings = [],
    bookingStats = { total: 0, menunggu_pembayaran: 0, selesai: 0 },
}) {
    return (
        <section className="bg-surface-card border border-outline rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                    <h2 className="font-display text-headline-md font-semibold tracking-tight text-on-surface">
                        Riwayat Sewa &amp; Aktivitas
                    </h2>
                    <p className="text-body-sm text-on-surface-muted">
                        Ringkasan pemesanan sepeda terakhir pada akun Anda.
                    </p>
                </div>
                <Link
                    href="/booking"
                    className="min-h-[40px] inline-flex items-center px-4 py-2 rounded-lg border border-outline bg-surface hover:bg-surface-container font-headline text-label-md text-on-surface transition-colors self-start sm:self-auto"
                >
                    Lihat Semua Pesanan
                </Link>
            </div>

            <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-surface border border-outline p-4">
                    <p className="text-xs text-on-surface-muted">
                        Total Pesanan
                    </p>
                    <p className="font-display text-headline-md font-semibold text-on-surface mt-1 tabular-nums">
                        {bookingStats.total}
                    </p>
                </div>
                <div className="rounded-lg bg-surface border border-outline p-4">
                    <p className="text-xs text-on-surface-muted">
                        Menunggu Bayar
                    </p>
                    <p className="font-display text-headline-md font-semibold text-status-pending-text mt-1 tabular-nums">
                        {bookingStats.menunggu_pembayaran}
                    </p>
                </div>
                <div className="rounded-lg bg-surface border border-outline p-4">
                    <p className="text-xs text-on-surface-muted">Selesai</p>
                    <p className="font-display text-headline-md font-semibold text-status-available-text mt-1 tabular-nums">
                        {bookingStats.selesai}
                    </p>
                </div>
            </div>

            {recentBookings.length === 0 ? (
                <div className="rounded-xl bg-surface border border-outline p-8 text-center space-y-3">
                    <p className="font-title text-title-md text-on-surface">
                        Belum ada riwayat penyewaan
                    </p>
                    <p className="text-body-sm text-on-surface-muted max-w-sm mx-auto">
                        Mulai pilih sepeda yang tersedia di katalog untuk
                        membuat pemesanan pertama Anda.
                    </p>
                    <Link
                        href="/katalog"
                        className="inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-headline text-label-md"
                    >
                        Buka Katalog Sepeda
                    </Link>
                </div>
            ) : (
                <div className="space-y-3">
                    {recentBookings.map((item) => (
                        <div
                            key={item.id}
                            className="rounded-xl border border-outline bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-on-surface bg-surface-card px-2 py-0.5 rounded border border-outline">
                                        {item.kode_booking}
                                    </span>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClasses(
                                            item.status,
                                        )}`}
                                    >
                                        {item.status}
                                    </span>
                                </div>
                                <p className="font-title text-body-md font-semibold text-on-surface">
                                    {item.sepeda?.nama_sepeda || "Unit Sepeda"}
                                </p>
                                <p className="text-xs text-on-surface-muted tabular-nums">
                                    {item.waktu_mulai_formatted} &ndash;{" "}
                                    {item.waktu_selesai_formatted} (
                                    {item.durasi_jam} jam)
                                </p>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-4">
                                <span className="font-price text-body-md font-bold text-primary tabular-nums">
                                    {formatRupiah(item.total_biaya)}
                                </span>
                                <Link
                                    href={`/booking/${item.id}`}
                                    className="min-h-[38px] inline-flex items-center px-3.5 py-1.5 rounded-lg border border-outline bg-surface-card hover:bg-surface-container text-xs font-semibold text-on-surface"
                                >
                                    Detail
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
