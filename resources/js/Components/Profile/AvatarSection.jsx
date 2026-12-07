import React, { useEffect, useRef, useState } from "react";
import { router, useForm } from "@inertiajs/react";
import { RoundAvatar } from "../UserAvatarMenu";

export default function AvatarSection({ user }) {
    const fileInputRef = useRef(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm({
            avatar: null,
        });

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const handleFileChange = (e) => {
        const file = e.target.files?.[0] || null;
        clearErrors("avatar");
        setData("avatar", file);

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(file ? URL.createObjectURL(file) : null);
    };

    const handleUploadSubmit = (e) => {
        e.preventDefault();
        if (!data.avatar) return;

        post("/profile/avatar", {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                if (previewUrl) {
                    URL.revokeObjectURL(previewUrl);
                    setPreviewUrl(null);
                }
                reset("avatar");
                if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                }
            },
        });
    };

    const handleDelete = () => {
        setDeleting(true);
        router.delete("/profile/avatar", {
            preserveScroll: true,
            onFinish: () => setDeleting(false),
        });
    };

    return (
        <section className="bg-surface-card border border-outline rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
                <h2 className="font-display text-headline-md font-semibold tracking-tight text-on-surface">
                    Foto Profil
                </h2>
                <p className="text-body-sm text-on-surface-muted">
                    Foto profil tampil pada navigasi akun dan identitas Anda di
                    O&apos;BIKE. Format yang didukung: JPG, PNG, atau WEBP
                    (maksimal 2 MB).
                </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                <RoundAvatar
                    src={previewUrl || user?.avatar_url}
                    name={user?.name}
                    sizeClass="w-24 h-24 text-2xl"
                />

                <form
                    onSubmit={handleUploadSubmit}
                    className="flex-1 space-y-4"
                >
                    <label className="flex flex-col gap-1.5">
                        <span className="text-label-md font-medium text-on-surface">
                            Pilih File Foto Baru
                        </span>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleFileChange}
                            className="block w-full text-body-sm text-on-surface-muted file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-outline file:bg-surface-container file:text-on-surface-container file:font-medium hover:file:bg-surface-divider cursor-pointer"
                        />
                        {errors.avatar && (
                            <span className="text-xs text-status-occupied-text font-medium">
                                {errors.avatar}
                            </span>
                        )}
                    </label>

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="submit"
                            disabled={!data.avatar || processing}
                            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-sage-hover disabled:opacity-50 disabled:cursor-not-allowed font-headline text-label-lg transition-colors cursor-pointer"
                        >
                            {processing
                                ? "Mengunggah..."
                                : user?.avatar_url
                                  ? "Ganti Foto Profil"
                                  : "Unggah Foto Profil"}
                        </button>

                        {user?.avatar_url && (
                            <button
                                type="button"
                                disabled={deleting || processing}
                                onClick={handleDelete}
                                className="min-h-[44px] px-4 py-2.5 rounded-lg border border-outline bg-surface text-status-occupied-text hover:bg-status-occupied-bg/50 disabled:opacity-50 font-headline text-label-md transition-colors cursor-pointer"
                            >
                                {deleting ? "Menghapus..." : "Hapus Foto"}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </section>
    );
}
