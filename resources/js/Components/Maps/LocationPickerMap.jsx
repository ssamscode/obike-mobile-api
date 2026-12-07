import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
    DEFAULT_MAP_CENTER,
    createObikePinIcon,
} from "./leafletHelper";

export default function LocationPickerMap({
    latitude = null,
    longitude = null,
    onChange,
    heightClass = "h-64 sm:h-72",
    label = "Tentukan Titik Lokasi di Peta",
}) {
    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerRef = useRef(null);

    const hasCoords =
        latitude !== null &&
        latitude !== undefined &&
        latitude !== "" &&
        longitude !== null &&
        longitude !== undefined &&
        longitude !== "" &&
        !Number.isNaN(Number(latitude)) &&
        !Number.isNaN(Number(longitude));

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [gpsLoading, setGpsLoading] = useState(false);
    const [reverseLoading, setReverseLoading] = useState(false);
    const [notice, setNotice] = useState({ type: "", message: "" });

    const emitLocation = (lat, lng, alamat = undefined) => {
        const roundedLat = Number(Number(lat).toFixed(7));
        const roundedLng = Number(Number(lng).toFixed(7));
        if (onChange) {
            onChange({
                latitude: roundedLat,
                longitude: roundedLng,
                ...(alamat !== undefined ? { alamat } : {}),
            });
        }
    };

    const reverseGeocode = async (lat, lng) => {
        setReverseLoading(true);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
                    lat,
                )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`,
                {
                    headers: {
                        Accept: "application/json",
                    },
                },
            );
            if (!response.ok) return;
            const json = await response.json();
            if (json?.display_name) {
                emitLocation(lat, lng, json.display_name);
            }
        } catch {
            // Silently ignore reverse geocoding network issues; coordinates remain saved
        } finally {
            setReverseLoading(false);
        }
    };

    const placeOrMoveMarker = (lat, lng, pan = true, shouldReverse = false) => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (!markerRef.current) {
            const marker = L.marker([lat, lng], {
                draggable: true,
                icon: createObikePinIcon("primary"),
            }).addTo(map);

            marker.on("dragend", () => {
                const pos = marker.getLatLng();
                emitLocation(pos.lat, pos.lng);
                reverseGeocode(pos.lat, pos.lng);
            });

            markerRef.current = marker;
        } else {
            markerRef.current.setLatLng([lat, lng]);
        }

        if (pan) {
            map.setView([lat, lng], Math.max(map.getZoom(), 15), {
                animate: true,
            });
        }

        emitLocation(lat, lng);
        if (shouldReverse) {
            reverseGeocode(lat, lng);
        }
    };

    useEffect(() => {
        if (!mapContainerRef.current || mapInstanceRef.current) {
            return undefined;
        }

        const initialLat = hasCoords ? Number(latitude) : DEFAULT_MAP_CENTER.lat;
        const initialLng = hasCoords ? Number(longitude) : DEFAULT_MAP_CENTER.lng;
        const initialZoom = hasCoords ? 15 : 14;

        const map = L.map(mapContainerRef.current, {
            center: [initialLat, initialLng],
            zoom: initialZoom,
            scrollWheelZoom: false,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
        }).addTo(map);

        if (hasCoords) {
            const marker = L.marker([initialLat, initialLng], {
                draggable: true,
                icon: createObikePinIcon("primary"),
            }).addTo(map);

            marker.on("dragend", () => {
                const pos = marker.getLatLng();
                emitLocation(pos.lat, pos.lng);
                reverseGeocode(pos.lat, pos.lng);
            });

            markerRef.current = marker;
        }

        map.on("click", (event) => {
            const { lat, lng } = event.latlng;
            setNotice({ type: "", message: "" });
            placeOrMoveMarker(lat, lng, false, true);
        });

        mapInstanceRef.current = map;

        // Ensure proper sizing when rendered inside modals or tabs
        const resizeTimer = setTimeout(() => {
            map.invalidateSize();
        }, 180);

        return () => {
            clearTimeout(resizeTimer);
            map.remove();
            mapInstanceRef.current = null;
            markerRef.current = null;
        };
    }, []);

    // Sync external coordinate changes (e.g. switching Edit Bike modal)
    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (hasCoords) {
            const lat = Number(latitude);
            const lng = Number(longitude);
            if (!markerRef.current) {
                const marker = L.marker([lat, lng], {
                    draggable: true,
                    icon: createObikePinIcon("primary"),
                }).addTo(map);
                marker.on("dragend", () => {
                    const pos = marker.getLatLng();
                    emitLocation(pos.lat, pos.lng);
                    reverseGeocode(pos.lat, pos.lng);
                });
                markerRef.current = marker;
            } else {
                const current = markerRef.current.getLatLng();
                if (
                    Math.abs(current.lat - lat) > 0.000001 ||
                    Math.abs(current.lng - lng) > 0.000001
                ) {
                    markerRef.current.setLatLng([lat, lng]);
                    map.setView([lat, lng], Math.max(map.getZoom(), 15));
                }
            }
        }
    }, [latitude, longitude, hasCoords]);

    const handleResetToBengkalis = () => {
        const map = mapInstanceRef.current;
        setNotice({ type: "", message: "" });
        if (map) {
            map.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], 14, {
                animate: true,
            });
        }
        placeOrMoveMarker(
            DEFAULT_MAP_CENTER.lat,
            DEFAULT_MAP_CENTER.lng,
            false,
            true,
        );
        setNotice({
            type: "success",
            message:
                "Peta dan pin dikembalikan ke pusat Bengkalis. Klik atau geser pin untuk menentukan titik pengambilan yang tepat.",
        });
    };

    const handleUseMyLocation = () => {
        setNotice({ type: "", message: "" });

        if (!window.isSecureContext) {
            setNotice({
                type: "warning",
                message:
                    "Akses GPS presisi membutuhkan koneksi HTTPS. Silakan ketik nama jalan/gedung atau geser pin langsung di peta.",
            });
            return;
        }

        if (!navigator.geolocation) {
            setNotice({
                type: "error",
                message:
                    "Peramban Anda tidak mendukung fitur GPS. Silakan cari nama lokasi atau klik langsung di peta.",
            });
            return;
        }

        setGpsLoading(true);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setGpsLoading(false);
                const {
                    latitude: lat,
                    longitude: lng,
                    accuracy = 0,
                } = position.coords;

                if (accuracy > 1000) {
                    const km = Math.max(1, Math.round(accuracy / 1000));
                    setNotice({
                        type: "warning",
                        message: `Akurasi GPS perangkat terlalu rendah (±${km} km, perkiraan jaringan ISP) sehingga pin tidak dipindahkan otomatis. Silakan cari nama jalan atau geser pin langsung di peta.`,
                    });
                    return;
                }

                placeOrMoveMarker(lat, lng, true, true);
                setNotice({
                    type: "success",
                    message: `Lokasi GPS akurat terdeteksi${
                        accuracy > 0 ? ` (±${Math.round(accuracy)} m)` : ""
                    }. Anda dapat menggeser pin jika ingin menyesuaikan titik parkir.`,
                });
            },
            (error) => {
                setGpsLoading(false);
                const reason =
                    error.code === error.PERMISSION_DENIED
                        ? "Izin akses lokasi ditolak oleh browser. Aktifkan izin lokasi di bilah alamat browser, atau cari nama lokasi / geser pin langsung di peta."
                        : "Sinyal GPS presisi perangkat tidak tersedia saat ini. Silakan cari nama jalan/gedung atau klik langsung pada peta.";
                setNotice({ type: "warning", message: reason });
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0,
            },
        );
    };

    const handleAddressSearch = async (e) => {
        if (e) e.preventDefault();
        const q = searchQuery.trim();
        if (q.length < 2) return;

        setSearching(true);
        setNotice({ type: "", message: "" });
        setSearchResults([]);

        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(
                    q,
                )}`,
                {
                    headers: {
                        Accept: "application/json",
                    },
                },
            );

            if (!response.ok) {
                throw new Error("Search failed");
            }

            const results = await response.json();
            if (!Array.isArray(results) || results.length === 0) {
                setNotice({
                    type: "error",
                    message:
                        "Lokasi tidak ditemukan. Coba kata kunci yang lebih umum atau klik langsung di peta.",
                });
            } else {
                setSearchResults(results);
            }
        } catch {
            setNotice({
                type: "error",
                message:
                    "Tidak dapat terhubung ke pencarian peta saat ini. Anda tetap bisa klik langsung pada peta.",
            });
        } finally {
            setSearching(false);
        }
    };

    const handleSelectSearchResult = (item) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        setSearchResults([]);
        setSearchQuery(item.display_name || "");
        placeOrMoveMarker(lat, lng, true, false);
        emitLocation(lat, lng, item.display_name);
        setNotice({
            type: "success",
            message:
                "Pin dipindahkan ke lokasi pilihan. Geser pin jika ingin menyesuaikan titik parkir lebih tepat.",
        });
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <p className="text-xs font-semibold text-on-surface">
                        {label}
                    </p>
                    <p className="text-[11px] text-on-surface-muted">
                        Klik pada peta atau seret pin untuk menentukan titik
                        pengambilan yang akurat.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={handleResetToBengkalis}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline bg-surface-card hover:bg-surface-container text-on-surface text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[16px] text-primary">
                            restart_alt
                        </span>
                        <span>Reset ke Bengkalis</span>
                    </button>
                    <button
                        type="button"
                        disabled={gpsLoading}
                        onClick={handleUseMyLocation}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/15 text-primary text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                        <span className="material-symbols-outlined text-[16px]">
                            my_location
                        </span>
                        <span>
                            {gpsLoading
                                ? "Mendeteksi GPS..."
                                : "Gunakan Lokasi Saya (GPS)"}
                        </span>
                    </button>
                </div>
            </div>

            {/* Free OpenStreetMap Nominatim Search Bar */}
            <div className="relative">
                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <span className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                            search
                        </span>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddressSearch();
                                }
                            }}
                            placeholder="Cari nama jalan, kampus, atau landmark (cth: Politeknik Negeri Bengkalis)..."
                            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-outline bg-surface text-xs text-on-surface placeholder:text-on-surface-muted/70 focus:outline-none focus:border-primary"
                        />
                    </div>
                    <button
                        type="button"
                        disabled={searching || searchQuery.trim().length < 2}
                        onClick={handleAddressSearch}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-outline bg-surface-card hover:bg-surface-container text-xs font-semibold text-on-surface disabled:opacity-50 cursor-pointer shrink-0"
                    >
                        {searching ? "Mencari..." : "Cari"}
                    </button>
                </div>

                {searchResults.length > 0 && (
                    <ul className="absolute z-[500] left-0 right-0 mt-1 rounded-xl border border-outline bg-surface-card shadow-lg divide-y divide-outline max-h-52 overflow-y-auto">
                        {searchResults.map((item) => (
                            <li key={item.place_id}>
                                <button
                                    type="button"
                                    onClick={() =>
                                        handleSelectSearchResult(item)
                                    }
                                    className="w-full text-left px-3.5 py-2.5 text-xs text-on-surface hover:bg-surface-container flex items-start gap-2 cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5">
                                        location_on
                                    </span>
                                    <span className="line-clamp-2">
                                        {item.display_name}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {notice.message && (
                <p
                    role={notice.type === "error" ? "alert" : "status"}
                    className={`text-xs px-3 py-2.5 rounded-lg border leading-relaxed ${
                        notice.type === "error"
                            ? "bg-status-occupied-bg text-status-occupied-text border-status-occupied-text/20"
                            : notice.type === "warning"
                              ? "bg-amber-50 text-amber-950 border-amber-300"
                              : "bg-status-available-bg text-status-available-text border-sage/30"
                    }`}
                >
                    {notice.message}
                </p>
            )}

            {/* Map Canvas */}
            <div
                ref={mapContainerRef}
                className={`w-full ${heightClass} rounded-xl border border-outline overflow-hidden z-0 bg-surface-container`}
            />

            {/* Coordinate Readout */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-muted bg-surface rounded-lg border border-outline px-3 py-2">
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span>
                        Latitude:{" "}
                        <strong className="text-on-surface font-mono">
                            {hasCoords ? Number(latitude).toFixed(6) : "-"}
                        </strong>
                    </span>
                    <span>
                        Longitude:{" "}
                        <strong className="text-on-surface font-mono">
                            {hasCoords ? Number(longitude).toFixed(6) : "-"}
                        </strong>
                    </span>
                </div>
                {reverseLoading && (
                    <span className="text-primary font-medium">
                        Memuat alamat...
                    </span>
                )}
            </div>
        </div>
    );
}
