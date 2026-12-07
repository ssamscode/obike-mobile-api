import React, { useEffect } from "react";

const VARIANT_STYLES = {
    primary: {
        iconBg: "bg-primary/10 text-primary border-primary/20",
        defaultIcon: "check_circle",
        confirmBtn:
            "bg-primary hover:bg-sage-hover text-on-primary",
    },
    warning: {
        iconBg: "bg-amber-100 text-amber-800 border-amber-300",
        defaultIcon: "warning",
        confirmBtn:
            "bg-amber-700 hover:bg-amber-800 text-white",
    },
    danger: {
        iconBg: "bg-status-occupied-bg text-status-occupied-text border-status-occupied-text/20",
        defaultIcon: "error",
        confirmBtn:
            "bg-status-occupied-text hover:bg-red-800 text-white",
    },
};

export default function ConfirmModal({
    open,
    onClose,
    onConfirm,
    title,
    eyebrow = "",
    description,
    variant = "primary",
    icon = null,
    confirmLabel = "Konfirmasi",
    cancelLabel = "Batal",
    processing = false,
    children = null,
    confirmDisabled = false,
}) {
    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (event) => {
            if (event.key === "Escape" && !processing) {
                onClose();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, processing, onClose]);

    if (!open) {
        return null;
    }

    const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
    const iconName = icon || styles.defaultIcon;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="obike-confirm-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs"
            onClick={() => {
                if (!processing) onClose();
            }}
        >
            <div
                className="w-full max-w-lg rounded-2xl border border-[#E6E1D8] bg-[#FAF8F5] p-6 shadow-xl space-y-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-4">
                    <span
                        className={`w-11 h-11 rounded-xl border inline-flex items-center justify-center shrink-0 ${styles.iconBg}`}
                        aria-hidden="true"
                    >
                        <span className="material-symbols-outlined text-[22px]">
                            {iconName}
                        </span>
                    </span>
                    <div className="flex-1 min-w-0">
                        {eyebrow && (
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-muted mb-0.5">
                                {eyebrow}
                            </p>
                        )}
                        <h2
                            id="obike-confirm-modal-title"
                            className="font-display text-xl sm:text-2xl font-semibold text-on-surface leading-snug"
                        >
                            {title}
                        </h2>
                    </div>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Tutup dialog konfirmasi"
                        className="w-9 h-9 rounded-lg border border-outline bg-surface-card text-on-surface-muted hover:text-on-surface inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[18px]">
                            close
                        </span>
                    </button>
                </div>

                {description && (
                    <div className="text-body-sm text-on-surface-muted leading-relaxed">
                        {description}
                    </div>
                )}

                {children}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-outline">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl border border-outline bg-surface-card hover:bg-surface-container text-sm font-semibold text-on-surface transition-colors cursor-pointer disabled:opacity-50"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        disabled={processing || confirmDisabled}
                        onClick={onConfirm}
                        className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${styles.confirmBtn}`}
                    >
                        {processing && (
                            <span
                                className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        <span>{processing ? "Memproses..." : confirmLabel}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
