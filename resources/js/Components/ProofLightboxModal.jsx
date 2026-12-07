import React, { useEffect, useState } from "react";
import { router } from "@inertiajs/react";

const formatRupiah = (amount) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(amount || 0));

export default function ProofLightboxModal({
    open,
    onClose,
    payment,
    bookingCode,
    canVerify = false,
}) {
    const [showRejectBox, setShowRejectBox] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [rejectError, setRejectError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) {
            setShowRejectBox(false);
            setRejectReason("");
            setRejectError("");
            setSubmitting(false);
            return undefined;
        }

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [open, onClose]);

    if (!open || !payment) {
        return null;
    }

    const handleApprove = () => {
        setSubmitting(true);
        router.post(
            `/pembayaran/${payment.id}/verify`,
            { action: "approve" },
            {
                preserveScroll: true,
                onFinish: () => setSubmitting(false),
                onSuccess: () => onClose(),
            },
        );
    };

    const handleRejectSubmit = (e) => {
        e.preventDefault();
        if (!rejectReason.trim()) {
            setRejectError("Alasan penolakan wajib diisi.");
            return;
        }

        setRejectError("");
        setSubmitting(true);
        router.post(
            `/pembayaran/${payment.id}/verify`,
            {
                action: "reject",
                alasan_penolakan: rejectReason.trim(),
            },
            {
                preserveScroll: true,
                onFinish: () => setSubmitting(false),
                onSuccess: () => onClose(),
            },
        );
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="proof-lightbox-title"
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 overflow-y-auto"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-surface-card border border-outline rounded-xl overflow-hidden shadow-xl my-auto"
            >
                <div className="px-6 py-4 border-b border-outline flex items-center justify-between gap-3">
                    <div>
                        <h2
                            id="proof-lightbox-title"
                            className="font-display text-headline-md font-semibold text-on-surface"
                        >
                            Bukti Pembayaran{" "}
                            {bookingCode ? `(${bookingCode})` : ""}
                        </h2>
                        <p className="text-xs text-on-surface-muted mt-0.5">
                            {payment.metode_pembayaran} &middot;{" "}
                            <strong className="text-on-surface tabular-nums">
                                {formatRupiah(payment.nominal)}
                            </strong>
                            {payment.waktu_upload_formatted
                                ? ` · Diunggah ${payment.waktu_upload_formatted}`
                                : ""}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup pratinjau bukti"
                        className="w-9 h-9 rounded-full inline-flex items-center justify-center text-on-surface-muted hover:bg-surface-container hover:text-on-surface cursor-pointer"
                    >
                        <span
                            className="material-symbols-outlined text-[20px]"
                            aria-hidden="true"
                        >
                            close
                        </span>
                    </button>
                </div>

                <div className="p-6 space-y-4 bg-surface">
                    <div className="rounded-xl border border-outline bg-surface-card overflow-hidden flex items-center justify-center max-h-[55vh]">
                        {payment.bukti_url ? (
                            <img
                                src={payment.bukti_url}
                                alt="Bukti transfer pembayaran"
                                className="max-h-[55vh] w-auto object-contain"
                            />
                        ) : (
                            <p className="p-10 text-body-sm text-on-surface-muted">
                                Gambar bukti pembayaran tidak tersedia.
                            </p>
                        )}
                    </div>

                    {payment.catatan_pelanggan && (
                        <div className="rounded-lg bg-surface-card border border-outline p-3.5 text-body-sm">
                            <span className="font-medium text-on-surface">
                                Catatan Penyewa:{" "}
                            </span>
                            <span className="text-on-surface-muted">
                                {payment.catatan_pelanggan}
                            </span>
                        </div>
                    )}

                    {canVerify && payment.status_verifikasi === "Pending" && (
                        <div className="pt-2 space-y-3">
                            {!showRejectBox ? (
                                <div className="flex flex-wrap items-center justify-end gap-3">
                                    <button
                                        type="button"
                                        disabled={submitting}
                                        onClick={() => setShowRejectBox(true)}
                                        className="min-h-[44px] px-5 py-2.5 rounded-lg border border-status-occupied-text/30 bg-status-occupied-bg/50 text-status-occupied-text hover:bg-status-occupied-bg font-headline text-label-md transition-colors cursor-pointer"
                                    >
                                        Tolak Bukti
                                    </button>
                                    <button
                                        type="button"
                                        disabled={submitting}
                                        onClick={handleApprove}
                                        className="min-h-[44px] px-6 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 font-headline text-label-md transition-colors cursor-pointer"
                                    >
                                        {submitting
                                            ? "Memproses..."
                                            : "Verifikasi Lunas"}
                                    </button>
                                </div>
                            ) : (
                                <form
                                    onSubmit={handleRejectSubmit}
                                    className="rounded-xl border border-status-occupied-text/25 bg-surface-card p-4 space-y-3"
                                >
                                    <label className="flex flex-col gap-1.5">
                                        <span className="text-label-md font-medium text-on-surface">
                                            Alasan Penolakan Bukti Pembayaran
                                        </span>
                                        <textarea
                                            rows={2}
                                            value={rejectReason}
                                            onChange={(e) => {
                                                setRejectReason(e.target.value);
                                                setRejectError("");
                                            }}
                                            placeholder="Contoh: Nominal transfer tidak sesuai tagihan atau foto buram."
                                            className="w-full px-3.5 py-2 rounded-lg border border-outline bg-surface text-body-sm text-on-surface focus:border-sage focus:ring-1 focus:ring-sage focus:outline-none"
                                        />
                                        {rejectError && (
                                            <span className="text-xs text-status-occupied-text font-medium">
                                                {rejectError}
                                            </span>
                                        )}
                                    </label>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            disabled={submitting}
                                            onClick={() =>
                                                setShowRejectBox(false)
                                            }
                                            className="min-h-[40px] px-4 py-2 rounded-lg border border-outline bg-surface text-on-surface text-label-md cursor-pointer"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={submitting}
                                            className="min-h-[40px] px-5 py-2 rounded-lg bg-status-occupied-text text-white hover:opacity-90 disabled:opacity-50 font-headline text-label-md cursor-pointer"
                                        >
                                            {submitting
                                                ? "Menolak..."
                                                : "Konfirmasi Tolak"}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
