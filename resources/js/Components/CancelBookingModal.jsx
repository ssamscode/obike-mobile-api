import React, { useEffect } from "react";
import { useForm } from "@inertiajs/react";

export default function CancelBookingModal({
    open,
    onClose,
    booking,
}) {
    const isInstantCancel = booking?.status === "Menunggu Pembayaran";

    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm({
            alasan_pembatalan: "",
        });

    useEffect(() => {
        if (!open) {
            reset();
            clearErrors();
            return undefined;
        }

        const onKeyDown = (event) => {
            if (event.key === "Escape" && !processing) {
                onClose();
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, processing]);

    if (!open || !booking) {
        return null;
    }

    const handleSubmit = (e) => {
        e.preventDefault();
        post(`/booking/${booking.id}/cancel`, {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-booking-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-sm"
            onClick={() => {
                if (!processing) onClose();
            }}
        >
            <div
                className="w-full max-w-lg rounded-2xl border border-outline bg-surface-card p-6 shadow-xl space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-status-occupied-text">
                            {isInstantCancel
                                ? "Pembatalan Langsung"
                                : "Pengajuan Pembatalan"}
                        </p>
                        <h2
                            id="cancel-booking-modal-title"
                            className="font-display text-2xl text-on-surface mt-1"
                        >
                            {isInstantCancel
                                ? "Batalkan Pesanan Ini?"
                                : "Ajukan Pembatalan Pesanan"}
                        </h2>
                    </div>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Tutup dialog pembatalan"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-outline bg-surface text-on-surface-muted hover:text-on-surface"
                    >
                        <span className="material-symbols-outlined text-[20px]">
                            close
                        </span>
                    </button>
                </div>

                <div className="rounded-xl border border-outline bg-surface p-4 text-sm space-y-1">
                    <p className="font-semibold text-on-surface">
                        {booking.sepeda?.nama_sepeda || "Unit Sepeda"} (
                        {booking.kode_booking})
                    </p>
                    <p className="text-on-surface-muted">
                        Status saat ini:{" "}
                        <span className="font-semibold text-on-surface">
                            {booking.status}
                        </span>
                    </p>
                </div>

                {isInstantCancel ? (
                    <div className="rounded-xl border border-outline bg-surface-container/60 p-3.5 text-sm text-on-surface-muted leading-relaxed">
                        Karena pesanan ini belum dibayar, pembatalan akan langsung diproses dan jadwal sepeda akan segera dibuka kembali untuk penyewa lain.
                    </div>
                ) : (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 leading-relaxed flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[20px] text-amber-700 shrink-0 mt-0.5">
                            info
                        </span>
                        <span>
                            Pesanan yang sudah dibayar atau sedang diverifikasi memerlukan persetujuan <strong>Mitra Rental</strong> untuk proses pembatalan dan pengembalian dana (refund).
                        </span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="alasan_pembatalan"
                            className="block text-sm font-semibold text-on-surface mb-1.5"
                        >
                            Alasan Pembatalan{" "}
                            {isInstantCancel ? (
                                <span className="font-normal text-on-surface-muted">
                                    (Opsional)
                                </span>
                            ) : (
                                <span className="text-status-occupied-text">
                                    *Wajib diisi
                                </span>
                            )}
                        </label>
                        <textarea
                            id="alasan_pembatalan"
                            rows={3}
                            required={!isInstantCancel}
                            value={data.alasan_pembatalan}
                            onChange={(e) =>
                                setData("alasan_pembatalan", e.target.value)
                            }
                            placeholder={
                                isInstantCancel
                                    ? "Contoh: Jadwal berubah atau salah memilih jam sewa..."
                                    : "Jelaskan alasan pembatalan Anda agar mitra dapat memproses persetujuan & refund..."
                            }
                            className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-muted/70 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                        />
                        {errors.alasan_pembatalan && (
                            <p className="mt-1.5 text-xs font-medium text-status-occupied-text">
                                {errors.alasan_pembatalan}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onClose}
                            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-outline bg-surface-card hover:bg-surface-container text-sm font-semibold text-on-surface transition-colors"
                        >
                            Kembali
                        </button>
                        <button
                            type="submit"
                            disabled={
                                processing ||
                                (!isInstantCancel &&
                                    data.alasan_pembatalan.trim().length < 5)
                            }
                            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-status-occupied-text hover:bg-red-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            {processing
                                ? "Memproses..."
                                : isInstantCancel
                                  ? "Ya, Batalkan Pesanan"
                                  : "Kirim Pengajuan Pembatalan"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
