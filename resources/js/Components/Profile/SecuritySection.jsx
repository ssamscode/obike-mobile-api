import React, { useState } from "react";
import { router, useForm } from "@inertiajs/react";

export default function SecuritySection({ user }) {
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [sendingReset, setSendingReset] = useState(false);

    const { data, setData, put, processing, errors, reset, clearErrors } =
        useForm({
            current_password: "",
            password: "",
            password_confirmation: "",
        });

    const handlePasswordSubmit = (e) => {
        e.preventDefault();
        put("/profile/password", {
            preserveScroll: true,
            onSuccess: () => {
                reset("current_password", "password", "password_confirmation");
            },
        });
    };

    const handleSendResetLink = () => {
        setSendingReset(true);
        router.post(
            "/profile/password/reset-link",
            {},
            {
                preserveScroll: true,
                onFinish: () => setSendingReset(false),
            },
        );
    };

    return (
        <div className="space-y-6">
            <section className="bg-surface-card border border-outline rounded-xl p-6 sm:p-8 space-y-6">
                <div className="space-y-1">
                    <h2 className="font-display text-headline-md font-semibold tracking-tight text-on-surface">
                        Ganti Kata Sandi
                    </h2>
                    <p className="text-body-sm text-on-surface-muted">
                        Gunakan kata sandi minimal 8 karakter dengan kombinasi
                        huruf besar, huruf kecil, angka, dan simbol khusus.
                    </p>
                </div>

                <form
                    onSubmit={handlePasswordSubmit}
                    noValidate
                    className="space-y-4"
                >
                    <label className="flex flex-col gap-1.5">
                        <span className="text-label-md font-medium text-on-surface">
                            Kata Sandi Saat Ini
                        </span>
                        <div className="relative">
                            <input
                                type={showCurrent ? "text" : "password"}
                                autoComplete="current-password"
                                value={data.current_password}
                                aria-invalid={Boolean(errors.current_password)}
                                onChange={(e) => {
                                    setData("current_password", e.target.value);
                                    clearErrors("current_password");
                                }}
                                placeholder="Masukkan kata sandi saat ini"
                                className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-lg border ${
                                    errors.current_password
                                        ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                        : "border-outline focus:border-sage focus:ring-sage"
                                } bg-surface text-body-md font-normal text-on-surface focus:ring-1 focus:outline-none`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowCurrent((prev) => !prev)}
                                aria-label={
                                    showCurrent
                                        ? "Sembunyikan kata sandi saat ini"
                                        : "Tampilkan kata sandi saat ini"
                                }
                                className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                            >
                                <span
                                    className="material-symbols-outlined text-[20px]"
                                    aria-hidden="true"
                                >
                                    {showCurrent
                                        ? "visibility_off"
                                        : "visibility"}
                                </span>
                            </button>
                        </div>
                        {errors.current_password && (
                            <span className="text-xs text-status-occupied-text font-medium">
                                {errors.current_password}
                            </span>
                        )}
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="flex flex-col gap-1.5">
                            <span className="text-label-md font-medium text-on-surface">
                                Kata Sandi Baru
                            </span>
                            <div className="relative">
                                <input
                                    type={showNew ? "text" : "password"}
                                    autoComplete="new-password"
                                    value={data.password}
                                    aria-invalid={Boolean(errors.password)}
                                    onChange={(e) => {
                                        setData("password", e.target.value);
                                        clearErrors("password");
                                    }}
                                    placeholder="Minimal 8 karakter"
                                    className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-lg border ${
                                        errors.password
                                            ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                            : "border-outline focus:border-sage focus:ring-sage"
                                    } bg-surface text-body-md font-normal text-on-surface focus:ring-1 focus:outline-none`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNew((prev) => !prev)}
                                    aria-label={
                                        showNew
                                            ? "Sembunyikan kata sandi baru"
                                            : "Tampilkan kata sandi baru"
                                    }
                                    className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                                >
                                    <span
                                        className="material-symbols-outlined text-[20px]"
                                        aria-hidden="true"
                                    >
                                        {showNew
                                            ? "visibility_off"
                                            : "visibility"}
                                    </span>
                                </button>
                            </div>
                            {errors.password && (
                                <span className="text-xs text-status-occupied-text font-medium">
                                    {errors.password}
                                </span>
                            )}
                        </label>

                        <label className="flex flex-col gap-1.5">
                            <span className="text-label-md font-medium text-on-surface">
                                Konfirmasi Kata Sandi Baru
                            </span>
                            <div className="relative">
                                <input
                                    type={showConfirm ? "text" : "password"}
                                    autoComplete="new-password"
                                    value={data.password_confirmation}
                                    aria-invalid={Boolean(
                                        errors.password_confirmation,
                                    )}
                                    onChange={(e) => {
                                        setData(
                                            "password_confirmation",
                                            e.target.value,
                                        );
                                        clearErrors("password_confirmation");
                                    }}
                                    placeholder="Ulangi kata sandi baru"
                                    className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-lg border ${
                                        errors.password_confirmation
                                            ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                            : "border-outline focus:border-sage focus:ring-sage"
                                    } bg-surface text-body-md font-normal text-on-surface focus:ring-1 focus:outline-none`}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowConfirm((prev) => !prev)
                                    }
                                    aria-label={
                                        showConfirm
                                            ? "Sembunyikan konfirmasi kata sandi"
                                            : "Tampilkan konfirmasi kata sandi"
                                    }
                                    className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                                >
                                    <span
                                        className="material-symbols-outlined text-[20px]"
                                        aria-hidden="true"
                                    >
                                        {showConfirm
                                            ? "visibility_off"
                                            : "visibility"}
                                    </span>
                                </button>
                            </div>
                            {errors.password_confirmation && (
                                <span className="text-xs text-status-occupied-text font-medium">
                                    {errors.password_confirmation}
                                </span>
                            )}
                        </label>
                    </div>

                    <div className="flex justify-end pt-1">
                        <button
                            type="submit"
                            disabled={processing}
                            className="min-h-[44px] px-6 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed font-headline text-label-lg transition-colors cursor-pointer"
                        >
                            {processing ? "Memperbarui..." : "Perbarui Kata Sandi"}
                        </button>
                    </div>
                </form>
            </section>

            <section className="bg-surface-container/70 border border-outline rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <h3 className="font-title text-title-md text-on-surface-container">
                        Lupa Kata Sandi Saat Ini?
                    </h3>
                    <p className="text-body-sm text-on-surface-container-muted">
                        Kami dapat mengirimkan tautan reset kata sandi resmi ke
                        email terdaftar{" "}
                        <strong className="text-on-surface-container">
                            {user?.email}
                        </strong>
                        .
                    </p>
                </div>
                <button
                    type="button"
                    disabled={sendingReset}
                    onClick={handleSendResetLink}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg border border-outline bg-surface-card text-on-surface hover:bg-surface-divider disabled:opacity-50 font-headline text-label-md transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                >
                    {sendingReset
                        ? "Mengirim..."
                        : "Kirim Tautan Reset Password"}
                </button>
            </section>
        </div>
    );
}
