import React from "react";
import { Head, Link, useForm, usePage } from "@inertiajs/react";

export default function ForgotPassword({ prefillEmail = "" }) {
    const { flash } = usePage().props;

    const { data, setData, post, processing, errors } = useForm({
        email: prefillEmail || "",
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post("/forgot-password", {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Lupa Kata Sandi | O'BIKE" />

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
                            aria-label="Navigasi lupa kata sandi"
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
                                Lupa Kata Sandi?
                            </h1>
                            <p className="font-body text-body-md font-normal text-on-surface-muted leading-relaxed">
                                Masukkan alamat email yang terdaftar pada akun
                                O&apos;BIKE Anda, dan kami akan mengirimkan
                                tautan untuk mengatur ulang kata sandi.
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

                        {flash?.reset_link_preview && (
                            <div
                                role="region"
                                aria-label="Pratinjau tautan reset lokal"
                                className="rounded-xl border border-primary/30 bg-surface-container/70 p-4 space-y-2.5"
                            >
                                <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                                    <span
                                        className="material-symbols-outlined text-[18px]"
                                        aria-hidden="true"
                                    >
                                        mark_email_read
                                    </span>
                                    <span>
                                        Mode Pengujian Lokal (Mail Log)
                                    </span>
                                </div>
                                <p className="text-xs text-on-surface-muted leading-relaxed">
                                    Server email lokal menggunakan driver{" "}
                                    <code className="font-mono text-on-surface">
                                        log
                                    </code>
                                    . Klik tombol di bawah untuk langsung
                                    membuka halaman pengaturan ulang kata sandi:
                                </p>
                                <Link
                                    href={flash.reset_link_preview}
                                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-sage-hover text-on-primary text-xs font-semibold transition-colors"
                                >
                                    <span>Buka Tautan Reset Kata Sandi</span>
                                    <span
                                        className="material-symbols-outlined text-[16px]"
                                        aria-hidden="true"
                                    >
                                        arrow_forward
                                    </span>
                                </Link>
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

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full min-h-[48px] px-7 py-3 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change cursor-pointer"
                            >
                                <span className="font-headline text-label-lg">
                                    {processing
                                        ? "Mengirim Tautan..."
                                        : "Kirim Tautan Reset Kata Sandi"}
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
