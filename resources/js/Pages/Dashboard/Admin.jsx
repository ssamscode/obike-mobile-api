import React, { useMemo, useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import AppNavbar from "../../Components/AppNavbar";
import ProofLightboxModal from "../../Components/ProofLightboxModal";
import ConfirmModal from "../../Components/ConfirmModal";

const formatRupiah = (amount) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(amount || 0));

const BOOKING_FILTERS = [
    { id: "Semua", label: "Semua" },
    { id: "Menunggu Pembayaran", label: "Menunggu Bayar" },
    { id: "COD", label: "Menunggu COD" },
    { id: "Dikonfirmasi", label: "Dibayar / Aktif" },
    { id: "Menunggu Konfirmasi Pembatalan", label: "Pengajuan Batal" },
    { id: "Selesai", label: "Selesai" },
    { id: "Dibatalkan", label: "Dibatalkan" },
];

const getBookingStatusBadge = (status, isCodPending) => {
    if (isCodPending) {
        return "bg-amber-100 text-amber-900 border border-amber-300";
    }
    switch (status) {
        case "Dikonfirmasi":
        case "Selesai":
            return "bg-status-available-bg text-status-available-text";
        case "Menunggu Konfirmasi Pembatalan":
            return "bg-amber-200 text-amber-950";
        case "Menunggu Pembayaran":
        case "Menunggu Verifikasi":
            return "bg-status-pending-bg text-status-pending-text";
        case "Dibatalkan":
            return "bg-status-occupied-bg text-status-occupied-text";
        default:
            return "bg-surface-container text-on-surface-container";
    }
};

export default function AdminDashboard({
    kpis = {
        total_gmv: 0,
        platform_revenue: 0,
        mitra_net_payout: 0,
        total_penyewa: 0,
        total_mitra: 0,
        total_sepeda: 0,
        total_sepeda_aktif: 0,
        sepeda_tersedia: 0,
        sepeda_dibooking: 0,
        sepeda_tidak_tersedia: 0,
        pending_verifications: 0,
        pending_cancellations: 0,
        pending_reviews: 0,
    },
    pendingVerifications = [],
    users = [],
    sepedas = [],
    recentBookings = [],
}) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState("transaksi");
    const [selectedPayment, setSelectedPayment] = useState(null);
    const [selectedBookingCode, setSelectedBookingCode] = useState("");

    // Search & filter states
    const [bookingSearch, setBookingSearch] = useState("");
    const [bookingStatusFilter, setBookingStatusFilter] = useState("Semua");
    const [mitraSearch, setMitraSearch] = useState("");
    const [penyewaSearch, setPenyewaSearch] = useState("");
    const [fleetSearch, setFleetSearch] = useState("");

    // ConfirmModal states
    const [confirmState, setConfirmState] = useState(null);
    const [processing, setProcessing] = useState(false);

    // Reject cancellation modal state
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectNote, setRejectNote] = useState("");

    const mitraList = useMemo(() => {
        const q = mitraSearch.trim().toLowerCase();
        return users
            .filter((u) => u.role === "mitra")
            .filter(
                (u) =>
                    !q ||
                    String(u.name || "")
                        .toLowerCase()
                        .includes(q) ||
                    String(u.nama_rental || "")
                        .toLowerCase()
                        .includes(q) ||
                    String(u.email || "")
                        .toLowerCase()
                        .includes(q) ||
                    String(u.alamat_mitra || "")
                        .toLowerCase()
                        .includes(q),
            );
    }, [users, mitraSearch]);

    const penyewaList = useMemo(() => {
        const q = penyewaSearch.trim().toLowerCase();
        return users
            .filter((u) => u.role === "penyewa")
            .filter(
                (u) =>
                    !q ||
                    String(u.name || "")
                        .toLowerCase()
                        .includes(q) ||
                    String(u.email || "")
                        .toLowerCase()
                        .includes(q) ||
                    String(u.no_hp || "")
                        .toLowerCase()
                        .includes(q),
            );
    }, [users, penyewaSearch]);

    const filteredBookings = useMemo(() => {
        const q = bookingSearch.trim().toLowerCase();
        return recentBookings.filter((b) => {
            const isCodPending =
                b.is_cod &&
                b.status === "Menunggu Pembayaran" &&
                b.status_verifikasi === "Pending";

            if (bookingStatusFilter === "COD") {
                if (!isCodPending) return false;
            } else if (
                bookingStatusFilter !== "Semua" &&
                b.status !== bookingStatusFilter
            ) {
                return false;
            }

            if (!q) return true;
            return (
                String(b.kode_booking || "")
                    .toLowerCase()
                    .includes(q) ||
                String(b.penyewa_nama || "")
                    .toLowerCase()
                    .includes(q) ||
                String(b.mitra_nama || "")
                    .toLowerCase()
                    .includes(q) ||
                String(b.sepeda_nama || "")
                    .toLowerCase()
                    .includes(q)
            );
        });
    }, [recentBookings, bookingSearch, bookingStatusFilter]);

    const filteredFleet = useMemo(() => {
        const q = fleetSearch.trim().toLowerCase();
        if (!q) return sepedas;
        return sepedas.filter(
            (s) =>
                String(s.nama_sepeda || "")
                    .toLowerCase()
                    .includes(q) ||
                String(s.kode_unit || "")
                    .toLowerCase()
                    .includes(q) ||
                String(s.mitra_nama || "")
                    .toLowerCase()
                    .includes(q) ||
                String(s.lokasi_parkir || "")
                    .toLowerCase()
                    .includes(q),
        );
    }, [sepedas, fleetSearch]);

    const executeConfirmedAction = () => {
        if (!confirmState) return;
        setProcessing(true);

        const options = {
            preserveScroll: true,
            onSuccess: () => setConfirmState(null),
            onFinish: () => setProcessing(false),
        };

        if (confirmState.method === "patch") {
            router.patch(confirmState.url, confirmState.payload || {}, options);
        } else if (confirmState.method === "delete") {
            router.delete(confirmState.url, options);
        } else {
            router.post(confirmState.url, confirmState.payload || {}, options);
        }
    };

    const openToggleActiveModal = (user) => {
        const willActivate = !user.is_active;
        setConfirmState({
            method: "patch",
            url: `/admin/users/${user.id}/toggle-active`,
            variant: willActivate ? "primary" : "warning",
            icon: willActivate ? "person_check" : "person_off",
            eyebrow: "Manajemen Akun",
            title: willActivate
                ? `Aktifkan Kembali Akun ${user.name}?`
                : `Tangguhkan Akun ${user.name}?`,
            confirmLabel: willActivate ? "Ya, Aktifkan Akun" : "Ya, Tangguhkan",
            description: willActivate
                ? `Akun ${user.email} akan kembali aktif dan dapat mengakses platform O'BIKE.`
                : `Akun ${user.email} akan ditangguhkan sementara sehingga tidak dapat melakukan login maupun transaksi baru.`,
        });
    };

    const openVerifyMitraModal = (user) => {
        const willVerify = !user.is_verified_mitra;
        setConfirmState({
            method: "patch",
            url: `/admin/users/${user.id}/toggle-verify-mitra`,
            variant: willVerify ? "primary" : "warning",
            icon: "verified",
            eyebrow: "Verifikasi Mitra",
            title: willVerify
                ? `Verifikasi Mitra ${user.nama_rental || user.name}?`
                : `Cabut Verifikasi ${user.nama_rental || user.name}?`,
            confirmLabel: willVerify
                ? "Ya, Verifikasi Mitra"
                : "Ya, Cabut Verifikasi",
            description: willVerify
                ? `Mitra ${user.nama_rental || user.name} akan mendapatkan status Mitra Terverifikasi pada platform O'BIKE.`
                : `Status verifikasi resmi untuk mitra ${user.nama_rental || user.name} akan dicabut.`,
        });
    };

    const openDeleteUserModal = (user) => {
        setConfirmState({
            method: "delete",
            url: `/admin/users/${user.id}`,
            variant: "danger",
            icon: "delete_forever",
            eyebrow: "Hapus Akun Permanen",
            title: `Hapus Akun ${user.name}?`,
            confirmLabel: "Ya, Hapus Akun",
            description: `Akun ${user.email} (${user.role}) akan dihapus secara permanen dari sistem. Penghapusan akan ditolak otomatis apabila akun masih memiliki pesanan aktif.`,
        });
    };

    const openToggleBikeStatusModal = (bike) => {
        const nextStatus =
            bike.status === "tidak_tersedia" ? "tersedia" : "tidak_tersedia";
        const willSuspend = nextStatus === "tidak_tersedia";
        setConfirmState({
            method: "patch",
            url: `/admin/sepeda/${bike.id}/status`,
            payload: { status: nextStatus },
            variant: willSuspend ? "warning" : "primary",
            icon: willSuspend ? "build_circle" : "directions_bike",
            eyebrow: "Intervensi Status Armada",
            title: willSuspend
                ? `Tangguhkan Unit ${bike.nama_sepeda}?`
                : `Aktifkan Kembali ${bike.nama_sepeda}?`,
            confirmLabel: willSuspend
                ? "Ya, Tandai Tidak Tersedia"
                : "Ya, Tandai Tersedia",
            description: willSuspend
                ? `Unit ${bike.nama_sepeda} (${bike.kode_unit}) milik ${bike.mitra_nama} akan diubah menjadi Tidak Tersedia / Maintenance sehingga tidak dapat dipesan pelanggan.`
                : `Unit ${bike.nama_sepeda} (${bike.kode_unit}) akan diaktifkan kembali menjadi Tersedia di katalog publik.`,
        });
    };

    const openApproveCancelModal = (booking) => {
        setConfirmState({
            method: "post",
            url: `/booking/${booking.id}/cancel/respond`,
            payload: { action: "approve" },
            variant: "danger",
            icon: "cancel",
            eyebrow: "Intervensi Pembatalan Admin",
            title: `Setujui Pembatalan ${booking.kode_booking}?`,
            confirmLabel: "Ya, Setujui Pembatalan & Refund",
            description: `Pesanan ${booking.kode_booking} (${booking.sepeda_nama}) oleh ${booking.penyewa_nama} akan dibatalkan, status refund dicatat, komisi & GMV disesuaikan, serta unit sepeda kembali Tersedia.`,
        });
    };

    const handleRejectCancellationSubmit = (e) => {
        e.preventDefault();
        if (!rejectTarget || rejectNote.trim().length < 5) return;
        setProcessing(true);
        router.post(
            `/booking/${rejectTarget.id}/cancel/respond`,
            {
                action: "reject",
                catatan_respon_batal: rejectNote.trim(),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRejectTarget(null);
                    setRejectNote("");
                },
                onFinish: () => setProcessing(false),
            },
        );
    };

    const pendingReviewsCount = Number(
        kpis.pending_reviews ??
            Number(kpis.pending_verifications || 0) +
                Number(kpis.pending_cancellations || 0),
    );

    return (
        <>
            <Head title="Pusat Kendali Platform O'BIKE | Admin" />

            <ProofLightboxModal
                open={Boolean(selectedPayment)}
                onClose={() => setSelectedPayment(null)}
                payment={selectedPayment}
                bookingCode={selectedBookingCode}
                canVerify
            />

            <ConfirmModal
                open={Boolean(confirmState)}
                onClose={() => setConfirmState(null)}
                onConfirm={executeConfirmedAction}
                processing={processing}
                variant={confirmState?.variant || "primary"}
                icon={confirmState?.icon}
                eyebrow={confirmState?.eyebrow}
                title={confirmState?.title || "Konfirmasi Tindakan"}
                description={confirmState?.description}
                confirmLabel={confirmState?.confirmLabel || "Konfirmasi"}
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
                    {flash?.error && (
                        <div
                            role="alert"
                            className="px-4 py-3.5 rounded-xl bg-status-occupied-bg text-status-occupied-text border border-status-occupied-text/20 text-body-md font-medium"
                        >
                            {flash.error}
                        </div>
                    )}

                    {/* Editorial Header */}
                    <section className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                            Admin Control Tower &bull; O&apos;BIKE
                        </p>
                        <h1 className="font-display text-display-lg-mobile md:text-headline-lg font-semibold tracking-tight text-on-surface">
                            Pusat Kendali Platform O&apos;BIKE
                        </h1>
                        <p className="text-body-md text-on-surface-muted max-w-3xl">
                            Pantau performa transaksi, komisi platform 15%,
                            manajemen mitra &amp; penyewa, serta pengawasan
                            seluruh armada.
                        </p>
                    </section>

                    {/* Executive KPI Grid (5 Cards) */}
                    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="rounded-xl border border-primary/30 bg-primary/8 p-5 space-y-1">
                            <p className="text-xs font-semibold text-primary">
                                Pendapatan Komisi Platform (15%)
                            </p>
                            <p className="font-price text-headline-md font-bold text-primary tabular-nums">
                                {formatRupiah(kpis.platform_revenue)}
                            </p>
                            <p className="text-[11px] text-on-surface-muted tabular-nums">
                                Hak Mitra (85%):{" "}
                                <strong className="text-on-surface">
                                    {formatRupiah(kpis.mitra_net_payout || 0)}
                                </strong>
                            </p>
                        </div>

                        <div className="bg-surface-card border border-outline rounded-xl p-5 space-y-1">
                            <p className="text-xs text-on-surface-muted">
                                Total Perputaran Transaksi (GMV)
                            </p>
                            <p className="font-price text-headline-md font-bold text-on-surface tabular-nums">
                                {formatRupiah(kpis.total_gmv)}
                            </p>
                            <p className="text-[11px] text-on-surface-muted">
                                Dari pesanan terkonfirmasi &amp; selesai
                            </p>
                        </div>

                        <div className="bg-surface-card border border-outline rounded-xl p-5 space-y-1">
                            <p className="text-xs text-on-surface-muted">
                                Total Pengguna
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-on-surface tabular-nums">
                                {Number(kpis.total_penyewa || 0) +
                                    Number(kpis.total_mitra || 0)}
                            </p>
                            <p className="text-[11px] text-on-surface-muted tabular-nums">
                                {kpis.total_penyewa} Pelanggan &bull;{" "}
                                {kpis.total_mitra} Mitra
                            </p>
                        </div>

                        <div className="bg-surface-card border border-outline rounded-xl p-5 space-y-1">
                            <p className="text-xs text-on-surface-muted">
                                Total Armada Sepeda
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-on-surface tabular-nums">
                                {kpis.total_sepeda ?? sepedas.length}
                            </p>
                            <p className="text-[11px] text-on-surface-muted tabular-nums">
                                {kpis.sepeda_tersedia ?? 0} Tersedia &bull;{" "}
                                {kpis.sepeda_dibooking ?? 0} Disewa
                            </p>
                        </div>

                        <div
                            className={`rounded-xl border p-5 space-y-1 ${
                                pendingReviewsCount > 0
                                    ? "border-amber-300 bg-amber-50/80"
                                    : "border-outline bg-surface-card"
                            }`}
                        >
                            <p
                                className={`text-xs font-semibold ${
                                    pendingReviewsCount > 0
                                        ? "text-amber-900"
                                        : "text-on-surface-muted"
                                }`}
                            >
                                Perlu Tinjauan
                            </p>
                            <p
                                className={`font-display text-headline-lg font-semibold tabular-nums ${
                                    pendingReviewsCount > 0
                                        ? "text-amber-900"
                                        : "text-on-surface"
                                }`}
                            >
                                {pendingReviewsCount}
                            </p>
                            <p className="text-[11px] text-on-surface-muted tabular-nums">
                                {kpis.pending_verifications || 0} Verifikasi
                                &bull; {kpis.pending_cancellations || 0} Batal
                            </p>
                        </div>
                    </section>

                    {/* Priority Proof Verification Alert Strip if any */}
                    {pendingVerifications.length > 0 && (
                        <section className="rounded-xl border border-amber-300 bg-amber-50/75 p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-amber-950 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[20px] text-amber-700">
                                        receipt_long
                                    </span>
                                    Antrean Bukti Pembayaran Menunggu Verifikasi
                                    ({pendingVerifications.length})
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {pendingVerifications.map((p) => (
                                    <div
                                        key={p.id}
                                        className="rounded-lg border border-amber-200 bg-white/90 p-3.5 flex items-center justify-between gap-3"
                                    >
                                        <div className="min-w-0 text-xs space-y-0.5">
                                            <p className="font-mono font-semibold text-on-surface">
                                                {p.booking?.kode_booking}{" "}
                                                &middot;{" "}
                                                <span className="font-sans text-primary">
                                                    {formatRupiah(p.nominal)}
                                                </span>
                                            </p>
                                            <p className="text-on-surface-muted truncate">
                                                {p.booking?.penyewa_nama} &bull;{" "}
                                                {p.booking?.sepeda_nama}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedPayment(p);
                                                setSelectedBookingCode(
                                                    p.booking?.kode_booking ||
                                                        "",
                                                );
                                            }}
                                            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-primary hover:bg-sage-hover text-on-primary text-xs font-semibold cursor-pointer shrink-0"
                                        >
                                            Periksa Bukti
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Clean Tabbed Navigation (4 Tabs) */}
                    <div
                        role="tablist"
                        aria-label="Navigasi pusat kendali admin"
                        className="flex flex-wrap items-center gap-2 border-b border-outline pb-3"
                    >
                        {[
                            {
                                id: "transaksi",
                                label: `Ringkasan & Transaksi (${recentBookings.length})`,
                            },
                            {
                                id: "mitra",
                                label: `Manajemen Mitra (${kpis.total_mitra})`,
                            },
                            {
                                id: "penyewa",
                                label: `Manajemen Penyewa (${kpis.total_penyewa})`,
                            },
                            {
                                id: "armada",
                                label: `Pengawasan Armada (${sepedas.length})`,
                            },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`min-h-[42px] px-4 py-2 rounded-lg font-headline text-label-md transition-colors cursor-pointer ${
                                    activeTab === tab.id
                                        ? "bg-primary text-on-primary"
                                        : "bg-surface-card border border-outline text-on-surface-muted hover:text-on-surface"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* TAB 1: Ringkasan & Transaksi */}
                    {activeTab === "transaksi" && (
                        <section className="bg-surface-card border border-outline rounded-xl p-6 space-y-5">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div>
                                    <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                        Buku Besar Transaksi &amp; Pembatalan
                                    </h2>
                                    <p className="text-xs text-on-surface-muted mt-0.5">
                                        Rincian bagi hasil otomatis 15% komisi
                                        platform dan 85% hak bersih Mitra.
                                    </p>
                                </div>
                                <input
                                    type="search"
                                    value={bookingSearch}
                                    onChange={(e) =>
                                        setBookingSearch(e.target.value)
                                    }
                                    placeholder="Cari kode OBK, penyewa, mitra, atau sepeda..."
                                    className="w-full lg:w-80 min-h-[40px] px-3.5 py-2 rounded-lg border border-outline bg-surface text-xs text-on-surface focus:outline-none focus:border-primary"
                                />
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {BOOKING_FILTERS.map((f) => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() =>
                                            setBookingStatusFilter(f.id)
                                        }
                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                                            bookingStatusFilter === f.id
                                                ? "bg-primary text-on-primary border-primary"
                                                : "bg-surface text-on-surface-muted border-outline hover:text-on-surface"
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>

                            {filteredBookings.length === 0 ? (
                                <p className="text-body-sm text-on-surface-muted py-10 text-center">
                                    Tidak ada transaksi yang cocok dengan filter
                                    saat ini.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-outline text-on-surface-muted">
                                                <th className="py-3 pr-4 font-semibold">
                                                    Kode &amp; Jadwal
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Penyewa &amp; Mitra
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Metode
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-right">
                                                    Total Bayar
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-right">
                                                    Komisi 15%
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-right">
                                                    Hak Mitra 85%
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
                                            {filteredBookings.map((b) => {
                                                const isCodPending =
                                                    b.is_cod &&
                                                    b.status ===
                                                        "Menunggu Pembayaran" &&
                                                    b.status_verifikasi ===
                                                        "Pending";
                                                const isPendingCancel =
                                                    b.status ===
                                                    "Menunggu Konfirmasi Pembatalan";

                                                return (
                                                    <tr
                                                        key={b.id}
                                                        className={
                                                            isPendingCancel
                                                                ? "bg-amber-50/60"
                                                                : ""
                                                        }
                                                    >
                                                        <td className="py-3.5 pr-4">
                                                            <p className="font-mono font-semibold text-on-surface">
                                                                {b.kode_booking}
                                                            </p>
                                                            <p className="text-[11px] text-on-surface-muted tabular-nums">
                                                                {
                                                                    b.waktu_mulai_formatted
                                                                }{" "}
                                                                ({b.durasi_jam}{" "}
                                                                jam)
                                                            </p>
                                                        </td>
                                                        <td className="py-3.5 pr-4">
                                                            <p className="font-semibold text-on-surface">
                                                                {b.penyewa_nama}
                                                            </p>
                                                            <p className="text-[11px] text-on-surface-muted">
                                                                {b.sepeda_nama}{" "}
                                                                &bull;{" "}
                                                                {b.mitra_nama}
                                                            </p>
                                                            {isPendingCancel &&
                                                                b.alasan_pembatalan && (
                                                                    <p className="text-[11px] text-amber-900 mt-1">
                                                                        Alasan
                                                                        batal:{" "}
                                                                        <em>
                                                                            {
                                                                                b.alasan_pembatalan
                                                                            }
                                                                        </em>
                                                                    </p>
                                                                )}
                                                        </td>
                                                        <td className="py-3.5 pr-4">
                                                            <span
                                                                className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                                                    b.is_cod
                                                                        ? "bg-amber-100 text-amber-900"
                                                                        : b.is_midtrans
                                                                          ? "bg-primary/10 text-primary"
                                                                          : "bg-surface-container text-on-surface-container"
                                                                }`}
                                                            >
                                                                {b.is_cod
                                                                    ? "COD"
                                                                    : b.is_midtrans
                                                                      ? "Midtrans"
                                                                      : b.metode_pembayaran ||
                                                                        "Belum dipilih"}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 pr-4 text-right font-semibold text-on-surface tabular-nums">
                                                            {formatRupiah(
                                                                b.total_biaya,
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 pr-4 text-right font-semibold text-primary tabular-nums">
                                                            {formatRupiah(
                                                                b.service_fee,
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 pr-4 text-right text-on-surface-muted tabular-nums">
                                                            {formatRupiah(
                                                                b.biaya_sewa,
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 pr-4">
                                                            <span
                                                                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getBookingStatusBadge(
                                                                    b.status,
                                                                    isCodPending,
                                                                )}`}
                                                            >
                                                                {isCodPending
                                                                    ? "Menunggu COD"
                                                                    : b.status}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 text-right">
                                                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                                                {b.pembayaran
                                                                    ?.bukti_url && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setSelectedPayment(
                                                                                b.pembayaran,
                                                                            );
                                                                            setSelectedBookingCode(
                                                                                b.kode_booking,
                                                                            );
                                                                        }}
                                                                        className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-semibold cursor-pointer"
                                                                    >
                                                                        Bukti
                                                                    </button>
                                                                )}
                                                                {isPendingCancel && (
                                                                    <>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                openApproveCancelModal(
                                                                                    b,
                                                                                )
                                                                            }
                                                                            className="px-2.5 py-1.5 rounded-lg bg-status-occupied-text hover:bg-red-800 text-white font-semibold cursor-pointer"
                                                                        >
                                                                            Setujui
                                                                            Batal
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setRejectTarget(
                                                                                    b,
                                                                                );
                                                                                setRejectNote(
                                                                                    "",
                                                                                );
                                                                            }}
                                                                            className="px-2.5 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-on-surface font-semibold cursor-pointer"
                                                                        >
                                                                            Tolak
                                                                        </button>
                                                                    </>
                                                                )}
                                                                <Link
                                                                    href={`/booking/${b.id}`}
                                                                    className="px-2.5 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-on-surface font-semibold"
                                                                >
                                                                    Detail
                                                                </Link>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {/* TAB 2: Manajemen Mitra */}
                    {activeTab === "mitra" && (
                        <section className="bg-surface-card border border-outline rounded-xl p-6 space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                        Direktori Mitra Rental
                                    </h2>
                                    <p className="text-xs text-on-surface-muted mt-0.5">
                                        Kelola verifikasi mitra, lokasi garasi,
                                        jumlah armada, dan pendapatan bersih
                                        mitra.
                                    </p>
                                </div>
                                <input
                                    type="search"
                                    value={mitraSearch}
                                    onChange={(e) =>
                                        setMitraSearch(e.target.value)
                                    }
                                    placeholder="Cari nama rental, pemilik, atau lokasi..."
                                    className="w-full sm:w-72 min-h-[40px] px-3.5 py-2 rounded-lg border border-outline bg-surface text-xs text-on-surface focus:outline-none focus:border-primary"
                                />
                            </div>

                            {mitraList.length === 0 ? (
                                <p className="text-body-sm text-on-surface-muted py-10 text-center">
                                    Belum ada mitra terdaftar yang cocok dengan
                                    pencarian.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-outline text-on-surface-muted">
                                                <th className="py-3 pr-4 font-semibold">
                                                    Usaha &amp; Pemilik
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Lokasi Garasi Utama
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-center">
                                                    Armada / Selesai
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-right">
                                                    Pendapatan Bersih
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
                                            {mitraList.map((u) => (
                                                <tr key={u.id}>
                                                    <td className="py-3.5 pr-4">
                                                        <p className="font-semibold text-on-surface">
                                                            {u.nama_rental ||
                                                                u.name}
                                                        </p>
                                                        <p className="text-[11px] text-on-surface-muted">
                                                            {u.name} &bull;{" "}
                                                            {u.email}
                                                        </p>
                                                    </td>
                                                    <td className="py-3.5 pr-4 max-w-xs">
                                                        <p className="text-on-surface truncate">
                                                            {u.alamat_mitra ||
                                                                "-"}
                                                        </p>
                                                        {u.google_maps_url && (
                                                            <a
                                                                href={
                                                                    u.google_maps_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-[11px] text-primary hover:underline font-medium"
                                                            >
                                                                Lihat di Google
                                                                Maps
                                                            </a>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 pr-4 text-center tabular-nums">
                                                        <span className="font-semibold text-on-surface">
                                                            {u.active_bikes}/
                                                            {u.total_bikes}
                                                        </span>{" "}
                                                        unit &bull;{" "}
                                                        {u.completed_rentals}{" "}
                                                        selesai
                                                    </td>
                                                    <td className="py-3.5 pr-4 text-right font-semibold text-primary tabular-nums">
                                                        {formatRupiah(
                                                            u.net_earnings,
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 pr-4 space-x-1">
                                                        <span
                                                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                                                u.is_active
                                                                    ? "bg-status-available-bg text-status-available-text"
                                                                    : "bg-status-occupied-bg text-status-occupied-text"
                                                            }`}
                                                        >
                                                            {u.is_active
                                                                ? "Aktif"
                                                                : "Ditangguhkan"}
                                                        </span>
                                                        {u.is_verified_mitra && (
                                                            <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary">
                                                                Terverifikasi
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 text-right">
                                                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openVerifyMitraModal(
                                                                        u,
                                                                    )
                                                                }
                                                                className="px-2.5 py-1.5 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 font-semibold cursor-pointer"
                                                            >
                                                                {u.is_verified_mitra
                                                                    ? "Cabut Verifikasi"
                                                                    : "Verifikasi"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openToggleActiveModal(
                                                                        u,
                                                                    )
                                                                }
                                                                className="px-2.5 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-on-surface font-semibold cursor-pointer"
                                                            >
                                                                {u.is_active
                                                                    ? "Tangguhkan"
                                                                    : "Aktifkan"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openDeleteUserModal(
                                                                        u,
                                                                    )
                                                                }
                                                                className="px-2.5 py-1.5 rounded-lg border border-status-occupied-text/30 text-status-occupied-text hover:bg-status-occupied-bg font-semibold cursor-pointer"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {/* TAB 3: Manajemen Penyewa (Pelanggan) */}
                    {activeTab === "penyewa" && (
                        <section className="bg-surface-card border border-outline rounded-xl p-6 space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                        Direktori Penyewa (Pelanggan)
                                    </h2>
                                    <p className="text-xs text-on-surface-muted mt-0.5">
                                        Pantau aktivitas pemesanan pelanggan dan
                                        kelola status akun.
                                    </p>
                                </div>
                                <input
                                    type="search"
                                    value={penyewaSearch}
                                    onChange={(e) =>
                                        setPenyewaSearch(e.target.value)
                                    }
                                    placeholder="Cari nama, email, atau nomor HP..."
                                    className="w-full sm:w-72 min-h-[40px] px-3.5 py-2 rounded-lg border border-outline bg-surface text-xs text-on-surface focus:outline-none focus:border-primary"
                                />
                            </div>

                            {penyewaList.length === 0 ? (
                                <p className="text-body-sm text-on-surface-muted py-10 text-center">
                                    Belum ada pelanggan terdaftar yang cocok
                                    dengan pencarian.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-outline text-on-surface-muted">
                                                <th className="py-3 pr-4 font-semibold">
                                                    Pelanggan
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Bergabung
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-center">
                                                    Total Pesanan
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-center">
                                                    Sewa Aktif
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Status Akun
                                                </th>
                                                <th className="py-3 text-right font-semibold">
                                                    Aksi
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-outline">
                                            {penyewaList.map((u) => (
                                                <tr key={u.id}>
                                                    <td className="py-3.5 pr-4">
                                                        <p className="font-semibold text-on-surface">
                                                            {u.name}
                                                        </p>
                                                        <p className="text-[11px] text-on-surface-muted">
                                                            {u.email}
                                                            {u.no_hp
                                                                ? ` • ${u.no_hp}`
                                                                : ""}
                                                        </p>
                                                    </td>
                                                    <td className="py-3.5 pr-4 text-on-surface-muted tabular-nums">
                                                        {u.created_at_formatted}
                                                    </td>
                                                    <td className="py-3.5 pr-4 text-center font-semibold text-on-surface tabular-nums">
                                                        {u.total_bookings}
                                                    </td>
                                                    <td className="py-3.5 pr-4 text-center tabular-nums">
                                                        {u.active_bookings}
                                                    </td>
                                                    <td className="py-3.5 pr-4">
                                                        <span
                                                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                                u.is_active
                                                                    ? "bg-status-available-bg text-status-available-text"
                                                                    : "bg-status-occupied-bg text-status-occupied-text"
                                                            }`}
                                                        >
                                                            {u.is_active
                                                                ? "Aktif"
                                                                : "Ditangguhkan"}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 text-right">
                                                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openToggleActiveModal(
                                                                        u,
                                                                    )
                                                                }
                                                                className="px-2.5 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-on-surface font-semibold cursor-pointer"
                                                            >
                                                                {u.is_active
                                                                    ? "Tangguhkan"
                                                                    : "Aktifkan"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openDeleteUserModal(
                                                                        u,
                                                                    )
                                                                }
                                                                className="px-2.5 py-1.5 rounded-lg border border-status-occupied-text/30 text-status-occupied-text hover:bg-status-occupied-bg font-semibold cursor-pointer"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {/* TAB 4: Pengawasan Armada */}
                    {activeTab === "armada" && (
                        <section className="bg-surface-card border border-outline rounded-xl p-6 space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                        Pengawasan Seluruh Armada Sepeda
                                    </h2>
                                    <p className="text-xs text-on-surface-muted mt-0.5">
                                        Pantau seluruh unit milik semua Mitra
                                        beserta titik parkir dan status
                                        operasional.
                                    </p>
                                </div>
                                <input
                                    type="search"
                                    value={fleetSearch}
                                    onChange={(e) =>
                                        setFleetSearch(e.target.value)
                                    }
                                    placeholder="Cari unit, kode, mitra, atau titik parkir..."
                                    className="w-full sm:w-72 min-h-[40px] px-3.5 py-2 rounded-lg border border-outline bg-surface text-xs text-on-surface focus:outline-none focus:border-primary"
                                />
                            </div>

                            {filteredFleet.length === 0 ? (
                                <p className="text-body-sm text-on-surface-muted py-10 text-center">
                                    Belum ada unit sepeda yang cocok dengan
                                    pencarian.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead>
                                            <tr className="border-b border-outline text-on-surface-muted">
                                                <th className="py-3 pr-4 font-semibold">
                                                    Unit Sepeda
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Mitra Pemilik
                                                </th>
                                                <th className="py-3 pr-4 font-semibold">
                                                    Titik Parkir
                                                </th>
                                                <th className="py-3 pr-4 font-semibold text-right">
                                                    Tarif / Jam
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
                                            {filteredFleet.map((s) => (
                                                <tr key={s.id}>
                                                    <td className="py-3.5 pr-4">
                                                        <div className="flex items-center gap-3">
                                                            <img
                                                                src={
                                                                    s.foto_url ||
                                                                    "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=200&q=70"
                                                                }
                                                                alt={
                                                                    s.nama_sepeda
                                                                }
                                                                className="w-12 h-9 rounded-lg object-cover border border-outline bg-surface-container shrink-0"
                                                            />
                                                            <div>
                                                                <p className="font-semibold text-on-surface">
                                                                    {
                                                                        s.nama_sepeda
                                                                    }
                                                                </p>
                                                                <p className="text-[11px] text-on-surface-muted font-mono">
                                                                    {s.kode_unit}{" "}
                                                                    &bull;{" "}
                                                                    {s.jenis}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 pr-4 font-medium text-on-surface">
                                                        {s.mitra_nama}
                                                    </td>
                                                    <td className="py-3.5 pr-4">
                                                        <p className="text-on-surface">
                                                            {s.lokasi_parkir}
                                                        </p>
                                                        {s.google_maps_url && (
                                                            <a
                                                                href={
                                                                    s.google_maps_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-[11px] text-primary hover:underline font-medium"
                                                            >
                                                                Buka Google Maps
                                                            </a>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 pr-4 text-right font-semibold text-primary tabular-nums">
                                                        {formatRupiah(
                                                            s.tarif_per_jam,
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 pr-4">
                                                        <span
                                                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                                s.status ===
                                                                "tersedia"
                                                                    ? "bg-status-available-bg text-status-available-text"
                                                                    : s.status ===
                                                                        "dibooking"
                                                                      ? "bg-status-pending-bg text-status-pending-text"
                                                                      : "bg-status-occupied-bg text-status-occupied-text"
                                                            }`}
                                                        >
                                                            {s.status_label}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 text-right">
                                                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openToggleBikeStatusModal(
                                                                        s,
                                                                    )
                                                                }
                                                                className="px-2.5 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-on-surface font-semibold cursor-pointer"
                                                            >
                                                                {s.status ===
                                                                "tidak_tersedia"
                                                                    ? "Aktifkan"
                                                                    : "Tangguhkan"}
                                                            </button>
                                                            <Link
                                                                href={`/katalog/${s.id}`}
                                                                className="px-2.5 py-1.5 rounded-lg border border-primary/30 text-primary hover:bg-primary/10 font-semibold"
                                                            >
                                                                Katalog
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
                    )}
                </main>
            </div>

            {/* Modal Tolak Pembatalan oleh Admin */}
            {rejectTarget && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="admin-reject-cancel-title"
                    onClick={() => {
                        if (!processing) setRejectTarget(null);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs px-4 py-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-[#FAF8F5] border border-[#E6E1D8] rounded-2xl p-6 space-y-4 shadow-xl"
                    >
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                                Intervensi Admin
                            </p>
                            <h2
                                id="admin-reject-cancel-title"
                                className="font-display text-xl font-semibold text-on-surface mt-0.5"
                            >
                                Tolak Pengajuan Pembatalan
                            </h2>
                        </div>
                        <p className="text-xs text-on-surface-muted leading-relaxed">
                            Pesanan{" "}
                            <strong className="font-mono text-on-surface">
                                {rejectTarget.kode_booking}
                            </strong>{" "}
                            akan dikembalikan ke status aktif sebelumnya.
                        </p>
                        <form
                            onSubmit={handleRejectCancellationSubmit}
                            className="space-y-4"
                        >
                            <div>
                                <label
                                    htmlFor="admin_reject_note"
                                    className="block text-xs font-semibold text-on-surface mb-1.5"
                                >
                                    Alasan Penolakan *
                                </label>
                                <textarea
                                    id="admin_reject_note"
                                    rows={3}
                                    required
                                    value={rejectNote}
                                    onChange={(e) =>
                                        setRejectNote(e.target.value)
                                    }
                                    placeholder="Tuliskan alasan penolakan pembatalan..."
                                    className="w-full rounded-xl border border-outline bg-surface-card px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary"
                                />
                            </div>
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={processing}
                                    onClick={() => setRejectTarget(null)}
                                    className="min-h-[40px] px-4 py-2 rounded-lg border border-outline bg-surface-card text-xs font-semibold text-on-surface cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        processing ||
                                        rejectNote.trim().length < 5
                                    }
                                    className="min-h-[40px] px-4 py-2 rounded-lg bg-primary hover:bg-sage-hover disabled:opacity-50 text-on-primary text-xs font-semibold cursor-pointer"
                                >
                                    {processing
                                        ? "Menyimpan..."
                                        : "Kirim Penolakan"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
