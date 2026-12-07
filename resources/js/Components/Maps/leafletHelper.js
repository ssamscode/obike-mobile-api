import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Default center fallback: Bengkalis, Riau
export const DEFAULT_MAP_CENTER = {
    lat: 1.4756,
    lng: 102.1095,
};

export function buildGoogleMapsDirectionUrl(latitude, longitude) {
    if (
        latitude === null ||
        latitude === undefined ||
        longitude === null ||
        longitude === undefined ||
        Number.isNaN(Number(latitude)) ||
        Number.isNaN(Number(longitude))
    ) {
        return null;
    }

    return `https://www.google.com/maps/dir/?api=1&destination=${Number(latitude)},${Number(longitude)}`;
}

export function createObikePinIcon(variant = "primary") {
    const fill =
        variant === "occupied"
            ? "#9A3412"
            : variant === "muted"
              ? "#6B7280"
              : "#54634C";

    return L.divIcon({
        className: "obike-leaflet-pin",
        html: `
            <div style="position:relative;width:34px;height:42px;display:flex;align-items:center;justify-content:center;">
                <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 5px rgba(28,28,27,0.28));">
                    <path d="M17 1C8.716 1 2 7.716 2 16C2 26.8 15.2 39.4 16.25 40.38C16.67 40.78 17.33 40.78 17.75 40.38C18.8 39.4 32 26.8 32 16C32 7.716 25.284 1 17 1Z" fill="${fill}" stroke="#FAF8F5" stroke-width="2"/>
                    <circle cx="17" cy="15.5" r="5.5" fill="#FAF8F5"/>
                </svg>
            </div>
        `,
        iconSize: [34, 42],
        iconAnchor: [17, 41],
        popupAnchor: [0, -38],
    });
}
