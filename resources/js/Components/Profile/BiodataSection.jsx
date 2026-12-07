import React from "react";
import { useForm } from "@inertiajs/react";
import LocationPickerMap from "../Maps/LocationPickerMap";

const normalizeLocalPhone = (raw) => {
    let digits = String(raw ?? "").replace(/\D/g, "");
    digits = digits.replace(/^0+/, "");
    while (digits.startsWith("62")) {
        digits = digits.slice(2).replace(/^0+/, "");
    }
    return digits;
};

export default function BiodataSection({ user }) {
    const isMitra = user?.role === "mitra";

    const { data, setData, patch, processing, errors, clearErrors, transform } =
        useForm({
            name: user?.name || "",
            no_hp: normalizeLocalPhone(user?.no_hp || ""),
            nama_rental: user?.nama_rental || "",
            alamat_lokasi: user?.alamat_lokasi || "",
            alamat_mitra: user?.alamat_mitra || user?.alamat_lokasi || "",
            latitude: user?.latitude ?? "",
            longitude: user?.longitude ?? "",
        });

    const handleSubmit = (e) => {
        e.preventDefault();

        transform((formData) => ({
            ...formData,
            no_hp: formData.no_hp
                ? `+62${normalizeLocalPhone(formData.no_hp)}`
                : "",
        }));

        patch("/profile", {
            preserveScroll: true,
        });
    };

    return (
        <section className="bg-surface-card border border-outline rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
                <h2 className="font-display text-headline-md font-semibold tracking-tight text-on-surface">
                    Biodata &amp; Informasi Akun
                </h2>
                <p className="text-body-sm text-on-surface-muted">
                    Perbarui nama lengkap dan nomor kontak aktif yang digunakan
                    saat koordinasi penyewaan.
                </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5 sm:col-span-2">
                        <span className="text-label-md font-medium text-on-surface">
                            Nama Lengkap
                        </span>
                        <input
                            type="text"
                            value={data.name}
                            aria-invalid={Boolean(errors.name)}
                            onChange={(e) => {
                                setData("name", e.target.value);
                                clearErrors("name");
                            }}
                            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border ${
                                errors.name
                                    ? "border-status-occupied-text focus:border-status-occupied-text focus:ring-status-occupied-text"
                                    : "border-outline focus:border-sage focus:ring-sage"
                            } bg-surface text-body-md font-normal text-on-surface focus:ring-1 focus:outline-none`}
                        />
                        {errors.name && (
                            <span className="text-xs text-status-occupied-text font-medium">
                                {errors.name}
                            </span>
                        )}
                    </label>

                    <label className="flex flex-col gap-1.5">
                        <span className="text-label-md font-medium text-on-surface">
                            Alamat Email
                        </span>
                        <input
                            type="email"
                            value={user?.email || ""}
                            disabled
                            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-outline bg-surface-container/50 text-body-md text-on-surface-container-muted cursor-not-allowed"
                        />
                        <span className="text-xs text-on-surface-muted">
                            Email digunakan sebagai identitas login akun Anda.
                        </span>
                    </label>

                    <label className="flex flex-col gap-1.5">
                        <span className="text-label-md font-medium text-on-surface">
                            Nomor HP / WhatsApp
                        </span>
                        <div
                            className={`flex items-stretch w-full min-h-[44px] rounded-lg border overflow-hidden focus-within:ring-1 ${
                                errors.no_hp
                                    ? "border-status-occupied-text focus-within:border-status-occupied-text focus-within:ring-status-occupied-text"
                                    : "border-outline focus-within:border-sage focus-within:ring-sage"
                            } bg-surface`}
                        >
                            <span
                                aria-hidden="true"
                                className="inline-flex items-center px-3 bg-surface-container/80 border-r border-outline text-body-md font-semibold text-on-surface-container select-none shrink-0"
                            >
                                +62
                            </span>
                            <input
                                type="tel"
                                inputMode="numeric"
                                value={data.no_hp}
                                aria-invalid={Boolean(errors.no_hp)}
                                onChange={(e) => {
                                    setData(
                                        "no_hp",
                                        normalizeLocalPhone(e.target.value),
                                    );
                                    clearErrors("no_hp");
                                }}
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
                </div>

                {isMitra && (
                    <div className="rounded-xl bg-surface-container/60 border border-outline p-4 sm:p-5 space-y-5">
                        <div className="space-y-1">
                            <p className="font-title text-title-md text-on-surface">
                                Alamat &amp; Titik Lokasi Utama Mitra
                            </p>
                            <p className="text-xs text-on-surface-muted">
                                Titik lokasi utama ini akan otomatis menjadi
                                lokasi bawaan saat Anda menambahkan unit sepeda
                                baru.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="flex flex-col gap-1.5">
                                <span className="text-label-md font-medium text-on-surface">
                                    Nama Usaha Rental
                                </span>
                                <input
                                    type="text"
                                    value={data.nama_rental}
                                    aria-invalid={Boolean(errors.nama_rental)}
                                    onChange={(e) => {
                                        setData("nama_rental", e.target.value);
                                        clearErrors("nama_rental");
                                    }}
                                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-outline bg-surface-card text-body-md text-on-surface focus:border-sage focus:ring-1 focus:ring-sage focus:outline-none"
                                />
                                {errors.nama_rental && (
                                    <span className="text-xs text-status-occupied-text font-medium">
                                        {errors.nama_rental}
                                    </span>
                                )}
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-label-md font-medium text-on-surface">
                                    Nama Lokasi / Area Utama
                                </span>
                                <input
                                    type="text"
                                    value={data.alamat_lokasi}
                                    aria-invalid={Boolean(errors.alamat_lokasi)}
                                    onChange={(e) => {
                                        setData(
                                            "alamat_lokasi",
                                            e.target.value,
                                        );
                                        clearErrors("alamat_lokasi");
                                    }}
                                    placeholder="Contoh: Gerbang Utama Kampus / Jl. Bathin Alam"
                                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-outline bg-surface-card text-body-md text-on-surface focus:border-sage focus:ring-1 focus:ring-sage focus:outline-none"
                                />
                                {errors.alamat_lokasi && (
                                    <span className="text-xs text-status-occupied-text font-medium">
                                        {errors.alamat_lokasi}
                                    </span>
                                )}
                            </label>
                            <label className="flex flex-col gap-1.5 sm:col-span-2">
                                <span className="text-label-md font-medium text-on-surface">
                                    Alamat Lengkap Garasi / Toko Mitra
                                </span>
                                <textarea
                                    rows={2}
                                    value={data.alamat_mitra}
                                    onChange={(e) =>
                                        setData("alamat_mitra", e.target.value)
                                    }
                                    placeholder="Masukkan alamat lengkap beserta patokan tempat pengambilan sepeda..."
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline bg-surface-card text-body-md text-on-surface focus:border-sage focus:ring-1 focus:ring-sage focus:outline-none"
                                />
                            </label>
                        </div>

                        <LocationPickerMap
                            latitude={data.latitude}
                            longitude={data.longitude}
                            label="Pin Lokasi Utama Mitra (GPS / Geser Pin)"
                            onChange={({ latitude, longitude, alamat }) => {
                                setData((prev) => ({
                                    ...prev,
                                    latitude,
                                    longitude,
                                    alamat_mitra:
                                        alamat && !prev.alamat_mitra
                                            ? alamat
                                            : alamat || prev.alamat_mitra,
                                }));
                            }}
                        />
                    </div>
                )}

                <div className="flex justify-end pt-1">
                    <button
                        type="submit"
                        disabled={processing}
                        className="min-h-[44px] px-6 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed font-headline text-label-lg transition-colors cursor-pointer"
                    >
                        {processing ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                </div>
            </form>
        </section>
    );
}
