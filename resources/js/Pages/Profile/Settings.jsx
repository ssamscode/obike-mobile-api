import React, { useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import { RoundAvatar } from "../../Components/UserAvatarMenu";
import AppNavbar from "../../Components/AppNavbar";
import AvatarSection from "../../Components/Profile/AvatarSection";
import BiodataSection from "../../Components/Profile/BiodataSection";
import SecuritySection from "../../Components/Profile/SecuritySection";
import RentalHistorySection from "../../Components/Profile/RentalHistorySection";

const TABS = [
    { id: "avatar", label: "Foto Profil", icon: "photo_camera" },
    { id: "biodata", label: "Biodata & Akun", icon: "badge" },
    { id: "security", label: "Keamanan Akun", icon: "lock" },
    { id: "history", label: "Riwayat Sewa", icon: "history" },
];

export default function ProfileSettings({
    recentBookings = [],
    bookingStats = { total: 0, menunggu_pembayaran: 0, selesai: 0 },
}) {
    const { auth, flash } = usePage().props;
    const user = auth?.user;
    const [activeTab, setActiveTab] = useState("avatar");
    const [loggingOut, setLoggingOut] = useState(false);

    const roleLabel =
        user?.role === "mitra"
            ? "Mitra Pemilik Rental"
            : user?.role === "admin"
              ? "Admin O'BIKE"
              : "Penyewa Sepeda";

    const handleLogout = () => {
        setLoggingOut(true);
        router.post(
            "/logout",
            {},
            {
                onFinish: () => setLoggingOut(false),
            },
        );
    };

    return (
        <>
            <Head title="Pengaturan Profil | O'BIKE" />

            <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
                <AppNavbar />

                <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6">
                    <div className="space-y-1">
                        <h1 className="font-display text-display-lg-mobile md:text-headline-lg font-semibold tracking-tight text-on-surface">
                            Pengaturan Profil
                        </h1>
                        <p className="text-body-md text-on-surface-muted">
                            Kelola foto profil, biodata akun, keamanan kata
                            sandi, dan riwayat penyewaan Anda di satu tempat.
                        </p>
                    </div>

                    {flash?.success && (
                        <div
                            role="status"
                            className="px-4 py-3.5 rounded-xl bg-status-available-bg text-status-available-text border border-sage/30 text-body-md font-medium flex items-start gap-2.5"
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
                            className="px-4 py-3.5 rounded-xl bg-status-occupied-bg text-status-occupied-text border border-status-occupied-text/20 text-body-md font-medium flex items-start gap-2.5"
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

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                        {/* Sidebar Ringkasan & Navigasi Tab */}
                        <aside className="lg:col-span-4 space-y-4">
                            <div className="bg-surface-card border border-outline rounded-xl p-5 flex items-center gap-3.5">
                                <RoundAvatar
                                    src={user?.avatar_url}
                                    name={user?.name}
                                    sizeClass="w-14 h-14 text-base"
                                />
                                <div className="min-w-0">
                                    <p className="font-title text-title-md text-on-surface truncate">
                                        {user?.name}
                                    </p>
                                    <p className="text-xs text-on-surface-muted truncate">
                                        {user?.email}
                                    </p>
                                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-container text-[11px] font-semibold">
                                        {roleLabel}
                                    </span>
                                </div>
                            </div>

                            <nav
                                aria-label="Menu pengaturan profil"
                                role="tablist"
                                className="bg-surface-card border border-outline rounded-xl p-2 flex lg:flex-col gap-1 overflow-x-auto"
                            >
                                {TABS.map((tab) => {
                                    const active = activeTab === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`min-h-[44px] px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 font-headline text-label-md transition-colors whitespace-nowrap cursor-pointer ${
                                                active
                                                    ? "bg-primary text-on-primary"
                                                    : "text-on-surface-muted hover:bg-surface-container hover:text-on-surface"
                                            }`}
                                        >
                                            <span
                                                className="material-symbols-outlined text-[20px]"
                                                aria-hidden="true"
                                            >
                                                {tab.icon}
                                            </span>
                                            <span>{tab.label}</span>
                                        </button>
                                    );
                                })}
                            </nav>

                            <div className="bg-surface-card border border-outline rounded-xl p-3 flex flex-col gap-2">
                                {user && (
                                    <Link
                                        href={`/${user.role}/dashboard`}
                                        className="min-h-[42px] px-3.5 py-2 rounded-lg text-body-sm font-medium text-on-surface hover:bg-surface-container inline-flex items-center gap-2 transition-colors"
                                    >
                                        <span
                                            className="material-symbols-outlined text-[18px] text-primary"
                                            aria-hidden="true"
                                        >
                                            dashboard
                                        </span>
                                        Kembali ke Dashboard
                                    </Link>
                                )}
                                <button
                                    type="button"
                                    disabled={loggingOut}
                                    onClick={handleLogout}
                                    className="min-h-[42px] px-3.5 py-2 rounded-lg text-body-sm font-medium text-status-occupied-text hover:bg-status-occupied-bg/50 disabled:opacity-50 inline-flex items-center gap-2 transition-colors cursor-pointer"
                                >
                                    <span
                                        className="material-symbols-outlined text-[18px]"
                                        aria-hidden="true"
                                    >
                                        logout
                                    </span>
                                    {loggingOut ? "Keluar..." : "Keluar Akun"}
                                </button>
                            </div>
                        </aside>

                        {/* Konten Tab Aktif */}
                        <div className="lg:col-span-8">
                            {activeTab === "avatar" && (
                                <AvatarSection user={user} />
                            )}
                            {activeTab === "biodata" && (
                                <BiodataSection user={user} />
                            )}
                            {activeTab === "security" && (
                                <SecuritySection user={user} />
                            )}
                            {activeTab === "history" && (
                                <RentalHistorySection
                                    recentBookings={recentBookings}
                                    bookingStats={bookingStats}
                                />
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </>
    );
}
