import React, { useMemo, useState } from "react";
import { Head, Link, usePage } from "@inertiajs/react";
import AppNavbar from "../../Components/AppNavbar";
import CancelBookingModal from "../../Components/CancelBookingModal";

const FILTER_TABS = [
    { id: "Semua", label: "Semua" },
    { id: "Menunggu Pembayaran", label: "Menunggu Pembayaran" },
    { id: "Menunggu Verifikasi", label: "Menunggu Verifikasi" },
    { id: "Dikonfirmasi", label: "Aktif / Lunas" },
    { id: "Menunggu Konfirmasi Pembatalan", label: "Pengajuan Batal" },
    { id: "Selesai", label: "Selesai" },
    { id: "Dibatalkan", label: "Dibatalkan" },
];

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

export default function PenyewaDashboard({
    stats = {
        aktif: 0,
        menunggu_pembayaran: 0,
        menunggu_verifikasi: 0,
        selesai: 0,
    },
    ongoingBookings = [],
    bookings = [],
}) {
    const { auth, flash } = usePage().props;
    const [statusFilter, setStatusFilter] = useState("Semua");
    const [cancelTarget, setCancelTarget] = useState(null);

    const filteredBookings = useMemo(() => {
        if (statusFilter === "Semua") return bookings;
        return bookings.filter((b) => b.status === statusFilter);
    }, [bookings, statusFilter]);

    return (
        <>
            <Head title="Dashboard Penyewa | O'BIKE" />

            <CancelBookingModal
                open={Boolean(cancelTarget)}
                onClose={() => setCancelTarget(null)}
                booking={cancelTarget}
            />

            <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
                <AppNavbar />

                <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
                    {flash?.success && (
                        <div
                            role="status"
                            className="px-4 py-3.5 rounded-xl bg-status-available-bg text-status-available-text border border-sage/30 text-body-md font-medium"
                        >
                            {flash.success}
                        </div>
                    )}

                    {/* Welcome & Quick Action */}
                    <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="space-y-1">
                            <p className="text-label-md font-semibold text-primary">
                                Area Penyewa O&apos;BIKE
                            </p>
                            <h1 className="font-display text-display-lg-mobile md:text-headline-lg font-semibold tracking-tight text-on-surface">
                                Halo, {auth?.user?.name}
                            </h1>
                            <p className="text-body-md text-on-surface-muted">
                                Pantau status pembayaran, jadwal sewa aktif, dan
                                riwayat perjalanan sepeda Anda.
                            </p>
                        </div>
                        <Link
                            href="/katalog"
                            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-headline text-label-lg self-start sm:self-auto"
                        >
                            Sewa Sepeda Sekarang
                        </Link>
                    </section>

                    {/* 4 Activity Summary Cards */}
                    <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs font-medium text-on-surface-muted">
                                Sewa Aktif / Lunas
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-status-available-text mt-1 tabular-nums">
                                {stats.aktif}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs font-medium text-on-surface-muted">
                                Menunggu Pembayaran
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-status-pending-text mt-1 tabular-nums">
                                {stats.menunggu_pembayaran}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs font-medium text-on-surface-muted">
                                Menunggu Verifikasi
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-primary mt-1 tabular-nums">
                                {stats.menunggu_verifikasi}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs font-medium text-on-surface-muted">
                                Perjalanan Selesai
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-on-surface mt-1 tabular-nums">
                                {stats.selesai}
                            </p>
                        </div>
                    </section>

                    {/* Ongoing Rental Tracker */}
                    {ongoingBookings.length > 0 && (
                        <section className="space-y-4">
                            <h2 className="font-display text-headline-md font-semibold tracking-tight text-on-surface">
                                Pesanan Berjalan &amp; Perlu Tindakan
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {ongoingBookings.map((item) => {
                                    const needsUpload =
                                        item.status === "Menunggu Pembayaran" ||
                                        item.pembayaran?.status_verifikasi ===
                                            "Ditolak";
                                    return (
                                        <article
                                            key={item.id}
                                            className="bg-surface-card border border-outline rounded-xl p-5 flex flex-col justify-between gap-4"
                                        >
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-mono text-xs font-semibold text-on-surface">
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
                                                <h3 className="font-title text-title-md text-on-surface">
                                                    {item.sepeda?.nama_sepeda ||
                                                        "Unit Sepeda"}
                                                </h3>
                                                <p className="text-xs text-on-surface-muted tabular-nums">
                                                    {item.waktu_mulai_formatted}{" "}
                                                    &ndash;{" "}
                                                    {
                                                        item.waktu_selesai_formatted
                                                    }
                                                </p>
                                                {item.pembayaran
                                                    ?.status_verifikasi ===
                                                    "Ditolak" && (
                                                    <p className="text-xs text-status-occupied-text font-medium">
                                                        Bukti ditolak:{" "}
                                                        {
                                                            item.pembayaran
                                                                .alasan_penolakan
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline">
                                                <span className="font-price text-body-md font-bold text-primary tabular-nums">
                                                    {formatRupiah(
                                                        item.total_biaya,
                                                    )}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    {["Menunggu Pembayaran", "Menunggu Verifikasi", "Dikonfirmasi"].includes(
                                                        item.status,
                                                    ) && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setCancelTarget(item)
                                                            }
                                                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-status-occupied-text/30 bg-status-occupied-bg hover:bg-red-100 text-status-occupied-text text-xs font-semibold cursor-pointer"
                                                        >
                                                            {item.status ===
                                                            "Menunggu Pembayaran"
                                                                ? "Batalkan"
                                                                : "Ajukan Batal"}
                                                        </button>
                                                    )}
                                                    <Link
                                                        href={`/booking/${item.id}`}
                                                        className={`min-h-[38px] inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                                                            needsUpload
                                                                ? "bg-primary text-on-primary hover:bg-sage-hover"
                                                                : "border border-outline bg-surface hover:bg-surface-container text-on-surface"
                                                        }`}
                                                    >
                                                        {needsUpload
                                                            ? "Bayar Sekarang"
                                                            : "Lihat Detail"}
                                                    </Link>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Filterable History */}
                    <section className="bg-surface-card border border-outline rounded-xl p-6 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <h2 className="font-display text-headline-md font-semibold tracking-tight text-on-surface">
                                Riwayat Pemesanan &amp; Transaksi
                            </h2>
                            <div className="flex flex-wrap gap-1.5">
                                {FILTER_TABS.map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setStatusFilter(tab.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                            statusFilter === tab.id
                                                ? "bg-primary text-on-primary border-primary"
                                                : "bg-surface text-on-surface-muted border-outline hover:text-on-surface"
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {filteredBookings.length === 0 ? (
                            <div className="py-10 text-center space-y-3">
                                <p className="text-body-md text-on-surface-muted">
                                    Belum ada pesanan pada kategori ini.
                                </p>
                                <Link
                                    href="/katalog"
                                    className="inline-flex items-center px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md font-semibold hover:bg-sage-hover"
                                >
                                    Jelajahi Katalog Sepeda
                                </Link>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-body-sm">
                                    <thead>
                                        <tr className="border-b border-outline text-xs text-on-surface-muted">
                                            <th className="py-3 pr-4 font-semibold">
                                                Kode &amp; Unit
                                            </th>
                                            <th className="py-3 pr-4 font-semibold">
                                                Jadwal Sewa
                                            </th>
                                            <th className="py-3 pr-4 font-semibold">
                                                Total Bayar
                                            </th>
                                            <th className="py-3 pr-4 font-semibold">
                                                Status
                                            </th>
                                            <th className="py-3 text-right font-semibold">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline">
                                        {filteredBookings.map((b) => (
                                            <tr key={b.id}>
                                                <td className="py-3.5 pr-4">
                                                    <p className="font-mono text-xs font-semibold text-on-surface">
                                                        {b.kode_booking}
                                                    </p>
                                                    <p className="font-medium text-on-surface mt-0.5">
                                                        {b.sepeda
                                                            ?.nama_sepeda ||
                                                            "Unit Sepeda"}
                                                    </p>
                                                </td>
                                                <td className="py-3.5 pr-4 text-on-surface-muted tabular-nums">
                                                    {b.waktu_mulai_formatted} (
                                                    {b.durasi_jam} jam)
                                                </td>
                                                <td className="py-3.5 pr-4 font-semibold text-primary tabular-nums">
                                                    {formatRupiah(
                                                        b.total_biaya,
                                                    )}
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    <span
                                                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClasses(
                                                            b.status,
                                                        )}`}
                                                    >
                                                        {b.status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        {["Menunggu Pembayaran", "Menunggu Verifikasi", "Dikonfirmasi"].includes(
                                                            b.status,
                                                        ) && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setCancelTarget(b)
                                                                }
                                                                className="px-3 py-1.5 rounded-lg border border-status-occupied-text/30 text-status-occupied-text hover:bg-status-occupied-bg text-xs font-semibold cursor-pointer"
                                                            >
                                                                {b.status ===
                                                                "Menunggu Pembayaran"
                                                                    ? "Batalkan"
                                                                    : "Ajukan Batal"}
                                                            </button>
                                                        )}
                                                        <Link
                                                            href={`/booking/${b.id}`}
                                                            className="px-3 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-xs font-semibold text-on-surface"
                                                        >
                                                            Detail
                                                        </Link>
                                                        <Link
                                                            href={`/booking/create?sepeda_id=${b.sepeda?.id || ""}`}
                                                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-primary hover:underline"
                                                        >
                                                            Sewa Lagi
                                                        </Link>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </main>
            </div>
        </>
    );
}
