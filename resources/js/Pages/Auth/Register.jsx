import React, { useEffect, useRef, useState } from "react";
import { Link, useForm, usePage } from "@inertiajs/react";

const BASE_REQUIRED_FIELDS = [
    {
        key: "name",
        label: "Nama Lengkap",
        requiredMessage: "Nama lengkap wajib diisi.",
    },
    {
        key: "email",
        label: "Alamat Email",
        requiredMessage: "Alamat email wajib diisi.",
    },
    {
        key: "no_hp",
        label: "Nomor HP / WhatsApp",
        requiredMessage: "Nomor HP wajib diisi.",
    },
    {
        key: "password",
        label: "Kata Sandi",
        requiredMessage: "Kata sandi wajib diisi.",
    },
    {
        key: "password_confirmation",
        label: "Konfirmasi Kata Sandi",
        requiredMessage: "Konfirmasi kata sandi wajib diisi.",
    },
];

const MITRA_REQUIRED_FIELDS = [
    {
        key: "nama_rental",
        label: "Nama Usaha Rental",
        requiredMessage: "Nama usaha rental wajib diisi.",
    },
    {
        key: "alamat_lokasi",
        label: "Alamat Lokasi Pengambilan",
        requiredMessage: "Alamat lokasi pengambilan wajib diisi.",
    },
];

const getRequiredFields = (role) =>
    role === "mitra"
        ? [...BASE_REQUIRED_FIELDS, ...MITRA_REQUIRED_FIELDS]
        : BASE_REQUIRED_FIELDS;

const INDONESIAN_PHONE_REGEX = /^\+628[1-9][0-9]{7,10}$/;
const PHONE_FORMAT_MESSAGE =
    "Nomor HP harus diawali angka 8 dan terdiri dari 9–12 digit setelah +62 (contoh: +62 81234567890).";

const normalizeIndonesianPhoneLocal = (rawValue) => {
    let digits = String(rawValue ?? "").replace(/\D/g, "");
    digits = digits.replace(/^0+/, "");

    while (digits.startsWith("62")) {
        digits = digits.slice(2).replace(/^0+/, "");
    }

    return digits;
};

const getPhoneFormatDetail = (localDigits) => {
    if (!localDigits.startsWith("8")) {
        return "Nomor seluler Indonesia harus diawali angka 8 setelah +62.";
    }
    if (localDigits.startsWith("80")) {
        return "Awalan +62 80 bukan kode operator seluler Indonesia yang valid.";
    }
    if (localDigits.length < 9) {
        return `Panjang nomor terlalu pendek (${localDigits.length} digit setelah +62, minimal 9 digit).`;
    }
    if (localDigits.length > 12) {
        return `Panjang nomor terlalu panjang (${localDigits.length} digit setelah +62, maksimal 12 digit).`;
    }
    return "";
};

const PASSWORD_RULES = [
    {
        id: "minLength",
        label: "Minimal 8 karakter",
        test: (value) => value.length >= 8,
    },
    {
        id: "uppercase",
        label: "Wajib mengandung minimal 1 huruf besar (A-Z)",
        test: (value) => /[A-Z]/.test(value),
    },
    {
        id: "lowercase",
        label: "Wajib mengandung minimal 1 huruf kecil (a-z)",
        test: (value) => /[a-z]/.test(value),
    },
    {
        id: "number",
        label: "Wajib mengandung minimal 1 angka (0-9)",
        test: (value) => /[0-9]/.test(value),
    },
    {
        id: "symbol",
        label: "Wajib mengandung minimal 1 karakter simbol (contoh: _ . @ # !)",
        test: (value) => /[^A-Za-z0-9]/.test(value),
    },
];

const getUnmetPasswordRules = (password) =>
    PASSWORD_RULES.filter((rule) => !rule.test(password)).map(
        (rule) => rule.label,
    );

const NON_COMPLEXITY_PASSWORD_ERRORS = new Set([
    "Kata sandi wajib diisi.",
    "Konfirmasi kata sandi tidak cocok.",
]);

export default function Register() {
    const { flash } = usePage().props;
    const inputRefs = useRef({});
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirmation, setShowPasswordConfirmation] =
        useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [incompleteModal, setIncompleteModal] = useState({
        open: false,
        missingFields: [],
    });
    const [phoneModal, setPhoneModal] = useState({
        open: false,
        message: "",
        detail: "",
    });
    const [passwordModal, setPasswordModal] = useState({
        open: false,
        unmetRules: [],
        backendError: "",
    });

    const {
        data,
        setData,
        post,
        processing,
        errors,
        reset,
        setError,
        clearErrors,
        transform,
    } = useForm({
        role: "penyewa",
        name: "",
        email: "",
        no_hp: "",
        password: "",
        password_confirmation: "",
        nama_rental: "",
        alamat_lokasi: "",
    });

    const isBusy = processing || isSubmitting;

    const focusField = (fieldKey) => {
        const element = inputRefs.current[fieldKey];
        if (!element) {
            return;
        }

        element.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => {
            element.focus({ preventScroll: true });
        }, 150);
    };

    useEffect(() => {
        if (!incompleteModal.open && !phoneModal.open && !passwordModal.open) {
            return undefined;
        }

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setIncompleteModal((prev) => ({ ...prev, open: false }));
                setPhoneModal((prev) => ({ ...prev, open: false }));
                setPasswordModal((prev) => ({ ...prev, open: false }));
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [incompleteModal.open, phoneModal.open, passwordModal.open]);

    const closeIncompleteModal = (shouldFocusFirst = false) => {
        const firstMissingKey = incompleteModal.missingFields[0]?.key;
        setIncompleteModal({ open: false, missingFields: [] });
        if (shouldFocusFirst && firstMissingKey) {
            focusField(firstMissingKey);
        }
    };

    const closePhoneModal = (shouldFocusPhone = false) => {
        setPhoneModal({ open: false, message: "", detail: "" });
        if (shouldFocusPhone) {
            focusField("no_hp");
        }
    };

    const closePasswordModal = () => {
        setPasswordModal((prev) => ({ ...prev, open: false }));
    };

    const handleFieldChange = (field, value) => {
        setData(field, value);
        if (errors[field]) {
            clearErrors(field);
        }
        if (
            field === "password_confirmation" &&
            errors.password === "Konfirmasi kata sandi tidak cocok."
        ) {
            clearErrors("password");
        }
    };

    const handlePhoneChange = (rawValue) => {
        const normalizedLocal = normalizeIndonesianPhoneLocal(rawValue);
        handleFieldChange("no_hp", normalizedLocal);
    };

    const handleRoleChange = (nextRole) => {
        setData("role", nextRole);
        if (nextRole === "penyewa") {
            clearErrors("nama_rental", "alamat_lokasi");
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const requiredFields = getRequiredFields(data.role);
        const missingFields = requiredFields.filter(({ key }) => {
            if (key === "no_hp") {
                return normalizeIndonesianPhoneLocal(data.no_hp).length === 0;
            }
            return !String(data[key] ?? "").trim();
        });

        if (missingFields.length > 0) {
            clearErrors();
            const inlineErrors = {};
            missingFields.forEach(({ key, requiredMessage }) => {
                inlineErrors[key] = requiredMessage;
            });
            setError(inlineErrors);
            setPhoneModal({ open: false, message: "", detail: "" });
            setPasswordModal({ open: false, unmetRules: [], backendError: "" });
            setIncompleteModal({
                open: true,
                missingFields,
            });
            return;
        }

        const normalizedLocalPhone = normalizeIndonesianPhoneLocal(data.no_hp);
        const fullPhone = `+62${normalizedLocalPhone}`;
        if (!INDONESIAN_PHONE_REGEX.test(fullPhone)) {
            clearErrors();
            setError("no_hp", PHONE_FORMAT_MESSAGE);
            setIncompleteModal({ open: false, missingFields: [] });
            setPasswordModal({ open: false, unmetRules: [], backendError: "" });
            setPhoneModal({
                open: true,
                message: PHONE_FORMAT_MESSAGE,
                detail: getPhoneFormatDetail(normalizedLocalPhone),
            });
            return;
        }

        const unmetRules = getUnmetPasswordRules(data.password);
        if (unmetRules.length > 0) {
            clearErrors();
            setError(
                "password",
                "Kata sandi belum memenuhi kriteria keamanan yang diminta.",
            );
            setIncompleteModal({ open: false, missingFields: [] });
            setPhoneModal({ open: false, message: "", detail: "" });
            setPasswordModal({
                open: true,
                unmetRules,
                backendError: "",
            });
            return;
        }

        clearErrors();
        setIncompleteModal({ open: false, missingFields: [] });
        setPhoneModal({ open: false, message: "", detail: "" });
        setPasswordModal({ open: false, unmetRules: [], backendError: "" });
        setIsSubmitting(true);

        transform((formData) => ({
            ...formData,
            no_hp: `+62${normalizeIndonesianPhoneLocal(formData.no_hp)}`,
        }));

        post("/register", {
            preserveScroll: true,
            onSuccess: () => {
                reset(
                    "name",
                    "email",
                    "no_hp",
                    "password",
                    "password_confirmation",
                    "nama_rental",
                    "alamat_lokasi",
                );
                setShowPassword(false);
                setShowPasswordConfirmation(false);
            },
            onError: (serverErrors) => {
                setIsSubmitting(false);

                const serverMissingFields = getRequiredFields(data.role).filter(
                    ({ key, requiredMessage }) =>
                        serverErrors[key] === requiredMessage,
                );

                if (serverMissingFields.length > 0) {
                    setIncompleteModal({
                        open: true,
                        missingFields: serverMissingFields,
                    });
                    return;
                }

                if (
                    serverErrors.no_hp &&
                    serverErrors.no_hp !== "Nomor HP wajib diisi."
                ) {
                    setPhoneModal({
                        open: true,
                        message: serverErrors.no_hp,
                        detail: getPhoneFormatDetail(
                            normalizeIndonesianPhoneLocal(data.no_hp),
                        ),
                    });
                    return;
                }

                if (
                    serverErrors.password &&
                    !NON_COMPLEXITY_PASSWORD_ERRORS.has(serverErrors.password)
                ) {
                    setPasswordModal({
                        open: true,
                        unmetRules: getUnmetPasswordRules(data.password),
                        backendError: serverErrors.password,
                    });
                    return;
                }

                const firstErrorField = getRequiredFields(data.role).find(
                    ({ key }) => Boolean(serverErrors[key]),
                );
                if (firstErrorField) {
                    focusField(firstErrorField.key);
                }
            },
            onFinish: () => {
                setIsSubmitting(false);
            },
        });
    };

    const getInputClassName = (
        field,
        { bgClass = "bg-surface", withRightIcon = false } = {},
    ) =>
        `w-full min-h-[44px] ${withRightIcon ? "pl-3.5 pr-11" : "px-3.5"} py-2.5 rounded-lg border ${
            errors[field]
                ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                : "border-outline focus:border-sage focus:ring-sage"
        } ${bgClass} text-body-md font-normal text-on-surface placeholder:text-on-surface-muted focus:ring-1 focus:outline-none`;

    return (
        <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
            {incompleteModal.open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="incomplete-popup-title"
                    onClick={() => closeIncompleteModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-surface-card border border-outline rounded-xl p-6 space-y-4 shadow-lg"
                    >
                        <div className="flex items-start gap-3">
                            <span
                                className="material-symbols-outlined text-status-occupied-text text-2xl shrink-0 mt-0.5"
                                aria-hidden="true"
                            >
                                warning
                            </span>
                            <div className="space-y-1.5">
                                <h2
                                    id="incomplete-popup-title"
                                    className="font-display text-headline-md font-semibold tracking-tight text-on-surface"
                                >
                                    DATA BELUM LENGKAP
                                </h2>
                                <p className="font-body text-body-sm font-normal text-on-surface-muted">
                                    Masih ada kolom wajib yang belum diisi.
                                    Mohon lengkapi data berikut terlebih dahulu:
                                </p>
                            </div>
                        </div>

                        <ul className="space-y-2 rounded-lg bg-status-occupied-bg/50 border border-status-occupied-text/20 p-3.5">
                            {incompleteModal.missingFields.map((field) => (
                                <li
                                    key={field.key}
                                    className="flex items-start gap-2 font-body text-body-sm text-status-occupied-text font-medium"
                                >
                                    <span
                                        className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                                        aria-hidden="true"
                                    >
                                        error
                                    </span>
                                    <span>{field.label}</span>
                                </li>
                            ))}
                        </ul>

                        <div className="flex justify-end pt-1">
                            <button
                                type="button"
                                onClick={() => closeIncompleteModal(true)}
                                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage font-headline text-label-lg cursor-pointer"
                            >
                                LENGKAPI DATA
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {phoneModal.open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="phone-popup-title"
                    onClick={() => closePhoneModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-surface-card border border-outline rounded-xl p-6 space-y-4 shadow-lg"
                    >
                        <div className="flex items-start gap-3">
                            <span
                                className="material-symbols-outlined text-status-occupied-text text-2xl shrink-0 mt-0.5"
                                aria-hidden="true"
                            >
                                error
                            </span>
                            <div className="space-y-1.5">
                                <h2
                                    id="phone-popup-title"
                                    className="font-display text-headline-md font-semibold tracking-tight text-on-surface"
                                >
                                    Format Nomor HP Tidak Valid
                                </h2>
                                <p className="font-body text-body-sm font-normal text-on-surface-muted">
                                    {phoneModal.message}
                                </p>
                            </div>
                        </div>

                        {phoneModal.detail && (
                            <div className="rounded-lg bg-status-occupied-bg/50 border border-status-occupied-text/20 p-3.5 font-body text-body-sm text-status-occupied-text font-medium flex items-start gap-2">
                                <span
                                    className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                                    aria-hidden="true"
                                >
                                    close
                                </span>
                                <span>{phoneModal.detail}</span>
                            </div>
                        )}

                        <div className="rounded-lg bg-surface-container/70 border border-outline px-3.5 py-2.5">
                            <p className="font-body text-body-sm text-on-surface-muted">
                                Contoh format nomor valid:{" "}
                                <code className="px-2 py-0.5 rounded bg-surface-card border border-outline font-mono text-body-sm text-on-surface font-semibold">
                                    +62 81234567890
                                </code>
                            </p>
                        </div>

                        <div className="flex justify-end pt-1">
                            <button
                                type="button"
                                onClick={() => closePhoneModal(true)}
                                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage font-headline text-label-lg cursor-pointer"
                            >
                                PERBAIKI NOMOR
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {passwordModal.open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="password-popup-title"
                    onClick={closePasswordModal}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-surface-card border border-outline rounded-xl p-6 space-y-4 shadow-lg"
                    >
                        <div className="flex items-start gap-3">
                            <span
                                className="material-symbols-outlined text-status-occupied-text text-2xl shrink-0 mt-0.5"
                                aria-hidden="true"
                            >
                                error
                            </span>
                            <div className="space-y-1.5">
                                <h2
                                    id="password-popup-title"
                                    className="font-display text-headline-md font-semibold tracking-tight text-on-surface"
                                >
                                    Syarat Kata Sandi Belum Terpenuhi
                                </h2>
                                <p className="font-body text-body-sm font-normal text-on-surface-muted">
                                    Demi keamanan akun O&apos;BIKE Anda, kata
                                    sandi belum memenuhi kriteria berikut:
                                </p>
                            </div>
                        </div>

                        {passwordModal.unmetRules.length > 0 ? (
                            <ul className="space-y-2 rounded-lg bg-status-occupied-bg/50 border border-status-occupied-text/20 p-3.5">
                                {passwordModal.unmetRules.map((ruleLabel) => (
                                    <li
                                        key={ruleLabel}
                                        className="flex items-start gap-2 font-body text-body-sm text-status-occupied-text font-medium"
                                    >
                                        <span
                                            className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                                            aria-hidden="true"
                                        >
                                            close
                                        </span>
                                        <span>{ruleLabel}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            passwordModal.backendError && (
                                <div className="rounded-lg bg-status-occupied-bg/50 border border-status-occupied-text/20 p-3.5 font-body text-body-sm text-status-occupied-text font-medium">
                                    {passwordModal.backendError}
                                </div>
                            )
                        )}

                        <div className="rounded-lg bg-surface-container/70 border border-outline px-3.5 py-2.5">
                            <p className="font-body text-body-sm text-on-surface-muted">
                                Contoh format kata sandi yang valid:{" "}
                                <code className="px-2 py-0.5 rounded bg-surface-card border border-outline font-mono text-body-sm text-on-surface font-semibold">
                                    Obike_2026
                                </code>
                            </p>
                        </div>

                        <div className="flex justify-end pt-1">
                            <button
                                type="button"
                                onClick={closePasswordModal}
                                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage font-headline text-label-lg cursor-pointer"
                            >
                                Mengerti
                            </button>
                        </div>
                    </div>
                </div>
            )}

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
                        aria-label="Navigasi pendaftaran"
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
                <div className="w-full max-w-5xl bg-surface-card border border-outline rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                    <aside className="lg:col-span-5 bg-surface-container p-6 sm:p-8 flex flex-col justify-between gap-6">
                        <div className="space-y-4">
                            <div className="hidden sm:block aspect-[4/3] lg:aspect-[3/4] rounded-xl overflow-hidden border border-outline">
                                <img
                                    src="/images/sepeda_register.jpg"
                                    alt="Sepeda kota bersandar di dinding krem hangat dengan cahaya pagi"
                                    width="382"
                                    height="512"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div className="space-y-2 pt-1">
                                <h1 className="font-display text-headline-md md:text-headline-lg font-semibold tracking-tight text-on-surface-container">
                                    Bergabung Bersama O&apos;BIKE
                                </h1>
                                <p className="font-body text-body-md font-normal text-on-surface-container-muted text-pretty">
                                    Nikmati akses mudah ke ratusan sepeda
                                    terawat dari mitra lokal terpercaya, atau
                                    kelola penyewaan armada Anda secara
                                    transparan dalam satu platform.
                                </p>
                            </div>
                        </div>

                        <div className="hidden lg:flex flex-col gap-2.5 pt-4 border-t border-outline">
                            <div className="flex items-center gap-2.5 text-on-surface-container">
                                <span
                                    className="material-symbols-outlined text-[18px] text-sage-deep"
                                    aria-hidden="true"
                                >
                                    check_circle
                                </span>
                                <span className="font-body text-body-sm">
                                    Verifikasi cepat dan tarif transparan per
                                    jam
                                </span>
                            </div>
                            <div className="flex items-center gap-2.5 text-on-surface-container">
                                <span
                                    className="material-symbols-outlined text-[18px] text-sage-deep"
                                    aria-hidden="true"
                                >
                                    check_circle
                                </span>
                                <span className="font-body text-body-sm">
                                    Dasbor khusus untuk mitra pemilik rental
                                </span>
                            </div>
                        </div>
                    </aside>

                    <section className="lg:col-span-7 bg-surface-card p-6 sm:p-8 lg:p-10 flex flex-col justify-start">
                        {flash?.success && (
                            <div
                                role="status"
                                className="mb-6 px-4 py-3 rounded-xl bg-status-available-bg text-status-available-text border border-sage/30 text-body-md font-medium flex items-start gap-2.5"
                            >
                                <span
                                    className="material-symbols-outlined text-[20px] shrink-0 mt-0.5"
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
                                className="mb-6 px-4 py-3 rounded-xl bg-status-occupied-bg text-status-occupied-text border border-status-occupied-text/20 text-body-md font-medium flex items-start gap-2.5"
                            >
                                <span
                                    className="material-symbols-outlined text-[20px] shrink-0 mt-0.5"
                                    aria-hidden="true"
                                >
                                    error
                                </span>
                                <span>{flash.error}</span>
                            </div>
                        )}

                        <div className="mb-7">
                            <p className="font-body text-label-md font-medium text-on-surface mb-2.5">
                                Daftar sebagai:
                            </p>
                            <div
                                role="tablist"
                                aria-label="Pilih jenis akun"
                                className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-xl bg-surface-container border border-outline overflow-hidden"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={data.role === "penyewa"}
                                    onClick={() => handleRoleChange("penyewa")}
                                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg font-headline text-label-lg transition-colors duration-state-change cursor-pointer ${
                                        data.role === "penyewa"
                                            ? "bg-primary text-on-primary"
                                            : "bg-transparent text-on-surface-container-muted hover:text-on-surface"
                                    }`}
                                >
                                    Penyewa Sepeda
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={data.role === "mitra"}
                                    onClick={() => handleRoleChange("mitra")}
                                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg font-headline text-label-lg transition-colors duration-state-change cursor-pointer ${
                                        data.role === "mitra"
                                            ? "bg-primary text-on-primary"
                                            : "bg-transparent text-on-surface-container-muted hover:text-on-surface"
                                    }`}
                                >
                                    Mitra Pemilik Rental
                                </button>
                            </div>
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            noValidate
                            className="space-y-5"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5 sm:col-span-2">
                                    <span className="font-body text-label-md text-on-surface font-medium">
                                        Nama Lengkap
                                    </span>
                                    <input
                                        ref={(el) => {
                                            inputRefs.current.name = el;
                                        }}
                                        type="text"
                                        autoComplete="name"
                                        aria-invalid={Boolean(errors.name)}
                                        value={data.name}
                                        onChange={(e) =>
                                            handleFieldChange(
                                                "name",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Nadia Kusuma"
                                        className={getInputClassName("name")}
                                    />
                                    {errors.name && (
                                        <span className="text-xs text-status-occupied-text font-medium">
                                            {errors.name}
                                        </span>
                                    )}
                                </label>

                                <label className="flex flex-col gap-1.5">
                                    <span className="font-body text-label-md text-on-surface font-medium">
                                        Alamat Email
                                    </span>
                                    <input
                                        ref={(el) => {
                                            inputRefs.current.email = el;
                                        }}
                                        type="email"
                                        inputMode="email"
                                        autoComplete="email"
                                        aria-invalid={Boolean(errors.email)}
                                        value={data.email}
                                        onChange={(e) =>
                                            handleFieldChange(
                                                "email",
                                                e.target.value,
                                            )
                                        }
                                        placeholder="nadia@email.com"
                                        className={getInputClassName("email")}
                                    />
                                    {errors.email && (
                                        <span className="text-xs text-status-occupied-text font-medium">
                                            {errors.email}
                                        </span>
                                    )}
                                </label>

                                <label className="flex flex-col gap-1.5">
                                    <span className="font-body text-label-md text-on-surface font-medium">
                                        Nomor HP / WhatsApp
                                    </span>
                                    <div
                                        className={`flex items-stretch w-full min-h-[44px] rounded-lg border overflow-hidden transition-colors focus-within:ring-1 ${
                                            errors.no_hp
                                                ? "border-status-occupied-text focus-within:border-status-occupied-text focus-within:ring-status-occupied-text"
                                                : "border-outline focus-within:border-sage focus-within:ring-sage"
                                        } bg-surface`}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="inline-flex items-center px-3 bg-surface-container/80 border-r border-outline font-body text-body-md font-semibold text-on-surface-container select-none shrink-0"
                                        >
                                            +62
                                        </span>
                                        <input
                                            ref={(el) => {
                                                inputRefs.current.no_hp = el;
                                            }}
                                            type="tel"
                                            inputMode="numeric"
                                            autoComplete="tel-national"
                                            aria-invalid={Boolean(errors.no_hp)}
                                            value={data.no_hp}
                                            onChange={(e) =>
                                                handlePhoneChange(
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="81234567890"
                                            className="w-full min-w-0 px-3 py-2.5 border-0 bg-transparent text-body-md font-normal text-on-surface placeholder:text-on-surface-muted focus:ring-0 focus:outline-none"
                                        />
                                    </div>
                                    {errors.no_hp && (
                                        <span className="text-xs text-status-occupied-text font-medium">
                                            {errors.no_hp}
                                        </span>
                                    )}
                                </label>

                                <label className="flex flex-col gap-1.5">
                                    <span className="font-body text-label-md text-on-surface font-medium">
                                        Kata Sandi
                                    </span>
                                    <div className="relative">
                                        <input
                                            ref={(el) => {
                                                inputRefs.current.password = el;
                                            }}
                                            type={
                                                showPassword
                                                    ? "text"
                                                    : "password"
                                            }
                                            autoComplete="new-password"
                                            aria-invalid={Boolean(
                                                errors.password,
                                            )}
                                            value={data.password}
                                            onChange={(e) =>
                                                handleFieldChange(
                                                    "password",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Minimal 8 karakter"
                                            className={getInputClassName(
                                                "password",
                                                { withRightIcon: true },
                                            )}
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
                                </label>

                                <label className="flex flex-col gap-1.5">
                                    <span className="font-body text-label-md text-on-surface font-medium">
                                        Konfirmasi Kata Sandi
                                    </span>
                                    <div className="relative">
                                        <input
                                            ref={(el) => {
                                                inputRefs.current.password_confirmation =
                                                    el;
                                            }}
                                            type={
                                                showPasswordConfirmation
                                                    ? "text"
                                                    : "password"
                                            }
                                            autoComplete="new-password"
                                            aria-invalid={Boolean(
                                                errors.password_confirmation,
                                            )}
                                            value={data.password_confirmation}
                                            onChange={(e) =>
                                                handleFieldChange(
                                                    "password_confirmation",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Ulangi kata sandi"
                                            className={getInputClassName(
                                                "password_confirmation",
                                                { withRightIcon: true },
                                            )}
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setShowPasswordConfirmation(
                                                    (prev) => !prev,
                                                )
                                            }
                                            aria-label={
                                                showPasswordConfirmation
                                                    ? "Sembunyikan konfirmasi kata sandi"
                                                    : "Tampilkan konfirmasi kata sandi"
                                            }
                                            className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                                        >
                                            <span
                                                className="material-symbols-outlined text-[20px]"
                                                aria-hidden="true"
                                            >
                                                {showPasswordConfirmation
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

                            {data.role === "mitra" && (
                                <div className="rounded-xl bg-surface-container/60 border border-outline p-4 sm:p-5 space-y-4">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="material-symbols-outlined text-[18px] text-sage-deep"
                                            aria-hidden="true"
                                        >
                                            storefront
                                        </span>
                                        <span className="font-title text-title-md text-on-surface">
                                            Informasi Usaha Rental
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <label className="flex flex-col gap-1.5">
                                            <span className="font-body text-label-md text-on-surface font-medium">
                                                Nama Usaha Rental
                                            </span>
                                            <input
                                                ref={(el) => {
                                                    inputRefs.current.nama_rental =
                                                        el;
                                                }}
                                                type="text"
                                                aria-invalid={Boolean(
                                                    errors.nama_rental,
                                                )}
                                                value={data.nama_rental}
                                                onChange={(e) =>
                                                    handleFieldChange(
                                                        "nama_rental",
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Contoh: Dago Bike Rental"
                                                className={getInputClassName(
                                                    "nama_rental",
                                                    {
                                                        bgClass:
                                                            "bg-surface-card",
                                                    },
                                                )}
                                            />
                                            {errors.nama_rental && (
                                                <span className="text-xs text-status-occupied-text font-medium">
                                                    {errors.nama_rental}
                                                </span>
                                            )}
                                        </label>
                                        <label className="flex flex-col gap-1.5">
                                            <span className="font-body text-label-md text-on-surface font-medium">
                                                Alamat Lokasi Pengambilan
                                            </span>
                                            <input
                                                ref={(el) => {
                                                    inputRefs.current.alamat_lokasi =
                                                        el;
                                                }}
                                                type="text"
                                                aria-invalid={Boolean(
                                                    errors.alamat_lokasi,
                                                )}
                                                value={data.alamat_lokasi}
                                                onChange={(e) =>
                                                    handleFieldChange(
                                                        "alamat_lokasi",
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Jl. Ir. H. Juanda No. 48, Bandung"
                                                className={getInputClassName(
                                                    "alamat_lokasi",
                                                    {
                                                        bgClass:
                                                            "bg-surface-card",
                                                    },
                                                )}
                                            />
                                            {errors.alamat_lokasi && (
                                                <span className="text-xs text-status-occupied-text font-medium">
                                                    {errors.alamat_lokasi}
                                                </span>
                                            )}
                                        </label>
                                    </div>
                                </div>
                            )}

                            <div className="pt-2">
                                <button
                                    type="submit"
                                    disabled={isBusy}
                                    className="w-full min-h-[48px] px-7 py-3 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change cursor-pointer"
                                >
                                    <span className="font-headline text-label-lg">
                                        {isBusy
                                            ? "Memproses..."
                                            : "DAFTAR SEKARANG"}
                                    </span>
                                </button>
                            </div>
                        </form>

                        <p className="mt-6 text-center font-body text-body-md text-on-surface-muted">
                            Sudah punya akun?{" "}
                            <Link
                                href="/login"
                                className="font-semibold text-sage-deep hover:underline"
                            >
                                Masuk di sini
                            </Link>
                        </p>
                    </section>
                </div>
            </main>
        </div>
    );
}
