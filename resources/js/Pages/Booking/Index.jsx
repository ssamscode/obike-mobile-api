import React from "react";
import { Head, Link } from "@inertiajs/react";
import AppNavbar from "../../Components/AppNavbar";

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
        case "Menunggu Konfirmasi Pembatalan":
            return "bg-amber-100 text-amber-900 border border-amber-300";
        case "Dikonfirmasi":
        case "Selesai":
            return "bg-status-available-bg text-status-available-text";
        case "Dibatalkan":
            return "bg-status-occupied-bg text-status-occupied-text";
        default:
            return "bg-surface-container text-on-surface-container";
    }
};

export default function BookingIndex({ bookings = [] }) {
    return (
        <>
            <Head title="Pesanan Saya | O'BIKE" />

            <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
                <AppNavbar />

                <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="space-y-1">
                            <h1 className="font-display text-display-lg-mobile md:text-headline-lg font-semibold tracking-tight text-on-surface">
                                Daftar Pesanan Saya
                            </h1>
                            <p className="text-body-md text-on-surface-muted">
                                Pantau status penyewaan sepeda dan rincian
                                jadwal Anda di sini.
                            </p>
                        </div>
                        <Link
                            href="/katalog"
                            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-headline text-label-lg self-start sm:self-auto"
                        >
                            Pesan Sepeda Baru
                        </Link>
                    </div>

                    {bookings.length === 0 ? (
                        <div className="bg-surface-card border border-outline rounded-xl p-12 text-center space-y-4">
                            <span
                                className="material-symbols-outlined text-4xl text-on-surface-muted"
                                aria-hidden="true"
                            >
                                receipt_long
                            </span>
                            <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                Belum ada pesanan sepeda
                            </h2>
                            <p className="text-body-md text-on-surface-muted max-w-md mx-auto">
                                Pilih unit sepeda yang tersedia di katalog untuk
                                membuat pemesanan pertama Anda.
                            </p>
                            <Link
                                href="/katalog"
                                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-headline text-label-lg"
                            >
                                Lihat Katalog Sepeda
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {bookings.map((booking) => (
                                <article
                                    key={booking.id}
                                    className="bg-surface-card border border-outline rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                                >
                                    <div className="space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <span className="font-mono text-xs font-semibold text-on-surface bg-surface px-2.5 py-1 rounded border border-outline">
                                                {booking.kode_booking}
                                            </span>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClasses(
                                                    booking.status,
                                                )}`}
                                            >
                                                {booking.status}
                                            </span>
                                        </div>
                                        <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                            {booking.sepeda?.nama_sepeda ||
                                                "Unit Sepeda"}
                                        </h2>
                                        <p className="text-body-sm text-on-surface-muted tabular-nums">
                                            {booking.waktu_mulai_formatted}{" "}
                                            &ndash;{" "}
                                            {booking.waktu_selesai_formatted} (
                                            {booking.durasi_jam} jam)
                                        </p>
                                    </div>

                                    <div className="flex sm:flex-row items-start sm:items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-outline">
                                        <div className="md:text-right">
                                            <p className="text-xs text-on-surface-muted">
                                                Total Biaya
                                            </p>
                                            <p className="font-price text-title-md font-bold text-primary tabular-nums">
                                                {formatRupiah(
                                                    booking.total_biaya,
                                                )}
                                            </p>
                                        </div>
                                        <Link
                                            href={`/booking/${booking.id}`}
                                            className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg border border-outline bg-surface hover:bg-surface-container font-headline text-label-md text-on-surface transition-colors"
                                        >
                                            Lihat Detail
                                        </Link>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </main>
            </div>
        </>
    );
}
