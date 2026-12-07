import React, { useState } from "react";
import { Link, useForm, usePage } from "@inertiajs/react";

export default function Login() {
    const { flash } = usePage().props;
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        email: "",
        password: "",
        remember: false,
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post("/login", {
            preserveScroll: true,
            onFinish: () => reset("password"),
        });
    };

    return (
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
                        aria-label="Navigasi login"
                        className="flex items-center shrink-0"
                    >
                        <Link
                            href="/register"
                            className="min-h-[44px] inline-flex items-center px-5 py-2 rounded-lg border border-outline bg-surface-card font-headline text-label-lg text-on-surface hover:bg-surface-container transition-colors"
                        >
                            Daftar
                        </Link>
                    </nav>
                </div>
            </header>

            <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                <div className="w-full max-w-md bg-surface-card border border-outline rounded-xl p-6 sm:p-8 lg:p-10 space-y-6">
                    <div className="space-y-1.5">
                        <h1 className="font-display text-headline-md md:text-headline-lg font-semibold tracking-tight text-on-surface">
                            Masuk Akun O&apos;BIKE
                        </h1>
                        <p className="font-body text-body-md font-normal text-on-surface-muted">
                            Masuk menggunakan email dan kata sandi akun Anda.
                        </p>
                    </div>

                    {flash?.success && (
                        <div
                            role="status"
                            className="px-4 py-3 rounded-xl bg-status-available-bg text-status-available-text border border-sage/30 text-body-sm font-medium flex items-start gap-2.5"
                        >
                            <span
                                className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                                aria-hidden="true"
                            >
                                check_circle
                            </span>
                            <span>{flash.success}</span>
                        </div>
                    )}

                    {flash?.error && (
                        <div
                            role="alert"
                            className="px-4 py-3 rounded-xl bg-status-occupied-bg text-status-occupied-text border border-status-occupied-text/20 text-body-sm font-medium flex items-start gap-2.5"
                        >
                            <span
                                className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                                aria-hidden="true"
                            >
                                error
                            </span>
                            <span>{flash.error}</span>
                        </div>
                    )}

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

                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <label
                                    htmlFor="login-password-input"
                                    className="font-body text-label-md text-on-surface font-medium"
                                >
                                    Kata Sandi
                                </label>
                                <Link
                                    href={
                                        data.email
                                            ? `/forgot-password?email=${encodeURIComponent(data.email)}`
                                            : "/forgot-password"
                                    }
                                    className="font-body text-xs font-semibold text-sage-deep hover:underline"
                                >
                                    Lupa kata sandi?
                                </Link>
                            </div>
                            <div className="relative">
                                <input
                                    id="login-password-input"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    value={data.password}
                                    onChange={(e) =>
                                        setData("password", e.target.value)
                                    }
                                    placeholder="Masukkan kata sandi"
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
                                            ? "Sembunyikan kata sandi"
                                            : "Tampilkan kata sandi"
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
                        </div>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) =>
                                    setData("remember", e.target.checked)
                                }
                                className="w-4 h-4 rounded border-outline text-primary focus:ring-sage"
                            />
                            <span className="font-body text-body-sm text-on-surface-muted">
                                Ingat sesi saya
                            </span>
                        </label>

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full min-h-[48px] px-7 py-3 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change cursor-pointer"
                        >
                            <span className="font-headline text-label-lg">
                                {processing ? "Memproses..." : "Masuk"}
                            </span>
                        </button>
                    </form>

                    <p className="text-center font-body text-body-md text-on-surface-muted">
                        Belum memiliki akun?{" "}
                        <Link
                            href="/register"
                            className="font-semibold text-sage-deep hover:underline"
                        >
                            Daftar di sini
                        </Link>
                    </p>
                </div>
            </main>
        </div>
    );
}
