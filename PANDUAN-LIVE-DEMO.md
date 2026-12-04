# Live demo PRAKTI — browser

Lingkungan utama: Expo Web `http://localhost:8081`, tiga konteks Chromium terisolasi, Firebase Auth/Firestore/Functions Emulator `demo-prakti-integration`, dan **Midtrans Sandbox sungguhan**. GPS di launcher disimulasikan pada koordinat Lab. Bukan pengujian sensor HP, Maps native, atau penerimaan push.

Project pribadi `prakti-f8142` tetap Spark. Auth Email/Password, database Jakarta, Rules dan indexes tersedia di cloud. Mode cloud adalah pemeriksaan login terpisah di port 8082; jangan memakainya untuk demo utama karena Functions tidak dideploy pada Spark. Project tim tidak digunakan.

## Persiapan setelah restart

Dari root repository, pakai Node 22 (`nvm use 22`) dan Java 21. Tambahkan `/usr/lib/jvm/java-21-openjdk-amd64/bin` ke PATH jika `java -version` belum menunjukkan 21. Dependensi aplikasi dan Functions sudah terpasang. Jika instalasi ulang: `npm ci` dan `npm --prefix functions install`. Firebase CLI dapat dipulihkan dengan `npx firebase-tools@15.25.1 --version`.

Playwright dipasang sebagai alat lokal di `/tmp/prakti-live-tools`; folder ini hilang setelah reboot. Pulihkan dengan:

```bash
npm install --prefix /tmp/prakti-live-tools @playwright/test --no-audit --no-fund
```

Chromium di `/snap/bin/chromium`. `PRAKTI_PLAYWRIGHT_PATH` dan `PRAKTI_CHROMIUM` dapat mengganti lokasi alat.

1. Terminal A: `npm run demo:emulators`. Endpoint lokal: Auth 19099, Firestore 18088, Functions 15001. Tunggu semua emulator siap.
2. Terminal B: `npm run demo:web`. Buka port 8081. Jangan menjalankan dua Expo pada port yang sama.
3. Terminal C: `node scripts/webhook-proxy.cjs`. Proxy port 19091 hanya menerima POST `/midtrans/callback`; endpoint manajemen emulator tidak dibuka.
4. Terminal D: jalankan Cloudflare Tunnel ke proxy:

   ```bash
   /tmp/prakti-cloudflared tunnel --url http://127.0.0.1:19091 --no-autoupdate --protocol http2
   ```

   Jika binari hilang, unduh `cloudflared-linux-amd64` dari [rilis resmi Cloudflare](https://github.com/cloudflare/cloudflared/releases/latest), simpan sebagai `/tmp/prakti-cloudflared`, lalu beri izin executable. Salin origin HTTPS `*.trycloudflare.com` yang dicetak tunnel. URL berubah setiap kali tunnel dibuat ulang.
5. Konfigurasikan URL baru, kemudian refresh runtime Functions:

   ```bash
   node scripts/configure-demo-webhook.cjs https://ORIGIN-TUNNEL-ANDA.trycloudflare.com
   npm --prefix functions run build
   ```

   Backend mengirim `X-Override-Notification` ke Snap untuk transaksi baru. Callback finish: `http://localhost:8081/pembayaran`. Gunakan origin `localhost` yang sama untuk browser dan callback. Jika URL tunnel berubah, buat transaksi demo baru; order lama tetap menunjuk URL sebelumnya.
6. Kedua secret sudah tersimpan lokal di `functions/.secret.local`, mode 0600 dan gitignored. Jika perlu mengganti, gunakan input tersembunyi berikut, **bukan chat atau EXPO_PUBLIC**:

   ```bash
   python3 scripts/set-midtrans-secret.py server
   python3 scripts/set-midtrans-secret.py signature
   npm --prefix functions run build
   ```

   Server Key mengotorisasi Snap dan Status API. Signature Secret Key memverifikasi webhook, sesuai [perubahan Midtrans 28 Oktober 2026](https://docs.midtrans.com/docs/access-keys). Server Key perlu akses Snap Checkout Write dan akses baca Status/Core API. Jangan meregenerasi key hanya untuk menjalankan demo.
7. `npm run demo:reset` menghapus dan menyiapkan ulang **hanya emulator `demo-prakti-integration`**. Ini menyiapkan tiga akun fixture, whitelist, Lab dengan nominal awal Rp10.000, satu jadwal dan sesi hari ini 00:00–23:59 WIB. Belum ada peserta, pengampu, presensi atau tagihan. Akun fixture verified tidak menjadi bukti verifikasi inbox cloud.
8. `npm run demo:open` membuka tiga konteks browser dan login otomatis. Password tersimpan di `demo-accounts.local.json` (0600, gitignored); jangan menyalinnya ke laporan. Jangan login tiga akun pada tab satu profil browser: Firebase menyinkronkan akun antar-tab. Launcher mengisolasi storage tiap peran.

## Urutan klik presentasi

| Peran | Klik / isian | Hasil yang harus tampak |
|---|---|---|
| Aslab | Kelola Lab → Ubah Lab Live Demo → nominal denda **15000** → Simpan | Nominal Rp15.000 tersimpan walaupun jadwal dan sesi sudah ada. |
| Aslab | Kelola Praktikan / Praktikan → Bulk CSV → Pilih CSV `audit-evidence/demo-praktikan.csv` → tinjau → Masukkan Praktikan Valid | Satu peserta tersimpan. Akun belum terdaftar tidak boleh diterima. |
| Aslab | Kelola Asprak / Asprak → Tugaskan Satu → email `live-asprak@example.test` → Tugaskan ke Lab | Nama Asprak ditemukan lewat callable dan penugasan tersimpan. |
| Asprak | Jadwal → PRAKTI Live kelas LIVE → Buka Sesi → konfirmasi Buka Sesi | QR/kode 4 angka tampil; Praktikan melihat sesi Dibuka tanpa reload. |
| Praktikan | Jadwal → sesi → Presensi Sekarang → Ketik Kode → isi kode Asprak → Kirim Presensi → Ya, catat presensi | Lokasi dinyatakan dalam radius; “Presensi sudah tercatat” dan waktu hadir tampil. |
| Asprak | Lihat Rekap → Terlambat | Satu kehadiran terlambat. Klik baris untuk detail. |
| Praktikan | Tagihan → Bayar | Tepat satu tagihan Rp15.000; Snap Sandbox terbuka dari aplikasi. |
| Praktikan | Snap → Virtual account → tombol/logo bank **BNI** di daftar bank | VA BNI tampil. Logo BNI kecil pada header kelompok hanya dekorasi. |
| Operator | [Simulator BNI Sandbox](https://simulator.sandbox.midtrans.com/bni/va/index) → isi VA dari Snap → Inquire → nominal 15000 → Pay | Simulator menyatakan pembayaran berhasil; tidak memakai uang sungguhan. |
| Praktikan | Tunggu webhook, lalu Return to merchant’s page jika belum kembali otomatis | Tagihan **Lunas**, total terbuka Rp0. Aplikasi memberi pesan kembali dari Midtrans. Presensi tetap satu/terlambat. |
| Praktikan | Riwayat Pembayaran | Transaksi success dengan sesi, nominal dan waktu. Status berasal dari webhook, bukan tombol kembali. |
| Asprak | Sesi → Tutup Sesi → konfirmasi | Sesi Ditutup dan tidak ada aksi membuka kembali. |

Jadwal mulai 00:00 dan toleransi 0 sengaja membuat skenario terlambat langsung dapat dijalankan. Jalankan reset pada tanggal presentasi, bukan memakai tanggal sesi dari latihan sebelumnya.

Untuk GPS laptop nyata gunakan `node scripts/open-live-demo.cjs --real-gps`, atur lokasi Lab sesuai posisi nyata lewat Aslab, dan uji radius kembali. Hasil QA yang disimpan memakai GPS sintetis; jangan menyebutnya hasil sensor nyata. Maps native dan push belum dipresentasikan karena belum lolos QA perangkat.

## Latihan otomatis dan reset

- `npm run qa:web`: mulai dari Auth/Firestore emulator kosong, registrasi tiga akun lewat UI, verifikasi OOB emulator, Lab, lookup, CSV, jadwal, edit, batas presensi, satu denda trigger otomatis, pembayaran **Sandbox nyata**, webhook dan kembali ke aplikasi. Perintah ini mereset data emulator dan membuat transaksi uji baru.
- `npm run qa:followup`: pada hasil qa:web, menguji rekap/riwayat, tutup sesi, izin, dashboard, route guard dan tiga beranda 360 px. Jalankan sekali setelah qa:web agar status awal cocok.
- `npm run demo:reset` lalu `npm run demo:open`: mengembalikan kondisi awal presentasi. Menutup browser lama terlebih dahulu menghindari listener lama membaca reset.
- Jika hanya ingin tiga akun tanpa Lab: `node scripts/seed-live-demo.cjs reset`.
- Jika webhook tertahan: cek log proxy, runtime Functions, URL tunnel dan dua secret. `403 Signature tidak valid` bukan kegagalan checkout; `503` berarti signature secret belum dikonfigurasi. Status API 403 menunjukkan izin Server Key perlu diperiksa. Jangan mengubah tagihan menjadi lunas manual.

## Cloud pribadi, minimum dan tambahan

`demo-cloud.local.json` berisi konfigurasi publik app Web `prakti-f8142`, bukan secret. `PRAKTI_WEB_PORT=8082 npm run demo:cloud` menjalankan pemeriksaan cloud terpisah. `.firebaserc` menunjuk project pribadi; perintah emulator selalu menyebut project demo secara eksplisit. `src/config/firebase.ts` menolak project tim dan konfigurasi cloud tidak lengkap.

Akun cloud Aslab `rlazuardi163+praktiaslab@gmail.com` sudah dibuat dan whitelist alamat lengkapnya berperan aslab. Verifikasi inbox masih diperlukan, kemudian lanjutkan registrasi agar `users/{uid}` dibuat melalui Rules. Setelah klik link, `node scripts/qa-cloud-web.cjs` dapat melanjutkan akun yang sama; password dibaca dari `demo-cloud-accounts.local.json`, tidak dicetak. Skrip menggunakan sesi Firebase CLI yang sudah login untuk whitelist, bukan file service account. Jangan menyebut login/restorasi cloud Aslab lulus sebelum ada bukti tersebut.

Untuk cloud penuh, Functions/secret deployment memerlukan Blaze; ini sengaja tidak dilakukan karena keputusan tetap Spark. Untuk mobile: sediakan `google-services.personal.json` dari project pribadi, EAS project/owner sendiri dan FCM credentials; isi `PRAKTI_GOOGLE_SERVICES_FILE`, `EAS_PROJECT_ID`, `EXPO_OWNER`. Maps Android memakai `GOOGLE_MAPS_ANDROID_API_KEY` dengan pembatasan package/SHA. `app.config.js` memeriksa project file native. Jangan memakai google-services.json lama milik tim. Push Expo/FCM serta Maps perlu build/perangkat yang sesuai dan pengujian terpisah.
