import React, { useEffect, useRef, useState } from "react";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import AppNavbar from "../../Components/AppNavbar";
import ProofLightboxModal from "../../Components/ProofLightboxModal";
import ConfirmModal from "../../Components/ConfirmModal";
import LocationPickerMap from "../../Components/Maps/LocationPickerMap";

const formatRupiah = (amount) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(amount || 0));

const EMPTY_BIKE_FORM = {
    kode_unit: "",
    nama_sepeda: "",
    jenis: "City Bike",
    merk: "",
    frame: "",
    transmisi: "",
    ukuran_ban: "",
    rem: "",
    kapasitas_baterai: "",
    kelengkapan: "",
    deskripsi: "",
    tarif_per_jam: 15000,
    min_durasi_jam: 1,
    max_durasi_jam: 24,
    lokasi_rental: "",
    lokasi_parkir: "",
    alamat_lengkap: "",
    latitude: "",
    longitude: "",
    status: "tersedia",
    gambar: null,
};

export default function MitraDashboard({
    stats = {
        total_unit: 0,
        tersedia: 0,
        dibooking: 0,
        maintenance: 0,
        menunggu_verifikasi: 0,
        menunggu_batal: 0,
        pendapatan_bersih: 0,
    },
    sepedas = [],
    incomingBookings = [],
    jenisOptions = [
        "City Bike",
        "Mountain Bike (MTB)",
        "Road Bike",
        "Sepeda Listrik",
        "Sepeda Lipat",
    ],
}) {
    const { auth, flash } = usePage().props;
    const [activeTab, setActiveTab] = useState("armada");
    const [modalOpen, setModalOpen] = useState(false);
    const [editingBike, setEditingBike] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [lightboxPayment, setLightboxPayment] = useState(null);
    const [lightboxCode, setLightboxCode] = useState("");
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectNote, setRejectNote] = useState("");
    const [respondingCancel, setRespondingCancel] = useState(false);
    const [deleteBikeTarget, setDeleteBikeTarget] = useState(null);
    const [approveCancelTarget, setApproveCancelTarget] = useState(null);
    const [completeBookingTarget, setCompleteBookingTarget] = useState(null);
    const [confirmCodTarget, setConfirmCodTarget] = useState(null);
    const [confirmProcessing, setConfirmProcessing] = useState(false);
    const fileRef = useRef(null);

    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm({
            ...EMPTY_BIKE_FORM,
            lokasi_rental: auth?.user?.alamat_lokasi || "",
        });

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const openCreateModal = () => {
        setEditingBike(null);
        clearErrors();
        setData({
            ...EMPTY_BIKE_FORM,
            lokasi_rental: auth?.user?.alamat_lokasi || "",
            lokasi_parkir: auth?.user?.alamat_lokasi || "",
            alamat_lengkap:
                auth?.user?.alamat_mitra || auth?.user?.alamat_lokasi || "",
            latitude: auth?.user?.latitude ?? "",
            longitude: auth?.user?.longitude ?? "",
        });
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
        }
        if (fileRef.current) fileRef.current.value = "";
        setModalOpen(true);
    };

    const openEditModal = (bike) => {
        setEditingBike(bike);
        clearErrors();
        const detail = bike.spesifikasi_detail || {};
        setData({
            kode_unit: bike.kode_unit || "",
            nama_sepeda: bike.nama_sepeda || "",
            jenis: bike.jenis || "City Bike",
            merk: bike.merk || "",
            frame: detail.frame || "",
            transmisi: detail.transmisi || "",
            ukuran_ban: detail.ukuran_ban || "",
            rem: detail.rem || "",
            kapasitas_baterai: detail.kapasitas_baterai || "",
            kelengkapan: detail.kelengkapan || "",
            deskripsi: bike.deskripsi || "",
            tarif_per_jam: bike.tarif_per_jam || 15000,
            min_durasi_jam: bike.min_durasi_jam || 1,
            max_durasi_jam: bike.max_durasi_jam || 24,
            lokasi_rental: bike.lokasi_rental || "",
            lokasi_parkir: bike.lokasi_parkir || bike.lokasi_rental || "",
            alamat_lengkap:
                bike.alamat_lengkap || auth?.user?.alamat_mitra || "",
            latitude: bike.latitude ?? auth?.user?.latitude ?? "",
            longitude: bike.longitude ?? auth?.user?.longitude ?? "",
            status:
                bike.status === "tidak_tersedia"
                    ? "tidak_tersedia"
                    : "tersedia",
            gambar: null,
        });
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
        }
        if (fileRef.current) fileRef.current.value = "";
        setModalOpen(true);
    };

    const handleImageChange = (e) => {
        const file = e.target.files?.[0] || null;
        setData("gambar", file);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(file ? URL.createObjectURL(file) : null);
    };

    const handleBikeSubmit = (e) => {
        e.preventDefault();
        const targetUrl = editingBike
            ? `/mitra/sepeda/${editingBike.id}`
            : "/mitra/sepeda";

        post(targetUrl, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                reset();
            },
        });
    };

    const handleDeleteBike = (bike) => {
        setDeleteBikeTarget(bike);
    };

    const confirmDeleteBike = () => {
        if (!deleteBikeTarget) return;
        setConfirmProcessing(true);
        router.delete(`/mitra/sepeda/${deleteBikeTarget.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeleteBikeTarget(null),
            onFinish: () => setConfirmProcessing(false),
        });
    };

    const handleCompleteBooking = (booking) => {
        setCompleteBookingTarget(booking);
    };

    const confirmCompleteBooking = () => {
        if (!completeBookingTarget) return;
        setConfirmProcessing(true);
        router.post(
            `/booking/${completeBookingTarget.id}/complete`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => setCompleteBookingTarget(null),
                onFinish: () => setConfirmProcessing(false),
            },
        );
    };

    const confirmCodPayment = () => {
        if (!confirmCodTarget) return;
        setConfirmProcessing(true);
        router.post(
            `/booking/${confirmCodTarget.id}/cod/confirm`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => setConfirmCodTarget(null),
                onFinish: () => setConfirmProcessing(false),
            },
        );
    };

    const handleApproveCancellation = (booking) => {
        setApproveCancelTarget(booking);
    };

    const confirmApproveCancellation = () => {
        if (!approveCancelTarget) return;
        setConfirmProcessing(true);
        setRespondingCancel(true);
        router.post(
            `/booking/${approveCancelTarget.id}/cancel/respond`,
            { action: "approve" },
            {
                preserveScroll: true,
                onSuccess: () => setApproveCancelTarget(null),
                onFinish: () => {
                    setConfirmProcessing(false);
                    setRespondingCancel(false);
                },
            },
        );
    };

    const handleRejectCancellationSubmit = (e) => {
        e.preventDefault();
        if (!rejectTarget || rejectNote.trim().length < 5) return;
        setRespondingCancel(true);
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
                onFinish: () => setRespondingCancel(false),
            },
        );
    };

    return (
        <>
            <Head title="Dashboard Mitra Rental | O'BIKE" />

            <ProofLightboxModal
                open={Boolean(lightboxPayment)}
                onClose={() => setLightboxPayment(null)}
                payment={lightboxPayment}
                bookingCode={lightboxCode}
                canVerify
            />

            <ConfirmModal
                open={Boolean(deleteBikeTarget)}
                onClose={() => setDeleteBikeTarget(null)}
                onConfirm={confirmDeleteBike}
                processing={confirmProcessing}
                variant="danger"
                icon="delete"
                eyebrow="Hapus Unit Armada"
                title="Hapus Unit Sepeda Ini?"
                confirmLabel="Ya, Hapus Unit"
                description={
                    deleteBikeTarget && (
                        <span>
                            Anda akan menghapus unit{" "}
                            <strong className="text-on-surface">
                                {deleteBikeTarget.nama_sepeda}
                            </strong>{" "}
                            (
                            <strong className="font-mono text-on-surface">
                                {deleteBikeTarget.kode_unit}
                            </strong>
                            ) dari daftar armada Anda. Tindakan ini tidak dapat
                            dibatalkan.
                        </span>
                    )
                }
            />

            <ConfirmModal
                open={Boolean(approveCancelTarget)}
                onClose={() => setApproveCancelTarget(null)}
                onConfirm={confirmApproveCancellation}
                processing={confirmProcessing}
                variant="danger"
                icon="cancel"
                eyebrow="Persetujuan Pembatalan & Refund"
                title="Setujui Pembatalan Pesanan?"
                confirmLabel="Ya, Setujui Pembatalan & Refund"
                description={
                    approveCancelTarget && (
                        <span>
                            Anda akan menyetujui pembatalan dan pencatatan
                            refund untuk pesanan{" "}
                            <strong className="font-mono text-on-surface">
                                {approveCancelTarget.kode_booking}
                            </strong>{" "}
                            (
                            <strong className="text-on-surface">
                                {approveCancelTarget.sepeda?.nama_sepeda}
                            </strong>
                            ). Status unit sepeda akan otomatis kembali{" "}
                            <strong className="text-primary">Tersedia</strong>{" "}
                            dan nominal sewa akan dikeluarkan dari pendapatan
                            bersih Anda.
                        </span>
                    )
                }
            />

            <ConfirmModal
                open={Boolean(completeBookingTarget)}
                onClose={() => setCompleteBookingTarget(null)}
                onConfirm={confirmCompleteBooking}
                processing={confirmProcessing}
                variant="warning"
                icon="task_alt"
                eyebrow="Penyelesaian Sewa"
                title="Konfirmasi Penyelesaian Sewa?"
                confirmLabel="Ya, Sepeda Sudah Kembali & Selesai"
                description={
                    completeBookingTarget && (
                        <span>
                            Pastikan penyewa (
                            <strong className="text-on-surface">
                                {completeBookingTarget.penyewa?.name ||
                                    "Penyewa"}
                            </strong>
                            ) telah selesai menggunakan dan mengembalikan unit{" "}
                            <strong className="text-on-surface">
                                {completeBookingTarget.sepeda?.nama_sepeda}
                            </strong>{" "}
                            (
                            <strong className="font-mono text-on-surface">
                                {completeBookingTarget.kode_booking}
                            </strong>
                            ) dalam kondisi baik. Setelah ditandai selesai,
                            status sepeda akan otomatis kembali menjadi{" "}
                            <strong className="text-primary">Tersedia</strong>{" "}
                            untuk disewa pelanggan lain.
                        </span>
                    )
                }
            />

            <ConfirmModal
                open={Boolean(confirmCodTarget)}
                onClose={() => setConfirmCodTarget(null)}
                onConfirm={confirmCodPayment}
                processing={confirmProcessing}
                variant="primary"
                icon="payments"
                eyebrow="Verifikasi Pembayaran Tunai (COD)"
                title="Konfirmasi Terima Tunai (COD)?"
                confirmLabel="Ya, Uang Tunai Sudah Diterima"
                description={
                    confirmCodTarget && (
                        <span>
                            Pastikan Anda telah memeriksa Nomor Pesanan{" "}
                            <strong className="font-mono text-on-surface">
                                {confirmCodTarget.kode_booking}
                            </strong>{" "}
                            dan menerima pembayaran tunai sebesar{" "}
                            <strong className="text-primary tabular-nums">
                                {formatRupiah(confirmCodTarget.total_biaya)}
                            </strong>{" "}
                            dari{" "}
                            <strong className="text-on-surface">
                                {confirmCodTarget.penyewa?.name || "Penyewa"}
                            </strong>
                            . Pesanan akan diubah menjadi{" "}
                            <strong className="text-on-surface">
                                Dikonfirmasi / Lunas
                            </strong>{" "}
                            dan hak mitra sebesar{" "}
                            <strong className="text-primary tabular-nums">
                                {formatRupiah(confirmCodTarget.biaya_sewa)}
                            </strong>{" "}
                            otomatis masuk ke pendapatan bersih Anda.
                        </span>
                    )
                }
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

                    <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="space-y-1">
                            <p className="text-label-md font-semibold text-primary">
                                Mitra Pemilik Armada
                            </p>
                            <h1 className="font-display text-display-lg-mobile md:text-headline-lg font-semibold tracking-tight text-on-surface">
                                {auth?.user?.nama_rental || auth?.user?.name}
                            </h1>
                            <p className="text-body-md text-on-surface-muted">
                                Kelola spesifikasi unit sepeda, verifikasi
                                pesanan masuk, dan pantau pendapatan bersih sewa
                                Anda.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-headline text-label-lg cursor-pointer self-start sm:self-auto"
                        >
                            <span
                                className="material-symbols-outlined text-[20px]"
                                aria-hidden="true"
                            >
                                add
                            </span>
                            Tambah Unit Sepeda
                        </button>
                    </section>

                    {/* Fleet & Revenue Analytics */}
                    <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs text-on-surface-muted">
                                Total Armada
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-on-surface mt-1 tabular-nums">
                                {stats.total_unit}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs text-on-surface-muted">
                                Tersedia
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-status-available-text mt-1 tabular-nums">
                                {stats.tersedia}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs text-on-surface-muted">
                                Sedang Dibooking
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-status-pending-text mt-1 tabular-nums">
                                {stats.dibooking}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5">
                            <p className="text-xs text-on-surface-muted">
                                Perlu Verifikasi
                            </p>
                            <p className="font-display text-headline-lg font-semibold text-primary mt-1 tabular-nums">
                                {stats.menunggu_verifikasi}
                            </p>
                        </div>
                        <div className="bg-surface-card border border-outline rounded-xl p-5 col-span-2 lg:col-span-1">
                            <p className="text-xs text-on-surface-muted">
                                Pendapatan Bersih
                            </p>
                            <p className="font-price text-headline-md font-bold text-primary mt-1 tabular-nums">
                                {formatRupiah(stats.pendapatan_bersih)}
                            </p>
                            <p className="text-[11px] text-on-surface-muted mt-0.5">
                                Di luar biaya layanan 15%
                            </p>
                        </div>
                    </section>

                    {/* Workspace Tabs */}
                    <div className="flex items-center gap-2 border-b border-outline pb-3">
                        <button
                            type="button"
                            onClick={() => setActiveTab("armada")}
                            className={`min-h-[42px] px-4 py-2 rounded-lg font-headline text-label-md cursor-pointer ${
                                activeTab === "armada"
                                    ? "bg-primary text-on-primary"
                                    : "bg-surface-card border border-outline text-on-surface-muted hover:text-on-surface"
                            }`}
                        >
                            Manajemen Armada ({sepedas.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab("pesanan")}
                            className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg font-headline text-label-md cursor-pointer ${
                                activeTab === "pesanan"
                                    ? "bg-primary text-on-primary"
                                    : "bg-surface-card border border-outline text-on-surface-muted hover:text-on-surface"
                            }`}
                        >
                            <span>
                                Pesanan Masuk &amp; Verifikasi (
                                {incomingBookings.length})
                            </span>
                            {Number(stats.menunggu_batal || 0) > 0 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                    {stats.menunggu_batal} Batal
                                </span>
                            )}
                        </button>
                    </div>

                    {activeTab === "armada" && (
                        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {sepedas.length === 0 ? (
                                <div className="md:col-span-2 lg:col-span-3 bg-surface-card border border-outline rounded-xl p-12 text-center space-y-3">
                                    <p className="font-display text-headline-md font-semibold text-on-surface">
                                        Belum ada unit sepeda terdaftar
                                    </p>
                                    <p className="text-body-sm text-on-surface-muted">
                                        Tambahkan unit sepeda pertama Anda
                                        lengkap dengan spesifikasi dan tarif per
                                        jam.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={openCreateModal}
                                        className="min-h-[44px] px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover font-headline text-label-md cursor-pointer"
                                    >
                                        Tambah Unit Pertama
                                    </button>
                                </div>
                            ) : (
                                sepedas.map((bike) => (
                                    <article
                                        key={bike.id}
                                        className="bg-surface-card border border-outline rounded-xl overflow-hidden flex flex-col justify-between"
                                    >
                                        <div>
                                            <div className="relative aspect-[4/3] bg-surface-container">
                                                <img
                                                    src={
                                                        bike.foto_url ||
                                                        "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=800&q=80"
                                                    }
                                                    alt={bike.nama_sepeda}
                                                    width="800"
                                                    height="600"
                                                    className="w-full h-full object-cover"
                                                />
                                                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface-card/95 border border-outline text-xs font-semibold">
                                                    {bike.jenis}
                                                </span>
                                                <span
                                                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                        bike.status ===
                                                        "tersedia"
                                                            ? "bg-status-available-bg text-status-available-text"
                                                            : bike.status ===
                                                                "dibooking"
                                                              ? "bg-status-pending-bg text-status-pending-text"
                                                              : "bg-status-occupied-bg text-status-occupied-text"
                                                    }`}
                                                >
                                                    {bike.status_label}
                                                </span>
                                            </div>
                                            <div className="p-5 space-y-2">
                                                <div className="flex items-start justify-between gap-2">
                                                    <h3 className="font-title text-title-md text-on-surface">
                                                        {bike.nama_sepeda}
                                                    </h3>
                                                    <span className="font-mono text-xs text-on-surface-muted">
                                                        #{bike.kode_unit}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-on-surface-muted">
                                                    {bike.merk || "Umum"}{" "}
                                                    &middot;{" "}
                                                    {bike.lokasi_rental}
                                                </p>
                                                {bike.spesifikasi && (
                                                    <p className="text-xs text-on-surface-muted line-clamp-2">
                                                        {bike.spesifikasi}
                                                    </p>
                                                )}
                                                <p className="font-price text-title-md font-bold text-primary pt-1 tabular-nums">
                                                    {formatRupiah(
                                                        bike.tarif_per_jam,
                                                    )}{" "}
                                                    <span className="text-xs font-normal text-on-surface-muted">
                                                        / jam (Min{" "}
                                                        {bike.min_durasi_jam}j -
                                                        Maks{" "}
                                                        {bike.max_durasi_jam}j)
                                                    </span>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="px-5 pb-5 pt-3 border-t border-outline flex items-center justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openEditModal(bike)
                                                }
                                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-outline bg-surface hover:bg-surface-container text-xs font-semibold text-on-surface cursor-pointer"
                                            >
                                                Edit Unit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleDeleteBike(bike)
                                                }
                                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-status-occupied-text/25 text-status-occupied-text hover:bg-status-occupied-bg/50 text-xs font-semibold cursor-pointer"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                    </article>
                                ))
                            )}
                        </section>
                    )}

                    {activeTab === "pesanan" && (
                        <section className="bg-surface-card border border-outline rounded-xl p-6 space-y-4">
                            <h2 className="font-display text-headline-md font-semibold text-on-surface">
                                Pesanan Masuk untuk Armada Anda
                            </h2>
                            {incomingBookings.length === 0 ? (
                                <p className="text-body-sm text-on-surface-muted py-6 text-center">
                                    Belum ada pesanan masuk pada armada Anda.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {incomingBookings.map((b) => {
                                        const isPendingCancel =
                                            b.status ===
                                            "Menunggu Konfirmasi Pembatalan";
                                        const isCodPayment =
                                            b.pembayaran?.payment_type ===
                                                "cod" ||
                                            String(
                                                b.pembayaran
                                                    ?.metode_pembayaran || "",
                                            ).toLowerCase() === "cod";
                                        const isCodPending =
                                            isCodPayment &&
                                            b.pembayaran?.status_verifikasi ===
                                                "Pending" &&
                                            b.status !== "Dibatalkan" &&
                                            b.status !== "Selesai";
                                        const isMidtransAutoVerified =
                                            b.pembayaran?.status_verifikasi ===
                                                "Valid" &&
                                            !isCodPayment &&
                                            !b.pembayaran?.bukti_url;

                                        return (
                                            <article
                                                key={b.id}
                                                className={`rounded-xl border p-4 space-y-3 ${
                                                    isPendingCancel
                                                        ? "border-amber-300 bg-amber-50/70"
                                                        : isCodPending
                                                          ? "border-amber-200 bg-amber-50/35"
                                                          : "border-outline bg-surface"
                                                }`}
                                            >
                                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                                    <div className="space-y-1">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="font-mono text-xs font-semibold bg-surface-card px-2 py-0.5 rounded border border-outline">
                                                                {b.kode_booking}
                                                            </span>
                                                            <span
                                                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                                    isPendingCancel
                                                                        ? "bg-amber-200 text-amber-950"
                                                                        : b.status ===
                                                                            "Dibatalkan"
                                                                          ? "bg-status-occupied-bg text-status-occupied-text"
                                                                          : "bg-surface-container text-on-surface-container"
                                                                }`}
                                                            >
                                                                {b.status}
                                                            </span>
                                                            {isCodPending && (
                                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                                                                    COD &bull;
                                                                    Belum
                                                                    Dibayar
                                                                </span>
                                                            )}
                                                            {isMidtransAutoVerified && (
                                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-available-bg text-status-available-text">
                                                                    Terverifikasi
                                                                    Otomatis
                                                                    (Midtrans)
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="font-title text-body-md font-semibold text-on-surface">
                                                            {
                                                                b.sepeda
                                                                    ?.nama_sepeda
                                                            }{" "}
                                                            &middot; Penyewa:{" "}
                                                            {b.penyewa?.name}
                                                        </p>
                                                        <p className="text-xs text-on-surface-muted tabular-nums">
                                                            {
                                                                b.waktu_mulai_formatted
                                                            }{" "}
                                                            &ndash;{" "}
                                                            {
                                                                b.waktu_selesai_formatted
                                                            }{" "}
                                                            ({b.durasi_jam} jam)
                                                            &middot; Hak Mitra:{" "}
                                                            <strong className="text-primary">
                                                                {formatRupiah(
                                                                    b.biaya_sewa,
                                                                )}
                                                            </strong>
                                                        </p>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2">
                                                        {isCodPending && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setConfirmCodTarget(
                                                                        b,
                                                                    )
                                                                }
                                                                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover text-xs font-semibold cursor-pointer"
                                                            >
                                                                <span className="material-symbols-outlined text-[16px]">
                                                                    payments
                                                                </span>
                                                                <span>
                                                                    Konfirmasi
                                                                    Terima Tunai
                                                                    (COD)
                                                                </span>
                                                            </button>
                                                        )}
                                                        {b.pembayaran
                                                            ?.bukti_url && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setLightboxPayment(
                                                                        b.pembayaran,
                                                                    );
                                                                    setLightboxCode(
                                                                        b.kode_booking,
                                                                    );
                                                                }}
                                                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover text-xs font-semibold cursor-pointer"
                                                            >
                                                                {b.pembayaran
                                                                    .status_verifikasi ===
                                                                "Pending"
                                                                    ? "Periksa & Verifikasi Bukti"
                                                                    : "Lihat Bukti Bayar"}
                                                            </button>
                                                        )}
                                                        {b.status ===
                                                            "Dikonfirmasi" && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleCompleteBooking(
                                                                        b,
                                                                    )
                                                                }
                                                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-primary text-primary hover:bg-surface-container text-xs font-semibold cursor-pointer"
                                                            >
                                                                Tandai Selesai
                                                            </button>
                                                        )}
                                                        <Link
                                                            href={`/booking/${b.id}`}
                                                            className="min-h-[38px] inline-flex items-center px-3.5 py-1.5 rounded-lg border border-outline bg-surface-card text-xs font-semibold text-on-surface"
                                                        >
                                                            Detail
                                                        </Link>
                                                    </div>
                                                </div>

                                                {isPendingCancel && (
                                                    <div className="rounded-lg border border-amber-300 bg-white/80 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                                                        <div className="space-y-1 text-xs">
                                                            <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                                                                <span className="material-symbols-outlined text-[16px] text-amber-700">
                                                                    notification_important
                                                                </span>
                                                                Pengajuan Pembatalan dari Penyewa
                                                            </p>
                                                            <p className="text-on-surface">
                                                                Alasan:{" "}
                                                                <strong>
                                                                    {b.alasan_pembatalan ||
                                                                        "-"}
                                                                </strong>
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    respondingCancel
                                                                }
                                                                onClick={() =>
                                                                    handleApproveCancellation(
                                                                        b,
                                                                    )
                                                                }
                                                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-status-occupied-text hover:bg-red-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                                                            >
                                                                Setujui Pembatalan &amp; Refund
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    respondingCancel
                                                                }
                                                                onClick={() => {
                                                                    setRejectTarget(
                                                                        b,
                                                                    );
                                                                    setRejectNote(
                                                                        "",
                                                                    );
                                                                }}
                                                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-outline bg-surface-card hover:bg-surface-container text-xs font-semibold text-on-surface cursor-pointer"
                                                            >
                                                                Tolak Pembatalan
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    )}
                </main>
            </div>

            {/* Modal Tolak Pembatalan */}
            {rejectTarget && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="reject-cancel-modal-title"
                    onClick={() => {
                        if (!respondingCancel) setRejectTarget(null);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-surface-card border border-outline rounded-2xl p-6 space-y-4 shadow-xl"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                                    Respon Pembatalan
                                </p>
                                <h2
                                    id="reject-cancel-modal-title"
                                    className="font-display text-xl text-on-surface mt-0.5"
                                >
                                    Tolak Pengajuan Pembatalan
                                </h2>
                            </div>
                            <button
                                type="button"
                                disabled={respondingCancel}
                                onClick={() => setRejectTarget(null)}
                                aria-label="Tutup dialog"
                                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-on-surface-muted hover:bg-surface-container"
                            >
                                <span className="material-symbols-outlined text-[18px]">
                                    close
                                </span>
                            </button>
                        </div>

                        <p className="text-xs text-on-surface-muted leading-relaxed">
                            Pesanan{" "}
                            <strong className="text-on-surface">
                                {rejectTarget.kode_booking}
                            </strong>{" "}
                            akan dikembalikan ke status aktif sebelumnya. Berikan
                            alasan penolakan yang jelas untuk penyewa.
                        </p>

                        <form
                            onSubmit={handleRejectCancellationSubmit}
                            className="space-y-4"
                        >
                            <div>
                                <label
                                    htmlFor="catatan_respon_batal"
                                    className="block text-xs font-semibold text-on-surface mb-1.5"
                                >
                                    Alasan Penolakan Pembatalan *
                                </label>
                                <textarea
                                    id="catatan_respon_batal"
                                    rows={3}
                                    required
                                    value={rejectNote}
                                    onChange={(e) =>
                                        setRejectNote(e.target.value)
                                    }
                                    placeholder="Contoh: Unit sudah disiapkan dan kurang dari 1 jam sebelum jadwal pengambilan."
                                    className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                                />
                            </div>

                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={respondingCancel}
                                    onClick={() => setRejectTarget(null)}
                                    className="min-h-[40px] px-4 py-2 rounded-lg border border-outline bg-surface text-xs font-semibold text-on-surface"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        respondingCancel ||
                                        rejectNote.trim().length < 5
                                    }
                                    className="min-h-[40px] px-4 py-2 rounded-lg bg-primary hover:bg-sage-hover disabled:opacity-50 text-on-primary text-xs font-semibold cursor-pointer"
                                >
                                    {respondingCancel
                                        ? "Menyimpan..."
                                        : "Kirim Penolakan"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Tambah / Edit Unit Sepeda Lengkap */}
            {modalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="mitra-bike-modal-title"
                    onClick={() => setModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-6 overflow-y-auto"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-2xl bg-surface-card border border-outline rounded-xl p-6 space-y-5 shadow-xl my-auto max-h-[90vh] overflow-y-auto"
                    >
                        <div className="flex items-center justify-between gap-3 border-b border-outline pb-3">
                            <h2
                                id="mitra-bike-modal-title"
                                className="font-display text-headline-md font-semibold text-on-surface"
                            >
                                {editingBike
                                    ? `Edit Unit ${editingBike.nama_sepeda}`
                                    : "Tambah Unit Sepeda Baru"}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                aria-label="Tutup form"
                                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-on-surface-muted hover:bg-surface-container cursor-pointer"
                            >
                                <span
                                    className="material-symbols-outlined text-[20px]"
                                    aria-hidden="true"
                                >
                                    close
                                </span>
                            </button>
                        </div>

                        <form onSubmit={handleBikeSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Nama Sepeda *
                                    </span>
                                    <input
                                        type="text"
                                        value={data.nama_sepeda}
                                        onChange={(e) =>
                                            setData(
                                                "nama_sepeda",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Polygon Premier 5"
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    />
                                    {errors.nama_sepeda && (
                                        <span className="text-xs text-status-occupied-text">
                                            {errors.nama_sepeda}
                                        </span>
                                    )}
                                </label>
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Merek *
                                    </span>
                                    <input
                                        type="text"
                                        value={data.merk}
                                        onChange={(e) =>
                                            setData("merk", e.target.value)
                                        }
                                        placeholder="Polygon / United / Element"
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    />
                                    {errors.merk && (
                                        <span className="text-xs text-status-occupied-text">
                                            {errors.merk}
                                        </span>
                                    )}
                                </label>
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Kategori / Jenis *
                                    </span>
                                    <select
                                        value={data.jenis}
                                        onChange={(e) =>
                                            setData("jenis", e.target.value)
                                        }
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    >
                                        {jenisOptions.map((j) => (
                                            <option key={j} value={j}>
                                                {j}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Kode Unit (Opsional, otomatis jika kosong)
                                    </span>
                                    <input
                                        type="text"
                                        value={data.kode_unit}
                                        onChange={(e) =>
                                            setData("kode_unit", e.target.value)
                                        }
                                        placeholder="OBK-105"
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    />
                                    {errors.kode_unit && (
                                        <span className="text-xs text-status-occupied-text">
                                            {errors.kode_unit}
                                        </span>
                                    )}
                                </label>
                            </div>

                            {/* Spesifikasi Lengkap */}
                            <div className="rounded-xl bg-surface-container/50 border border-outline p-4 space-y-3">
                                <p className="text-xs font-semibold text-on-surface uppercase">
                                    Spesifikasi Detail Unit
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <input
                                        type="text"
                                        value={data.frame}
                                        onChange={(e) =>
                                            setData("frame", e.target.value)
                                        }
                                        placeholder="Material Rangka (mis. Alloy 6061)"
                                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                    <input
                                        type="text"
                                        value={data.transmisi}
                                        onChange={(e) =>
                                            setData("transmisi", e.target.value)
                                        }
                                        placeholder="Gear / Transmisi (mis. Shimano 21-Speed)"
                                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                    <input
                                        type="text"
                                        value={data.ukuran_ban}
                                        onChange={(e) =>
                                            setData(
                                                "ukuran_ban",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Ukuran Ban (mis. 27.5 inci)"
                                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                    <input
                                        type="text"
                                        value={data.rem}
                                        onChange={(e) =>
                                            setData("rem", e.target.value)
                                        }
                                        placeholder="Sistem Rem (mis. Cakram Hidrolik)"
                                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                    <input
                                        type="text"
                                        value={data.kapasitas_baterai}
                                        onChange={(e) =>
                                            setData(
                                                "kapasitas_baterai",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Baterai / Jarak Tempuh (Sepeda Listrik)"
                                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                    <input
                                        type="text"
                                        value={data.kelengkapan}
                                        onChange={(e) =>
                                            setData(
                                                "kelengkapan",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Kelengkapan (Helm, Kunci Gembok, Lampu)"
                                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                </div>
                            </div>

                            {/* Tarif & Aturan Sewa */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Tarif / Jam (Rp) *
                                    </span>
                                    <input
                                        type="number"
                                        min="1000"
                                        value={data.tarif_per_jam}
                                        onChange={(e) =>
                                            setData(
                                                "tarif_per_jam",
                                                e.target.value,
                                            )
                                        }
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    />
                                </label>
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Min Durasi (Jam) *
                                    </span>
                                    <input
                                        type="number"
                                        min="1"
                                        value={data.min_durasi_jam}
                                        onChange={(e) =>
                                            setData(
                                                "min_durasi_jam",
                                                e.target.value,
                                            )
                                        }
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    />
                                </label>
                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Maks Durasi (Jam) *
                                    </span>
                                    <input
                                        type="number"
                                        min="1"
                                        value={data.max_durasi_jam}
                                        onChange={(e) =>
                                            setData(
                                                "max_durasi_jam",
                                                e.target.value,
                                            )
                                        }
                                        className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                    />
                                </label>
                            </div>

                            <div className="rounded-xl bg-surface-container/50 border border-outline p-4 space-y-4">
                                <p className="text-xs font-semibold text-on-surface uppercase">
                                    Titik Parkir &amp; Lokasi Pengambilan Unit
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <label className="flex flex-col gap-1">
                                        <span className="text-xs font-medium text-on-surface">
                                            Nama Titik Parkir *
                                        </span>
                                        <input
                                            type="text"
                                            value={data.lokasi_parkir}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setData((prev) => ({
                                                    ...prev,
                                                    lokasi_parkir: val,
                                                    lokasi_rental: val,
                                                }));
                                            }}
                                            placeholder="Cth: Parkiran Utama Kampus / Gerbang Utara"
                                            className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface-card text-body-sm"
                                        />
                                        {(errors.lokasi_parkir ||
                                            errors.lokasi_rental) && (
                                            <span className="text-xs text-status-occupied-text">
                                                {errors.lokasi_parkir ||
                                                    errors.lokasi_rental}
                                            </span>
                                        )}
                                    </label>
                                    <label className="flex flex-col gap-1">
                                        <span className="text-xs font-medium text-on-surface">
                                            Status Operasional
                                        </span>
                                        <select
                                            value={data.status}
                                            onChange={(e) =>
                                                setData(
                                                    "status",
                                                    e.target.value,
                                                )
                                            }
                                            className="min-h-[42px] px-3 py-2 rounded-lg border border-outline bg-surface-card text-body-sm"
                                        >
                                            <option value="tersedia">
                                                Tersedia
                                            </option>
                                            <option value="tidak_tersedia">
                                                Maintenance / Tidak Tersedia
                                            </option>
                                        </select>
                                    </label>
                                </div>

                                <label className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-on-surface">
                                        Alamat Lengkap Penjemputan
                                    </span>
                                    <textarea
                                        rows={2}
                                        value={data.alamat_lengkap}
                                        onChange={(e) =>
                                            setData(
                                                "alamat_lengkap",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Detail jalan, patokan gedung, atau instruksi pengambilan sepeda..."
                                        className="px-3 py-2 rounded-lg border border-outline bg-surface-card text-body-sm"
                                    />
                                </label>

                                <LocationPickerMap
                                    latitude={data.latitude}
                                    longitude={data.longitude}
                                    heightClass="h-56"
                                    label="Pin Koordinat Pengambilan Unit"
                                    onChange={({
                                        latitude,
                                        longitude,
                                        alamat,
                                    }) => {
                                        setData((prev) => ({
                                            ...prev,
                                            latitude,
                                            longitude,
                                            alamat_lengkap:
                                                alamat || prev.alamat_lengkap,
                                        }));
                                    }}
                                />
                                {(errors.latitude || errors.longitude) && (
                                    <p className="text-xs text-status-occupied-text">
                                        {errors.latitude || errors.longitude}
                                    </p>
                                )}
                            </div>

                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-medium text-on-surface">
                                    Deskripsi Tambahan
                                </span>
                                <textarea
                                    rows={2}
                                    value={data.deskripsi}
                                    onChange={(e) =>
                                        setData("deskripsi", e.target.value)
                                    }
                                    placeholder="Kondisi unit, cocok untuk rute apa, dll."
                                    className="px-3 py-2 rounded-lg border border-outline bg-surface text-body-sm"
                                />
                            </label>

                            <label className="flex flex-col gap-1">
                                <span className="text-xs font-medium text-on-surface">
                                    Foto Sepeda (JPG / PNG, Maks 2 MB)
                                </span>
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                                    onChange={handleImageChange}
                                    className="block w-full text-xs text-on-surface-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-outline file:bg-surface-container cursor-pointer"
                                />
                                {errors.gambar && (
                                    <span className="text-xs text-status-occupied-text">
                                        {errors.gambar}
                                    </span>
                                )}
                                {(previewUrl || editingBike?.foto_url) && (
                                    <img
                                        src={
                                            previewUrl || editingBike?.foto_url
                                        }
                                        alt="Pratinjau foto sepeda"
                                        className="mt-2 h-32 w-44 object-cover rounded-lg border border-outline"
                                    />
                                )}
                            </label>

                            <div className="flex justify-end gap-2 pt-2 border-t border-outline">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="min-h-[42px] px-4 py-2 rounded-lg border border-outline bg-surface text-label-md cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="min-h-[42px] px-6 py-2 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 font-headline text-label-md cursor-pointer"
                                >
                                    {processing
                                        ? "Menyimpan..."
                                        : editingBike
                                          ? "Simpan Perubahan"
                                          : "Tambahkan Unit"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
