# Login Expo Go ke Firebase Google

Target: Firebase Auth dan Firestore cloud project pribadi `prakti-f8142`, tanpa Firebase Emulator. Config SDK publik ada di `firebase.public.json`; bukan key Midtrans atau service account. File local/password/secret tetap tidak dibagikan.

Startup normal (`npm start`) sekarang memakai cloud; `npm run start:cloud` juga tersedia. Di satu laptop yang menyediakan Expo:

```bash
git pull
nvm use 22
npm ci
npm start
```

HP dan laptop sambungkan ke Wi-Fi yang sama. Buka Expo Go yang sesuai SDK project (58), scan QR baru dari terminal, lalu tutup/reload sesi Expo lama. Teman yang hanya memakai HP tidak perlu clone repo, Firebase CLI, atau menjalankan emulator.

Pada aplikasi pilih Daftar Akun. Setiap pengguna boleh memakai alamat email valid miliknya sendiri (tidak dibatasi satu alamat atau domain) dan password sendiri pada project ini; akun Firebase project tim dan akun emulator `live-…@example.test` tidak otomatis ada di cloud. Praktikan membuat profil melalui registrasi. Staf juga boleh memakai email masing-masing, tetapi hak Aslab/Asprak tetap membutuhkan whitelist alamat lengkap sesuai role, klik tautan verifikasi inbox, lalu tekan Saya sudah verifikasi · Lanjutkan. Whitelist ini persetujuan hak staf, bukan pembatasan semua akun ke satu email. Jangan membuat dokumen users secara manual untuk menggantikan Firebase Auth.

Jika Expo dijalankan dari laptop pemilik repo ini, teman cukup scan QR dari laptop itu. Jika teman memakai laptop sendiri, file konfigurasi publik sudah ikut repo sehingga tidak perlu mengisi key di chat atau mengakses Firebase Console.

Cakupan: login/registrasi dan akses Firestore sesuai Rules. Data Lab/penugasan/peserta harus tersedia agar jadwal muncul. Cloud Functions lookup akun, denda otomatis, backend transaksi/webhook pembayaran belum dideploy karena tetap Spark; launcher cloud ini tidak membuat alur tersebut otomatis siap. Push Android memerlukan development build dan konfigurasi FCM; Expo Go bukan bukti QA native lengkap.

`npm run demo:web` tetap untuk demo penuh lokal dengan emulator + Midtrans Sandbox. `npm run demo:cloud` tetap launcher pemeriksaan cloud melalui browser. Kedua lingkungan memiliki akun/data terpisah.

Verifikasi 5 Desember 2026: dua akun berbeda berhasil registrasi, menulis profil melalui Rules client, dan login ulang ke cloud; akun QA sudah dibersihkan. Manifest dan bundle Android Expo Go berhasil dikompilasi dengan flag emulator false. Ini belum menggantikan QA login pada HP fisik. Bukti: `audit-evidence/live/cloud-flexible-signup.json` dan `cloud-expo-go.json`.
