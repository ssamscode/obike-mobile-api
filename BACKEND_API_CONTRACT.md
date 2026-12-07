# O'BIKE Mobile — Backend API Contract (`v1`)

This document is the authoritative REST API contract for **`obike-mobile-api`** (Laravel + Sanctum) consumed by the **O'BIKE Mobile** Android client (Kotlin / Retrofit).

---

## 1. Base URLs & Required Headers

### Base URLs
| Environment | Base URL |
|---|---|
| Android Emulator (AVD) | `http://10.0.2.2:8001/api/v1` |
| Physical Android Device (Same Wi-Fi/LAN) | `http://<LAN_IP>:8001/api/v1` |
| Localhost (Postman / Thunder Client) | `http://127.0.0.1:8001/api/v1` |
| Ngrok Tunnel (if used) | `https://<subdomain>.ngrok-free.app/api/v1` |

### Required Headers
| Header | Value | Required |
|---|---|---|
| `Accept` | `application/json` | Always |
| `Content-Type` | `application/json` | JSON endpoints (omit on `multipart/form-data` uploads so Retrofit sets boundary automatically) |
| `Authorization` | `Bearer <SANCTUM_TOKEN>` | All protected (`auth:sanctum`) endpoints |

---

## 2. Standard JSON Response Envelope

Every `/api/v1/...` response (including `401`, `403`, `404`, `422`, and `502`) uses the exact envelope defined in `app/Traits/ApiResponse.php` and `bootstrap/app.php`:

### Success Envelope (`200 OK` / `201 Created`)
```json
{
  "success": true,
  "message": "Human-readable status message.",
  "data": {},
  "errors": null
}
```

### Error Envelope (`400` / `401` / `403` / `404` / `422` / `502`)
```json
{
  "success": false,
  "message": "Human-readable error summary.",
  "data": null,
  "errors": {
    "field_name": [
      "Validation error message."
    ]
  }
}
```

| Field | Type | Description |
|---|---|---|
| `success` | `boolean` | `true` for 2xx responses, `false` for error responses |
| `message` | `string` | Localized (Indonesian/English) status or error message |
| `data` | `object \| null` | Endpoint payload on success; always `null` on error |
| `errors` | `object<string, string[]> \| null` | Field validation error map on `422`; `null` otherwise |

### Standard HTTP Status Codes
- `200 OK`: Successful read, update, login, payment initiation, or delete.
- `201 Created`: Resource created (`register`, `mitra/sepeda` store, `bookings` store).
- `401 Unauthorized`: Missing/invalid Sanctum Bearer token or wrong login credentials (never redirects to `/login`).
- `403 Forbidden`: Account inactive (`is_active === false`) or role/ownership mismatch (`role:penyewa` / `role:mitra` / another user's resource).
- `404 Not Found`: Resource ID or email not found.
- `422 Unprocessable Entity`: Validation failure or business-rule block (e.g., schedule conflict, deleting bike with active bookings, invalid status transition).
- `502 Bad Gateway`: Upstream Midtrans Snap API error.

---

## 3. Core Data Models (Exact JSON Fields & Types)

### 3.1 `Splash` (`GET /api/v1/splash-config`)
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `app_name` | `string` | No | `"O'BIKE Mobile"` |
| `app_version` | `string` | No | `"1.0.0"` |
| `min_supported_version` | `string` | No | `"1.0.0"` |
| `server_status` | `string` | No | `"online"` or `"maintenance"` |
| `is_operational` | `boolean` | No | `true` when operational |
| `operational_message` | `string` | No | Status message for splash banner |
| `theme` | `object` | No | `{ "cream": "#FAF8F5", "sage": "#54634C", "background": "#FAF8F5", "primary": "#54634C" }` |
| `server_time` | `string` | No | ISO-8601 timestamp |

### 3.2 `AboutDeveloper` (`GET /api/v1/about-developer`)
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `app_name` | `string` | No | `"O'BIKE Mobile"` |
| `app_version` | `string` | No | `"1.0.0"` |
| `description` | `string` | No | App overview description |
| `tech_stack` | `string` | No | `"Kotlin/Android Studio + Laravel RESTful API + MySQL + Midtrans + Maps"` |
| `tech_stack_items` | `string[]` | No | Individual stack chips |
| `team_members` | `TeamMember[]` | No | Array of `{ name: string, nim: string, role: string, github: string, avatar_url: string\|null }` |

### 3.3 `User`
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `id` | `integer` | No | Primary key |
| `name` | `string` | No | Full name |
| `email` | `string` | No | Unique email |
| `no_hp` | `string` | Yes | Normalized `+628...` phone format |
| `role` | `string` | No | `"penyewa"`, `"mitra"`, or `"admin"` |
| `is_active` | `boolean` | No | Must be `true` to log in |
| `is_verified_mitra` | `boolean` | No | Mitra verification flag |
| `nama_rental` | `string` | Yes | Rental shop name (Mitra) |
| `alamat_lokasi` | `string` | Yes | Pickup address |
| `alamat_mitra` | `string` | Yes | Mitra address |
| `latitude` | `number (double)` | Yes | GPS latitude (`-90..90`) |
| `longitude` | `number (double)` | Yes | GPS longitude (`-180..180`) |
| `rekening_mitra` | `string` | Yes | Mitra bank account info |
| `avatar_path` | `string` | Yes | Relative storage path (`avatars/...`) |
| `avatar_url` | `string` | Yes | Full public URL to avatar |
| `google_maps_url` | `string` | Yes | `https://www.google.com/maps/dir/?api=1&destination=lat,lng` |
| `created_at` | `string` | Yes | ISO-8601 timestamp |
| `updated_at` | `string` | Yes | ISO-8601 timestamp |

### 3.4 `Sepeda`
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `id` | `integer` | No | Primary key |
| `mitra_id` | `integer` | Yes | Owner user ID |
| `kode_unit` | `string` | No | Unique code (e.g., `"OBK-A1B2"`) |
| `nama_sepeda` | `string` | No | Bike name |
| `jenis` | `string` | No | `"City Bike"`, `"Mountain Bike (MTB)"`, `"Road Bike"`, `"Sepeda Listrik"`, `"Sepeda Lipat"` |
| `merk` | `string` | No | Brand name |
| `spesifikasi` | `string` | Yes | Human-readable spec summary |
| `spesifikasi_detail` | `object` | No | `{ frame, transmisi, ukuran_ban, rem, kapasitas_baterai, kelengkapan }` (values `string \| null`) |
| `deskripsi` | `string` | Yes | Detailed description |
| `tarif_per_jam` | `integer` | No | Hourly rate in IDR |
| `min_durasi_jam` | `integer` | No | Minimum rental duration in hours (default `1`) |
| `max_durasi_jam` | `integer` | No | Maximum rental duration in hours (default `72`) |
| `lokasi_rental` | `string` | Yes | Rental location label |
| `lokasi_parkir` | `string` | Yes | Parking/pickup point label |
| `alamat_lengkap` | `string` | Yes | Full pickup address |
| `latitude` | `number (double)` | Yes | GPS latitude |
| `longitude` | `number (double)` | Yes | GPS longitude |
| `google_maps_url` | `string` | Yes | Direct Google Maps navigation URL |
| `image_url` | `string` | Yes | Full asset URL (`storage/sepeda/...` or `foto_url`) |
| `foto_url` | `string` | Yes | Display photo URL |
| `status` | `string` | No | `"tersedia"`, `"dibooking"`, `"tidak_tersedia"` |
| `status_label` | `string` | No | `"Tersedia"`, `"Sudah Dibooking"`, `"Maintenance / Tidak Tersedia"` |
| `is_available` | `boolean` | No | `true` iff `status === "tersedia"` |
| `mitra` | `MitraSummary` | Yes | `{ id, name, nama_rental, alamat_lokasi, alamat_mitra, no_hp, latitude, longitude, google_maps_url, avatar_url }` |

### 3.5 `Booking`
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `id` | `integer` | No | Primary key |
| `kode_booking` | `string` | No | Format `OBK-YYYYMMDD-XXXXX` |
| `status` | `string` | No | `"Menunggu Pembayaran"`, `"Menunggu Verifikasi"`, `"Dikonfirmasi"`, `"Menunggu Konfirmasi Pembatalan"`, `"Selesai"`, `"Dibatalkan"` |
| `tanggal_sewa` | `string` | Yes | `YYYY-MM-DD` |
| `jam_mulai` | `string` | Yes | `HH:mm:ss` |
| `jam_selesai` | `string` | Yes | `HH:mm:ss` |
| `waktu_mulai` | `string` | Yes | ISO-8601 start timestamp |
| `waktu_selesai` | `string` | Yes | ISO-8601 end timestamp |
| `waktu_mulai_formatted` | `string` | Yes | e.g., `"08 Dec 2026, 09:00"` |
| `waktu_selesai_formatted` | `string` | Yes | e.g., `"08 Dec 2026, 12:00"` |
| `durasi_jam` | `integer` | No | Computed billable hours |
| `tarif_per_jam` | `integer` | No | Bike hourly rate (IDR) |
| `biaya_sewa` | `integer` | No | Rental subtotal (`tarif_per_jam * durasi_jam`) — **Mitra share** |
| `mitra_share` | `integer` | No | Alias of `biaya_sewa` |
| `service_fee` | `integer` | No | Platform fee (`round(biaya_sewa * 0.15)`) — **15% fee** |
| `platform_fee` | `integer` | No | Alias of `service_fee` |
| `service_fee_rate` | `number (double)` | No | `0.15` |
| `total_biaya` | `integer` | No | `biaya_sewa + service_fee` |
| `total_bayar` | `integer` | No | Total amount payable (IDR) |
| `google_maps_url` | `string` | Yes | Bike or Mitra Google Maps directions URL |
| `catatan` | `string` | Yes | Customer booking note |
| `alasan_pembatalan` | `string` | Yes | Cancellation reason |
| `dibatalkan_oleh` | `string` | Yes | `"pelanggan"` when cancelled by customer |
| `waktu_pengajuan_batal` | `string` | Yes | ISO-8601 timestamp |
| `waktu_pengajuan_batal_formatted` | `string` | Yes | Formatted timestamp |
| `catatan_respon_batal` | `string` | Yes | Mitra response note on cancellation |
| `created_at` | `string` | Yes | ISO-8601 timestamp |
| `created_at_formatted` | `string` | Yes | Formatted timestamp |
| `sepeda` | `BookingSepeda` | Yes | Nested bike + `mitra` object |
| `penyewa` | `BookingPenyewa` | Yes | `{ id, name, email, no_hp, avatar_url }` |
| `pembayaran` | `Pembayaran` | Yes | Nested payment record (see 3.6) |

### 3.6 `Pembayaran`
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `id` | `integer` | No | Primary key |
| `midtrans_order_id` | `string` | Yes | e.g., `"OBK-PAY-12-1765123456"` |
| `snap_token` | `string` | Yes | Midtrans Snap token |
| `metode_pembayaran` | `string` | Yes | `"Midtrans"`, `"cod"`, or channel label |
| `payment_type` | `string` | Yes | `"midtrans_snap"`, `"cod"`, `"qris"`, `"bank_transfer"`, etc. |
| `bukti_url` | `string` | Yes | Public URL to uploaded transfer proof |
| `nominal` | `integer` | No | Payment amount in IDR |
| `status_verifikasi` | `string` | No | `"Pending"`, `"Valid"`, `"Ditolak"` |
| `transaction_status` | `string` | Yes | `"pending"`, `"pending_cod"`, `"settlement"`, `"capture"`, `"refunded"`, `"deny"`, `"cancel"`, `"expire"`, `"failure"` |
| `catatan_pelanggan` | `string` | Yes | Customer payment note |
| `alasan_penolakan` | `string` | Yes | Rejection/refund reason |
| `waktu_upload_formatted` | `string` | Yes | Formatted timestamp |
| `verified_at_formatted` | `string` | Yes | Formatted verification timestamp |
| `verifier_name` | `string` | Yes | Name of Mitra/Admin who verified |

### 3.7 `Dashboard` (`GET /api/v1/dashboard/summary`)
Response `data` varies by authenticated user's `role`:
- **`penyewa`**:
  - `role`: `"penyewa"`
  - `kpi`: `{ total_trips: int, completed_trips: int, active_bookings: int, menunggu_pembayaran: int, menunggu_verifikasi: int, menunggu_batal: int, total_spent: int }`
  - `active_booking`: `object | null` (`{ id, kode_booking, status, waktu_mulai, waktu_selesai, waktu_mulai_formatted, waktu_selesai_formatted, durasi_jam, total_biaya, sepeda: { id, kode_unit, nama_sepeda, jenis, lokasi_parkir, google_maps_url, image_url } | null, pembayaran: { metode_pembayaran, payment_type, status_verifikasi, transaction_status } | null }`)
- **`mitra`**:
  - `role`: `"mitra"`
  - `kpi`: `{ total_fleet: int, available_bikes: int, booked_bikes: int, maintenance_bikes: int, pending_cod_confirmations: int, pending_verifications: int, pending_cancellations: int, pending_actions: int, active_rentals: int, completed_rentals: int, net_earnings: int, gross_revenue: int, mitra_share_rate: double }`
- **`admin`**:
  - `role`: `"admin"`
  - `kpi`: `{ total_users: int, total_penyewa: int, total_mitra: int, total_fleet: int, available_bikes: int, total_bookings: int, platform_service_fee_revenue: int, gross_transaction_volume: int }`

---

## 4. Complete `/api/v1/...` Endpoint Specifications

### A. Public Standard Mobile Pages

#### 1. `GET /api/v1/splash-config`
- **Auth:** Public
- **Request:** None
- **Response (`200`):** `data` matches `Splash` (Section 3.1).

#### 2. `GET /api/v1/about-developer`
- **Auth:** Public
- **Request:** None
- **Response (`200`):** `data` matches `AboutDeveloper` (Section 3.2).

---

### B. Authentication & Profile

#### 3. `POST /api/v1/auth/register`
- **Auth:** Public
- **Request Body (`application/json`):**
  - `name` (`string`, required, max 255)
  - `email` (`string`, required, email, unique)
  - `password` (`string`, required, min 8; if `password_confirmation` is sent, must match)
  - `password_confirmation` (`string`, optional)
  - `no_hp` (`string`, required; accepts `08...`, `628...`, `+628...`, normalized to `+628[1-9][0-9]{7,10}`)
  - `role` (`string`, required: `"penyewa"` or `"mitra"`)
  - `nama_rental` (`string`, optional, max 255 — used when `role=mitra`)
  - `alamat_mitra` (`string`, optional, max 1000 — used when `role=mitra`)
  - `alamat_lokasi` (`string`, optional, max 500 — synced with `alamat_mitra` if omitted)
  - `latitude` (`number`, optional, `-90..90`)
  - `longitude` (`number`, optional, `-180..180`)
  - `device_name` (`string`, optional, max 100, default `"obike-mobile"`)
- **Response (`201`):**
  ```json
  {
    "success": true,
    "message": "Registrasi berhasil.",
    "data": {
      "token": "1|plainTextSanctumToken...",
      "token_type": "Bearer",
      "user": { "...User object..." }
    },
    "errors": null
  }
  ```

#### 4. `POST /api/v1/auth/login`
- **Auth:** Public
- **Request Body (`application/json`):**
  - `email` (`string`, required, email)
  - `password` (`string`, required)
  - `device_name` (`string`, optional, max 100, default `"obike-mobile"`)
- **Response (`200`):** `{ token: string, token_type: "Bearer", user: User }`
- **Errors:** `401` invalid credentials; `403` account deactivated (`is_active !== true`).

#### 5. `POST /api/v1/auth/forgot-password`
- **Auth:** Public
- **Request Body (`application/json`):**
  - `email` (`string`, required, email)
- **Response (`200`):**
  - `email` (`string`)
  - `reset_token_preview` (`string`, included in local env or `log`/`array` mail driver)
  - `reset_link_preview` (`string`, included in local env or `log`/`array` mail driver)
- **Errors:** `404` if email not registered.

#### 6. `GET /api/v1/auth/me`
- **Auth:** `auth:sanctum`
- **Response (`200`):**
  - `user`: `User`
  - `stats`:
    - `penyewa`: `{ role: "penyewa", total_bookings: int, active_bookings: int, menunggu_pembayaran: int, completed_bookings: int, cancelled_bookings: int }`
    - `mitra`: `{ role: "mitra", total_sepeda: int, sepeda_tersedia: int, total_bookings: int, active_bookings: int, completed_bookings: int }`
    - `admin`: `{ role: "admin", total_users: int, total_mitra: int, total_sepeda: int, total_bookings: int }`

#### 7. `POST /api/v1/auth/update-profile`
- **Auth:** `auth:sanctum`
- **Request (`application/json` or `multipart/form-data`):** All fields optional (`sometimes`):
  - `name` (`string`, max 255)
  - `no_hp` (`string`, normalized to `+628...`)
  - `nama_rental` (`string|null`, max 255)
  - `alamat_mitra` (`string|null`, max 1000)
  - `alamat_lokasi` (`string|null`, max 500)
  - `latitude` (`number|null`, `-90..90`)
  - `longitude` (`number|null`, `-180..180`)
  - `rekening_mitra` (`string|null`, max 255)
  - `avatar` (`file`, image `jpg,jpeg,png,webp`, max 2048 KB)
- **Response (`200`):** `{ user: User }`

#### 8. `POST /api/v1/auth/logout`
- **Auth:** `auth:sanctum`
- **Request:** None
- **Response (`200`):** `data: null`

---

### C. Sepeda Catalog & Mitra Fleet CRUD

#### 9. `GET /api/v1/sepeda`
- **Auth:** Public
- **Query Params:**
  - `search` (`string`, optional — matches `nama_sepeda`, `kode_unit`, `merk`, `lokasi_rental`, `lokasi_parkir`, `alamat_lengkap`)
  - `jenis` (`string`, optional — exact category or `"Semua"`)
  - `status` (`string`, optional — `"tersedia"`, `"dibooking"`, `"tidak_tersedia"`)
  - `mitra_id` (`integer`, optional)
  - `per_page` (`integer`, optional, `1..100`, default `15`)
  - `page` (`integer`, optional)
- **Response (`200`):**
  - `items`: `Sepeda[]`
  - `pagination`: `{ current_page: int, last_page: int, per_page: int, total: int }`
  - `jenis_options`: `string[]`

#### 10. `GET /api/v1/sepeda/{id}`
- **Auth:** Public
- **Path Param:** `id` (`integer`)
- **Response (`200`):**
  - `sepeda`: `Sepeda`
  - `booked_slots`: `Array<{ id: int, waktu_mulai: string|null, waktu_selesai: string|null, label: string, status: string }>`
  - `service_fee_rate`: `0.15`

#### 11. `GET /api/v1/mitra/sepeda`
- **Auth:** `auth:sanctum`, `role:mitra`
- **Query Params:** `search`, `status`, `jenis` (all optional)
- **Response (`200`):** `{ items: Sepeda[], total: int, jenis_options: string[] }`

#### 12. `POST /api/v1/mitra/sepeda`
- **Auth:** `auth:sanctum`, `role:mitra`
- **Request (`application/json` or `multipart/form-data`):**
  - `nama_sepeda` (`string`, required, max 255)
  - `jenis` (`string`, required, in `Sepeda::JENIS_OPTIONS`)
  - `merk` (`string`, required, max 120)
  - `tarif_per_jam` (`integer`, required, `1000..1000000`)
  - `kode_unit` (`string`, optional, unique; auto-generated `OBK-XXXX` if omitted)
  - `frame`, `transmisi`, `ukuran_ban`, `rem`, `kapasitas_baterai`, `kelengkapan` (`string`, optional — or nested `spesifikasi_detail` JSON object/string)
  - `deskripsi` (`string`, optional, max 1000)
  - `min_durasi_jam` (`integer`, optional, `1..72`, default `1`)
  - `max_durasi_jam` (`integer`, optional, `>= min_durasi_jam`, max `168`, default `72`)
  - `lokasi_rental`, `lokasi_parkir`, `alamat_lengkap` (`string`, optional)
  - `latitude` (`number`, optional, `-90..90`), `longitude` (`number`, optional, `-180..180`)
  - `status` (`string`, optional: `"tersedia"` or `"tidak_tersedia"`, default `"tersedia"`)
  - `gambar` (`file`, optional, image `jpg,jpeg,png,webp`, max 2048 KB)
- **Response (`201`):** `{ sepeda: Sepeda }`

#### 13. `POST /api/v1/mitra/sepeda/{id}` & `PUT /api/v1/mitra/sepeda/{id}`
- **Auth:** `auth:sanctum`, `role:mitra` (must own bike)
- **Request (`multipart/form-data` via `POST`, or `application/json` via `PUT`/`POST`):** Same fields as `POST /api/v1/mitra/sepeda`, all optional (`sometimes`). Note: if bike is currently `"dibooking"`, `status` remains `"dibooking"`.
- **Response (`200`):** `{ sepeda: Sepeda }`

#### 14. `DELETE /api/v1/mitra/sepeda/{id}`
- **Auth:** `auth:sanctum`, `role:mitra` (must own bike)
- **Response (`200`):** `data: null`
- **Errors:** `422` if bike has active/paid bookings.

---

### D. Dashboard Summary

#### 15. `GET /api/v1/dashboard/summary`
- **Auth:** `auth:sanctum`
- **Response (`200`):** Matches `Dashboard` (Section 3.7).

---

### E. Bookings, Payments & Lifecycle

#### 16. `GET /api/v1/bookings`
- **Auth:** `auth:sanctum` (role-scoped: `penyewa` sees own, `mitra` sees fleet bookings, `admin` sees all)
- **Query Params:** `status` (`string`, optional exact booking status)
- **Response (`200`):** `{ items: Booking[], total: int }`

#### 17. `GET /api/v1/bookings/{id}`
- **Auth:** `auth:sanctum` (must be booking's `penyewa`, bike's `mitra`, or `admin`)
- **Response (`200`):** `{ booking: Booking }` (full E-Ticket & invoice payload)

#### 18. `POST /api/v1/bookings`
- **Auth:** `auth:sanctum`, `role:penyewa`
- **Request Body (`application/json`):**
  - `sepeda_id` (`integer`, required, exists in `sepedas.id`)
  - `waktu_mulai` (`string` date/ISO-8601, required — or supply `tanggal_sewa` + `jam_mulai`)
  - `waktu_selesai` (`string` date/ISO-8601, required after `waktu_mulai` — or supply `durasi_jam` integer `>= 1`)
  - `catatan` (`string`, optional, max 500)
- **Business Rules:** Runs in `DB::transaction` with `lockForUpdate()`, prevents self-rental & schedule overlaps, enforces `min_durasi_jam`/`max_durasi_jam`, calculates 15% `service_fee`, generates `OBK-YYYYMMDD-XXXXX`, sets bike status to `"dibooking"`.
- **Response (`201`):** `{ booking: Booking }`

#### 19. `POST /api/v1/bookings/{id}/pay/midtrans`
- **Auth:** `auth:sanctum`, `role:penyewa` (must own booking)
- **Request (`application/json` or `multipart/form-data`):**
  - `bukti_transfer` (`file`, optional, `jpg,jpeg,png,webp`, max 2048 KB)
  - `catatan_pelanggan` (`string`, optional, max 500)
- **Response (`200`):**
  ```json
  {
    "success": true,
    "message": "Token pembayaran Midtrans berhasil dibuat.",
    "data": {
      "snap_token": "string",
      "redirect_url": "https://app.sandbox.midtrans.com/snap/v2/vtweb/...",
      "order_id": "OBK-PAY-12-1765123456",
      "client_key": "SB-Mid-client-...",
      "is_production": false,
      "booking": { "...Booking object..." }
    },
    "errors": null
  }
  ```

#### 20. `POST /api/v1/bookings/{id}/pay/cod`
- **Auth:** `auth:sanctum`, `role:penyewa` (must own booking)
- **Request:** Empty body `{}`
- **Response (`200`):** `{ booking: Booking }` (`pembayaran.payment_type = "cod"`, `pembayaran.transaction_status = "pending_cod"`)

#### 21. `POST /api/v1/bookings/{id}/cancel`
- **Auth:** `auth:sanctum`, `role:penyewa` (must own booking)
- **Request Body (`application/json`):**
  - `alasan_pembatalan` (`string`, optional if status is `Menunggu Pembayaran`; **required** max 500 if status is `Menunggu Verifikasi` or `Dikonfirmasi`)
- **Behavior:**
  - Unpaid (`Menunggu Pembayaran`): instant cancellation -> `"Dibatalkan"` + restores bike to `"tersedia"` if no other active bookings.
  - Paid/Pending verification (`Menunggu Verifikasi` / `Dikonfirmasi`): sets status to `"Menunggu Konfirmasi Pembatalan"`.
- **Response (`200`):** `{ booking: Booking }`

#### 22. `POST /api/v1/mitra/bookings/{id}/cod-confirm`
- **Auth:** `auth:sanctum`, `role:mitra` (must own bike)
- **Request:** Empty body `{}`
- **Behavior:** Sets `pembayaran.status_verifikasi = "Valid"`, `pembayaran.transaction_status = "settlement"`, and `booking.status = "Dikonfirmasi"`.
- **Response (`200`):** `{ booking: Booking }`

#### 23. `POST /api/v1/mitra/bookings/{id}/cancel-respond`
- **Auth:** `auth:sanctum`, `role:mitra` (must own bike)
- **Request Body (`application/json`):**
  - `action` (`string`, required: `"approve"` or `"reject"`)
  - `catatan_respon_batal` (`string`, optional on `approve`, **required** max 500 on `reject`)
- **Behavior:**
  - `approve`: sets booking `"Dibatalkan"`, marks payment `"Ditolak"` / `"refunded"`, releases bike to `"tersedia"` if no other active bookings.
  - `reject`: restores previous active status (`"Dikonfirmasi"` or `"Menunggu Verifikasi"`).
- **Response (`200`):** `{ booking: Booking }`

#### 24. `POST /api/v1/mitra/bookings/{id}/complete`
- **Auth:** `auth:sanctum`, `role:mitra` (must own bike)
- **Request:** Empty body `{}`
- **Behavior:** Marks booking `"Selesai"` and restores `sepeda.status = "tersedia"` if no other active bookings exist.
- **Response (`200`):** `{ booking: Booking }`

---

## 5. Visual Design Palette (Android UI Theme)

Use this exact warm, earthy O'BIKE palette across Splash, Auth, Catalog, E-Ticket, and Dashboard screens in Android Studio (`colors.xml` / Jetpack Compose `Theme.kt`):

| Role | Name | Hex Code | Usage |
|---|---|---|---|
| Background | Cream | `#FAF8F5` | Screen scaffold background, splash background |
| Primary | Sage | `#54634C` | Primary buttons, active tabs, brand accents, FAB |
| Text Primary | Charcoal | `#1C1917` | Headlines, body text, high-contrast labels |
| Surface / Card | Warm Sand | `#EFE6D8` | Cards, KPI tiles, E-Ticket containers, input surfaces |
