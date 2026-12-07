import React, { useState } from "react";
import { Head, Link, useForm } from "@inertiajs/react";

export default function ResetPassword({ token = "", email = "" }) {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        token,
        email,
        password: "",
        password_confirmation: "",
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post("/reset-password", {
            preserveScroll: true,
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    return (
        <>
            <Head title="Buat Kata Sandi Baru | O'BIKE" />

            <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
                <header className="bg-surface border-b border-outline">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
                        <Link
                            href="/"
                            aria-label="Kembali ke Beranda O'BIKE"
                            className="h-14 sm:h-16 w-44 sm:w-52 inline-flex items-center overflow-hidden shrink-0"
                        >
                            <img
                                src="/images/logo-obike.png"
                                alt="O'BIKE Logo"
                                width="2048"
                                height="2048"
                                className="w-full h-full object-contain object-left scale-[1.85] sm:scale-[2.0] origin-left mix-blend-multiply"
                            />
                        </Link>

                        <nav
                            aria-label="Navigasi reset kata sandi"
                            className="flex items-center shrink-0"
                        >
                            <Link
                                href="/login"
                                className="min-h-[44px] inline-flex items-center px-5 py-2 rounded-lg border border-outline bg-surface-card font-headline text-label-lg text-on-surface hover:bg-surface-container transition-colors"
                            >
                                Masuk
                            </Link>
                        </nav>
                    </div>
                </header>

                <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                    <div className="w-full max-w-md bg-surface-card border border-outline rounded-xl p-6 sm:p-8 lg:p-10 space-y-6">
                        <div className="space-y-1.5">
                            <h1 className="font-display text-headline-md md:text-headline-lg font-semibold tracking-tight text-on-surface">
                                Buat Kata Sandi Baru
                            </h1>
                            <p className="font-body text-body-md font-normal text-on-surface-muted leading-relaxed">
                                Silakan masukkan kata sandi baru yang kuat untuk
                                mengamankan kembali akun O&apos;BIKE Anda.
                            </p>
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            noValidate
                            className="space-y-5"
                        >
                            <label className="flex flex-col gap-1.5">
                                <span className="font-body text-label-md text-on-surface font-medium">
                                    Alamat Email
                                </span>
                                <input
                                    type="email"
                                    inputMode="email"
                                    autoComplete="email"
                                    value={data.email}
                                    onChange={(e) =>
                                        setData("email", e.target.value)
                                    }
                                    placeholder="nama@email.com"
                                    aria-invalid={Boolean(errors.email)}
                                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border ${
                                        errors.email
                                            ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                            : "border-outline focus:border-sage focus:ring-sage"
                                    } bg-surface text-body-md font-normal text-on-surface placeholder:text-on-surface-muted focus:ring-1 focus:outline-none`}
                                />
                                {errors.email && (
                                    <span className="text-xs text-status-occupied-text font-medium">
                                        {errors.email}
                                    </span>
                                )}
                            </label>

                            <label className="flex flex-col gap-1.5">
                                <span className="font-body text-label-md text-on-surface font-medium">
                                    Kata Sandi Baru
                                </span>
                                <div className="relative">
                                    <input
                                        type={
                                            showPassword ? "text" : "password"
                                        }
                                        autoComplete="new-password"
                                        value={data.password}
                                        onChange={(e) =>
                                            setData("password", e.target.value)
                                        }
                                        placeholder="Minimal 8 karakter"
                                        aria-invalid={Boolean(errors.password)}
                                        className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-lg border ${
                                            errors.password
                                                ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                                : "border-outline focus:border-sage focus:ring-sage"
                                        } bg-surface text-body-md font-normal text-on-surface placeholder:text-on-surface-muted focus:ring-1 focus:outline-none`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Sembunyikan kata sandi baru"
                                                : "Tampilkan kata sandi baru"
                                        }
                                        className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                                    >
                                        <span
                                            className="material-symbols-outlined text-[20px]"
                                            aria-hidden="true"
                                        >
                                            {showPassword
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
                                <span className="font-body text-label-md text-on-surface font-medium">
                                    Konfirmasi Kata Sandi Baru
                                </span>
                                <div className="relative">
                                    <input
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        autoComplete="new-password"
                                        value={data.password_confirmation}
                                        onChange={(e) =>
                                            setData(
                                                "password_confirmation",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Ulangi kata sandi baru"
                                        aria-invalid={Boolean(
                                            errors.password_confirmation,
                                        )}
                                        className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-lg border ${
                                            errors.password_confirmation
                                                ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                                : "border-outline focus:border-sage focus:ring-sage"
                                        } bg-surface text-body-md font-normal text-on-surface placeholder:text-on-surface-muted focus:ring-1 focus:outline-none`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowConfirmPassword(
                                                (prev) => !prev,
                                            )
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Sembunyikan konfirmasi kata sandi"
                                                : "Tampilkan konfirmasi kata sandi"
                                        }
                                        className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                                    >
                                        <span
                                            className="material-symbols-outlined text-[20px]"
                                            aria-hidden="true"
                                        >
                                            {showConfirmPassword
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

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full min-h-[48px] px-7 py-3 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change cursor-pointer"
                            >
                                <span className="font-headline text-label-lg">
                                    {processing
                                        ? "Menyimpan..."
                                        : "Simpan Kata Sandi Baru"}
                                </span>
                            </button>
                        </form>

                        <p className="text-center font-body text-body-md text-on-surface-muted">
                            <Link
                                href="/login"
                                className="inline-flex items-center gap-1 font-semibold text-sage-deep hover:underline"
                            >
                                <span
                                    className="material-symbols-outlined text-[17px]"
                                    aria-hidden="true"
                                >
                                    arrow_back
                                </span>
                                <span>Kembali ke Halaman Masuk</span>
                            </Link>
                        </p>
                    </div>
                </main>
            </div>
        </>
    );
}
