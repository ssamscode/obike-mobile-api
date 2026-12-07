import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
    buildGoogleMapsDirectionUrl,
    createObikePinIcon,
} from "./leafletHelper";

export default function LocationViewerMap({
    latitude = null,
    longitude = null,
    lokasiParkir = "",
    mitraName = "",
    alamatLengkap = "",
    ctaLabel = "Buka Rute di Google Maps",
    heightClass = "h-56 sm:h-64",
}) {
    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const [copied, setCopied] = useState(false);

    const hasCoords =
        latitude !== null &&
        latitude !== undefined &&
        latitude !== "" &&
        longitude !== null &&
        longitude !== undefined &&
        longitude !== "" &&
        !Number.isNaN(Number(latitude)) &&
        !Number.isNaN(Number(longitude));

    const directionsUrl = hasCoords
        ? buildGoogleMapsDirectionUrl(latitude, longitude)
        : null;

    useEffect(() => {
        if (!hasCoords || !mapContainerRef.current) {
            return undefined;
        }

        const lat = Number(latitude);
        const lng = Number(longitude);

        const map = L.map(mapContainerRef.current, {
            center: [lat, lng],
            zoom: 16,
            scrollWheelZoom: false,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
        }).addTo(map);

        const safeTitle = (lokasiParkir || "Titik Pengambilan Sepeda").replace(
            /</g,
            "&lt;",
        );
        const safeMitra = (mitraName || "").replace(/</g, "&lt;");
        const safeAddr = (alamatLengkap || "").replace(/</g, "&lt;");

        const popupHtml = `
            <div style="font-family:Inter,sans-serif;min-width:170px;line-height:1.4;">
                <div style="font-weight:700;color:#1C1C1B;font-size:13px;">${safeTitle}</div>
                ${
                    safeMitra
                        ? `<div style="color:#54634C;font-size:11px;font-weight:600;margin-top:2px;">${safeMitra}</div>`
                        : ""
                }
                ${
                    safeAddr
                        ? `<div style="color:#5C5C59;font-size:11px;margin-top:4px;">${safeAddr}</div>`
                        : ""
                }
            </div>
        `;

        const marker = L.marker([lat, lng], {
            icon: createObikePinIcon("primary"),
        }).addTo(map);

        marker.bindPopup(popupHtml);

        mapInstanceRef.current = map;

        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 160);

        return () => {
            clearTimeout(timer);
            map.remove();
            mapInstanceRef.current = null;
        };
    }, [hasCoords, latitude, longitude, lokasiParkir, mitraName, alamatLengkap]);

    const handleCopy = async () => {
        const textToCopy = hasCoords
            ? `${lokasiParkir ? `${lokasiParkir} - ` : ""}${
                  alamatLengkap ? `${alamatLengkap} ` : ""
              }(${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)})`
            : `${lokasiParkir}${alamatLengkap ? ` - ${alamatLengkap}` : ""}`;

        try {
            await navigator.clipboard.writeText(textToCopy.trim());
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Ignore clipboard errors in unsupported contexts
        }
    };

    if (!hasCoords) {
        return (
            <div className="rounded-xl border border-outline bg-surface p-4 space-y-2.5">
                <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5">
                        location_on
                    </span>
                    <div className="space-y-1 text-sm">
                        <p className="font-semibold text-on-surface">
                            {lokasiParkir || "Titik Pengambilan Mitra"}
                        </p>
                        {mitraName && (
                            <p className="text-xs font-medium text-primary">
                                {mitraName}
                            </p>
                        )}
                        {alamatLengkap && (
                            <p className="text-xs text-on-surface-muted leading-relaxed">
                                {alamatLengkap}
                            </p>
                        )}
                        <p className="text-[11px] text-on-surface-muted italic pt-1">
                            Pin koordinat GPS belum diatur oleh mitra untuk unit
                            ini.
                        </p>
                    </div>
                </div>
                {(lokasiParkir || alamatLengkap) && (
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline bg-surface-card hover:bg-surface-container text-xs font-semibold text-on-surface cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[15px]">
                            {copied ? "check" : "content_copy"}
                        </span>
                        <span>{copied ? "Alamat Disalin" : "Salin Alamat"}</span>
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div
                ref={mapContainerRef}
                className={`w-full ${heightClass} rounded-xl border border-outline overflow-hidden z-0 bg-surface-container`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-on-surface-muted">
                    <p className="font-semibold text-on-surface">
                        {lokasiParkir || "Titik Pengambilan Sepeda"}
                    </p>
                    {alamatLengkap && (
                        <p className="mt-0.5 leading-relaxed">{alamatLengkap}</p>
                    )}
                    <p className="font-mono text-[11px] mt-1 tabular-nums">
                        {Number(latitude).toFixed(6)},{" "}
                        {Number(longitude).toFixed(6)}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-sage-hover text-on-primary text-xs font-semibold transition-colors shadow-sm"
                    >
                        <span className="material-symbols-outlined text-[17px]">
                            directions
                        </span>
                        <span>{ctaLabel}</span>
                    </a>

                    <button
                        type="button"
                        onClick={handleCopy}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-outline bg-surface-card hover:bg-surface-container text-xs font-semibold text-on-surface transition-colors cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[16px]">
                            {copied ? "check" : "content_copy"}
                        </span>
                        <span>
                            {copied ? "Tersalin!" : "Salin Koordinat / Alamat"}
                        </span>
                    </button>
                </div>
            </div>
        </div>
    );
}
