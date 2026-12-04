# Si-Loker

Aplikasi Android untuk mencari lowongan kerja di peta, dari beberapa sumber online, dan dicocokkan dengan profil serta keahlianmu.

## Fitur

- **Tampilan baru** (v0.2): biru-putih, kartu lowongan, rekomendasi, navigasi bawah. Peta tetap ada.
- **Terhubung ke internet**: lowongan diambil dari beberapa sumber (lihat di bawah), disimpan sementara di perangkat (cache) agar hemat kuota dan tetap tampil saat offline.
- **Tentang Saya**: nama, tempat/tanggal lahir, riwayat pendidikan, riwayat kerja, keahlian, hobi, posisi yang diincar, dan preferensi kerja. Semua tersimpan **hanya di perangkat**.
- **Cocok untukmu**: tiap lowongan diberi skor 0-100% berdasarkan keahlian (50%), judul posisi (15%), jarak (13%), pendidikan (8%), pengalaman (8%), dan tipe kerja (6%). Detail lowongan menampilkan alasan serta keahlian yang belum kamu miliki. Skor adalah perkiraan, bukan jaminan diterima.
- **GPS yang diperbaiki**: aplikasi mengecek apakah GPS perangkat menyala, membuka pengaturan lokasi bila belum, mencoba ulang saat kamu kembali, memakai lokasi jaringan bila sinyal GPS lemah, dan menyediakan cadangan: perkiraan dari IP atau pencarian kota manual (daftar kota offline, lalu OpenStreetMap Nominatim untuk tempat lain).
- **Peta**: Leaflet, tile CARTO Voyager (cadangan OpenStreetMap), klaster marker, kartu lowongan di bawah peta, tombol "Cari di area ini".

## Sumber lowongan

| Sumber | Syarat | Catatan |
| --- | --- | --- |
| Data bawaan `www/data/jobs.json` | tidak ada | Contoh kurasi manual. Diambil dari GitHub dulu (bisa diperbarui tanpa APK baru), lalu salinan di dalam aplikasi. |
| [Remotive](https://remotive.com/api/remote-jobs) | tidak ada | Lowongan remote yang terbuka untuk Indonesia. Hanya diambil langsung ke perangkat, tidak disalin ke repo (syarat penggunaannya melarang redistribusi); tiap lowongan menautkan ke halaman Remotive. |
| [JSearch (OpenWebNinja)](https://www.openwebninja.com) | API key (gratis 200 permintaan/bulan) | Agregator yang menarik dari LinkedIn, Indeed, Glassdoor. Satu-satunya jalur resmi yang wajar ke data LinkedIn. |
| [Jooble](https://id.jooble.org/api/about) | API key (gratis, kuota harian terbatas) | Agregator dengan cakupan Indonesia luas. |

Masukkan API key di **Saya › Sumber lowongan online**. Key disimpan di perangkat dan dikirim langsung ke penyedianya; tidak ada server perantara.

**Yang tidak ada, dan kenapa**

- **Batang Karir**: tidak ditemukan API publik. Bila punya akses resmi, tambahkan sebagai penyedia baru di `www/js/sources.js`.
- **LinkedIn langsung**: tidak punya API pencarian lowongan publik dan melarang scraping, jadi tidak dipakai. Lewat JSearch lowongan LinkedIn bisa muncul.

## Status pengujian (jujur)

- Teruji otomatis: logika inti (`npm test`: 24 tes untuk kota, keahlian, pendidikan/pengalaman, normalisasi respons API berdasarkan dokumentasi, dedupe, skor kecocokan), validasi `jobs.json`, dan uji asap UI di browser (Playwright, GPS dan Leaflet tiruan).
- **Belum teruji**: pada perangkat Android sungguhan (GPS, izin, tombol Kembali, plugin `DeviceSettings`), dan pada API JSearch/Jooble dengan key sungguhan (parser ditulis menurut dokumentasi dan toleran terhadap variasi bentuk respons). Bila ada yang gagal, pesan kesalahan tampil di halaman Sumber lowongan.

## Status data

`www/data/jobs.json` berisi **contoh awal 24 lowongan di 9 kota** dari halaman publik KitaLulus (3 Des 2026); saat dicek **hanya 2 yang aktif**. Ini bukan database lengkap Indonesia. Untuk cakupan luas, aktifkan JSearch dan/atau Jooble. Koordinat adalah pusat kota karena iklan jarang mencantumkan alamat lengkap.

Skema tiap lowongan ada di `scripts/validate-jobs.mjs`. Edit file, jalankan `npm run validate`, commit. Pastikan kamu berhak memakai data dari portal mana pun (ketentuan layanan/robots.txt).

## Membangun APK

### Lewat GitHub Actions (disarankan)

**Actions › Build APK › Run workflow**, isi `release_tag` (mis. `v0.2.0`). Workflow menjalankan tes, validasi, membangun APK, dan membuat Release. Atau push tag:

```bash
git tag v0.2.0 && git push origin v0.2.0
```

APK adalah **debug build** (bisa langsung dipasang, belum ditandatangani untuk Play Store). Aktifkan "Pasang dari sumber tidak dikenal" di HP.

### Lokal

Butuh Node 20+, JDK 17, dan Android SDK.

```bash
npm install
npm test
npm run prepare:www
npx cap add android
node scripts/android-patch.mjs   # izin lokasi, plugin GPS, ikon, splash
npx cap sync android
cd android && ./gradlew assembleDebug
# hasil: android/app/build/outputs/apk/debug/app-debug.apk
```

Uji cepat di browser: `npm run prepare:www`, lalu sajikan folder `www/` dengan server statis apa pun.

## Struktur

```
www/js/cities.js   daftar kota offline (pencarian & label GPS)
www/js/core.js     normalisasi lowongan, kamus keahlian, skor kecocokan
www/js/sources.js  penyedia online + cache
www/js/native.js   jembatan GPS/penyimpanan/bagikan (Capacitor) + cadangan browser
www/js/ui.js       ikon, sheet, formulir
www/js/profile.js  Tentang Saya + pengaturan sumber
www/js/app.js      beranda, peta, detail, lokasi
scripts/android-patch.mjs  patch proyek Android di CI
```

## Atribusi

Peta © kontributor OpenStreetMap, © CARTO. Lowongan online menampilkan sumbernya dan menautkan ke halaman aslinya.
