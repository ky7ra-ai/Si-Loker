# Si-Loker

Aplikasi Android untuk mencari lowongan kerja di peta. Tampilan gelap bergaya game: marker heksagon, klaster, tombol GPS, dan pencarian daerah.

- **GPS**: ketuk "Izinkan GPS" / "GPS Saya" untuk melihat lowongan terdekat dari posisi Anda.
- **Cari daerah**: ketik kota atau daerah (mis. "Balikpapan"), peta pindah ke sana.
- **Detail lowongan**: lokasi, gaji, tipe kerja, jam kerja, pendidikan, pengalaman, syarat, tugas, benefit, tanggal, dan tautan sumber.
- **Filter**: kategori, dan arsip (lowongan yang sudah ditutup).
- **Simpan**: tandai lowongan, tersimpan di perangkat.

## Status data (penting)

`www/data/jobs.json` saat ini berisi **contoh awal 24 lowongan di 9 kota**, dikumpulkan manual dari halaman publik KitaLulus pada 3 Des 2026. Pada saat dicek, **hanya 2 yang masih aktif**; sisanya arsip. Ini **bukan** database lengkap seluruh Indonesia.

Koordinat adalah titik pusat kota karena iklan jarang mencantumkan alamat lengkap.

### Memperbarui data tanpa membuat APK baru

Aplikasi mengambil `jobs.json` dari branch `main` repo ini (`raw.githubusercontent.com/ky7ra-ai/Si-Loker/main/www/data/jobs.json`), lalu memakai salinan bawaan jika gagal. Jadi cukup edit file itu, jalankan `npm run validate`, dan commit.

Skema tiap lowongan (lihat `scripts/validate-jobs.mjs`):

```json
{
  "id": "unik",
  "title": "Posisi", "company": "Perusahaan", "category": "Kategori",
  "city": "Kota", "province": "Provinsi",
  "lat": -1.2654, "lng": 116.8312, "location_precision": "kota",
  "address": null,
  "salary": "Dapat dinegosiasikan", "type": "Full-time", "work_mode": "WFO",
  "hours": "Senin-Sabtu, 08:00-17:00",
  "education": "SMA/SMK/sederajat", "experience": "Tidak wajib",
  "requirements": ["..."], "tasks": ["..."], "benefits": ["..."],
  "posted": "2026-12-01", "posted_approx": false,
  "source": "KitaLulus", "url": "https://...",
  "status": "aktif", "checked": "2026-12-03"
}
```

Catatan sumber data: pastikan Anda berhak memakai data dari portal mana pun (ketentuan layanan/robots.txt). Jangan menyalin data LinkedIn secara otomatis; ketentuan LinkedIn melarang scraping.

## Membangun APK

### Lewat GitHub Actions (disarankan)

1. Push kode ke GitHub.
2. Buat tag rilis:
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
3. Workflow **Build APK** membangun `Si-Loker-v0.1.0.apk` dan menaruhnya di **Releases**.

Atau jalankan manual: **Actions > Build APK > Run workflow**, lalu unduh dari *Artifacts*.

APK yang dihasilkan adalah **debug build** (bisa langsung dipasang, belum ditandatangani untuk Play Store). Aktifkan "Pasang dari sumber tidak dikenal" di HP untuk memasangnya.

### Lokal

Butuh Node 20+, JDK 17, dan Android SDK.

```bash
npm install
npm run prepare:www
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
# hasil: android/app/build/outputs/apk/debug/app-debug.apk
```

Uji cepat di browser: setelah `npm run prepare:www`, sajikan folder `www/` dengan server statis apa pun.

## Peta

Tile dari OpenStreetMap. Untuk pemakaian publik skala besar, ganti dengan penyedia tile sendiri (lihat kebijakan penggunaan tile OSM) di `www/app.js` (`L.tileLayer`).
