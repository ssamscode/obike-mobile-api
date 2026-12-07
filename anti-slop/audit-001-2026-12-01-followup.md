# Antislop UI Follow-up Report 001 (2026-12-03)

- **Audit Reference:** `anti-slop/audit-001-2026-12-01.md`
- **Design Read:** Reading this as a local bicycle rental marketplace and authentication flow for Indonesian riders and rental partners, in a warm editorial sage/cream style (`#FAF8F5`, `#EFE6D8`, `#54634C`), dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.
- **Approved Scope Fixed:** Findings **1–12** across `resources/views/app.blade.php`, `resources/css/app.css`, `resources/js/Pages/Home.jsx`, `resources/js/Pages/Auth/Register.jsx`, and `resources/js/Pages/Auth/Login.jsx`.

## Status Perbaikan Temuan

1. **[FIXED] [R-02]** `resources/views/app.blade.php:6` — Mengganti `<title inertia>O'BIKE — Rental Sepeda</title>` menjadi `O'BIKE | Rental Sepeda`; pemeriksaan `Select-String` mengonfirmasi nol em dash pada keempat file target.
2. **[FIXED] [R-39]** `resources/views/app.blade.php:5` — Menghapus `maximum-scale=1.0` dari meta viewport sehingga pinch-to-zoom di perangkat mobile berfungsi normal.
3. **[FIXED] [R-25]** `resources/js/Pages/Auth/Register.jsx`, `resources/js/Pages/Home.jsx` — Mengganti teks `text-on-surface-muted` (`#6E6C65`) di atas `bg-surface-container` (`#EFE6D8`) dan `bg-surface-divider` (`#E8DFD1`) ke `text-on-surface-container-muted` (`#57554F`, rasio WCAG AA `6.03:1` dan `5.65:1` via `contrast-check.py`), serta memperkuat scrim hero desktop (`from-surface/95 via-surface/85 to-surface/15`).
4. **[FIXED] [R-32, R-39]** `resources/css/app.css`, `Home.jsx`, `Register.jsx`, `Login.jsx` — Menambahkan aturan base `@layer base` (`cursor: pointer`, `cursor: not-allowed`, `:focus-visible` outline `#54634C`, dan `@media (prefers-reduced-motion: reduce)`), mengganti kontrol unit `Sedang Disewa` menjadi `<button type="button" disabled>`, serta menambahkan penutupan menu mobile via tombol `Escape` dan `aria-invalid` pada input error.
5. **[FIXED] [R-40]** `Home.jsx`, `Register.jsx`, `Login.jsx` — Menambahkan atribut `width` dan `height` eksplisit sesuai dimensi alami gambar (`2048x2048` untuk `logo-obike.png`, `735x481` untuk `sepeda_home.jpg`, `382x512` untuk `sepeda_register.jpg`, `800x600` untuk kartu pratinjau), `fetchpriority="high"` pada gambar hero, dan `loading="lazy"` pada gambar di bawah fold.
6. **[FIXED] [R-38]** `resources/js/Pages/Home.jsx` — Memperjelas label seksi `#armada` sebagai `"Pratinjau armada dan tarif per jam"` dengan keterangan `"Contoh tampilan unit dan tarif dari mitra lokal. Masuk ke akun Anda untuk melihat daftar unit aktif di katalog."` agar tidak menyamar sebagai data database live.
7. **[FIXED] [R-06]** `resources/views/app.blade.php`, `Home.jsx`, `Register.jsx`, `Login.jsx` — Menghapus `Inter` dari Google Fonts dan Tailwind config; menerapkan **Castoro** (`font-display` / `font-serif-editorial`) pada judul utama dengan tracking rapat (`tracking-tight`, `font-semibold`) dan kasus huruf alami, serta **Plus Jakarta Sans** untuk teks body/form dengan hierarki ketebalan (`font-medium` untuk label form, `font-normal` untuk deskripsi dan input).
8. **[FIXED] [R-04]** `resources/js/Pages/Home.jsx` — Mengganti ikon generik `bolt` dengan `event_available` yang relevan dengan penjadwalan booking sepeda.
9. **[FIXED] [R-14]** & **12. [FIXED] [R-05]** `resources/js/Pages/Home.jsx` — Memvariasikan komposisi antar seksi sesuai dial `RHYTHM 2`: header kategori rata kiri dengan catatan deskriptif, seksi armada memakai split header berbatas garis, dan seksi `#cara-sewa` memakai tata letak asimetris 12 kolom (`lg:col-span-5` narasi + `lg:col-span-7` grid terstruktur 2x2 berbatas `border-outline`).
10. **[FIXED] [R-11]** `Home.jsx`, `Register.jsx`, `Login.jsx` — Menerapkan hierarki radius: `rounded-xl` untuk kontainer/kartu/modal utama, `rounded-lg` untuk tombol aksi, tab, dan kontrol form, serta `rounded-full` khusus untuk badge status dan tombol ikon melingkar.
11. **[FIXED] [R-15]** `resources/js/Pages/Home.jsx` — Mengganti CTA hero `"JELAJAHI SEPEDA"` menjadi `"Lihat Katalog Sepeda"`.

## Verifikasi & Delivery Gate

- **Build Frontend (`npm run build`)**: Sukses (`vite build`, 588 modules transformed, 10.60s).
- **PHPUnit (`vendor/bin/phpunit`)**: **12/12 tests passed (231 assertions)**, seluruh alur SB-02 dan SB-03 tetap lulus tanpa regresi.
- **Catatan R-35:** Halaman belum dijalankan/diklik langsung di browser live dalam sesi ini; perilaku tiap kontrol interaktif diverifikasi melalui inspeksi kode, kompilasi Vite produksi, dan suite pengujian Laravel/Inertia (`AuthFlowTest`).
