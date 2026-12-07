import React, { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { router } from "@inertiajs/react";
import {
    DEFAULT_MAP_CENTER,
    buildGoogleMapsDirectionUrl,
    createObikePinIcon,
} from "./leafletHelper";

const formatRupiah = (amount) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(amount || 0));

export default function CatalogFleetMap({
    sepedas = [],
    isPreviewMode = false,
    currentUser = null,
}) {
    const mapContainerRef = useRef(null);

    const pinnedBikes = useMemo(() => {
        return (sepedas || [])
            .map((bike) => {
                const lat =
                    bike.latitude !== null && bike.latitude !== undefined
                        ? Number(bike.latitude)
                        : bike.mitra?.latitude !== null &&
                            bike.mitra?.latitude !== undefined
                          ? Number(bike.mitra.latitude)
                          : null;
                const lng =
                    bike.longitude !== null && bike.longitude !== undefined
                        ? Number(bike.longitude)
                        : bike.mitra?.longitude !== null &&
                            bike.mitra?.longitude !== undefined
                          ? Number(bike.mitra.longitude)
                          : null;

                if (
                    lat === null ||
                    lng === null ||
                    Number.isNaN(lat) ||
                    Number.isNaN(lng)
                ) {
                    return null;
                }

                return { ...bike, _lat: lat, _lng: lng };
            })
            .filter(Boolean);
    }, [sepedas]);

    useEffect(() => {
        if (!mapContainerRef.current) return undefined;

        const map = L.map(mapContainerRef.current, {
            center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
            zoom: 13,
            scrollWheelZoom: false,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
        }).addTo(map);

        const bounds = [];

        pinnedBikes.forEach((bike) => {
            bounds.push([bike._lat, bike._lng]);
            const variant = bike.is_available ? "primary" : "occupied";
            const marker = L.marker([bike._lat, bike._lng], {
                icon: createObikePinIcon(variant),
            }).addTo(map);

            const container = document.createElement("div");
            container.style.fontFamily = "Inter, sans-serif";
            container.style.minWidth = "190px";
            container.style.lineHeight = "1.4";

            const statusBadge = bike.is_available
                ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:#E5EFE2;color:#2E4A29;">Tersedia</span>`
                : `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:#FDECEC;color:#991B1B;">${bike.status_label || "Tidak Tersedia"}</span>`;

            const mapsUrl = buildGoogleMapsDirectionUrl(bike._lat, bike._lng);
            const isOwnBike =
                currentUser?.role === "mitra" &&
                Number(bike.mitra_id) === Number(currentUser?.id);

            const primaryActionHtml = isOwnBike
                ? `<button type="button" data-manage-bike="true" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid #54634C;background:#EFE6D8;color:#54634C;font-size:11px;font-weight:600;cursor:pointer;">Unit Anda &bull; Kelola</button>`
                : isPreviewMode
                  ? `<button type="button" data-detail-id="${bike.id}" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid #E2DBD0;background:#EFE6D8;color:#1C1C1B;font-size:11px;font-weight:600;cursor:pointer;">Lihat Detail Unit</button>`
                  : bike.is_available
                    ? `<button type="button" data-book-id="${bike.id}" style="flex:1;padding:6px 10px;border-radius:8px;border:none;background:#54634C;color:#FAF8F5;font-size:11px;font-weight:600;cursor:pointer;">Sewa Unit</button>`
                    : `<button type="button" data-detail-id="${bike.id}" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid #E2DBD0;background:#EFE6D8;color:#1C1C1B;font-size:11px;font-weight:600;cursor:pointer;">Lihat Detail Unit</button>`;

            container.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
                    <span style="font-size:10px;font-weight:600;color:#54634C;text-transform:uppercase;">${bike.jenis || "Sepeda"}</span>
                    ${statusBadge}
                </div>
                <div style="font-weight:700;color:#1C1C1B;font-size:13px;">${bike.nama_sepeda}</div>
                <div style="font-size:11px;color:#5C5C59;margin-top:2px;">${bike.lokasi_parkir || bike.lokasi_rental || "Titik Pengambilan"}</div>
                <div style="font-weight:700;color:#54634C;font-size:13px;margin-top:6px;">${formatRupiah(bike.tarif_per_jam)} <span style="font-weight:400;color:#5C5C59;font-size:11px;">/ jam</span></div>
                <div style="display:flex;gap:6px;margin-top:8px;">
                    ${primaryActionHtml}
                    <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="padding:6px 10px;border-radius:8px;border:1px solid #E2DBD0;background:#FAF8F5;color:#1C1C1B;font-size:11px;font-weight:600;text-decoration:none;">Rute</a>
                </div>
            `;

            const bookBtn = container.querySelector("[data-book-id]");
            if (bookBtn) {
                bookBtn.addEventListener("click", () => {
                    router.visit(`/booking/create?sepeda_id=${bike.id}`);
                });
            }

            const detailBtn = container.querySelector("[data-detail-id]");
            if (detailBtn) {
                detailBtn.addEventListener("click", () => {
                    router.visit(`/katalog/${bike.id}`);
                });
            }

            const manageBtn = container.querySelector("[data-manage-bike]");
            if (manageBtn) {
                manageBtn.addEventListener("click", () => {
                    router.visit("/mitra/dashboard");
                });
            }

            marker.bindPopup(container);
        });

        if (bounds.length === 1) {
            map.setView(bounds[0], 15);
        } else if (bounds.length > 1) {
            map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
        }

        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 160);

        return () => {
            clearTimeout(timer);
            map.remove();
        };
    }, [pinnedBikes, isPreviewMode, currentUser]);

    return (
        <div className="bg-surface-card border border-outline rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="font-display text-lg font-semibold text-on-surface">
                        Peta Persebaran Armada O&apos;BIKE
                    </h2>
                    <p className="text-xs text-on-surface-muted">
                        Menampilkan {pinnedBikes.length} unit sepeda yang
                        memiliki koordinat titik pengambilan aktif. Klik pin
                        untuk memesan langsung.
                    </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium text-on-surface-muted">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
                        Tersedia
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#9A3412] inline-block" />
                        Sedang Disewa / Tidak Tersedia
                    </span>
                </div>
            </div>

            <div
                ref={mapContainerRef}
                className="w-full h-80 sm:h-96 rounded-xl border border-outline overflow-hidden z-0 bg-surface-container"
            />
        </div>
    );
}
