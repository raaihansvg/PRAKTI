# Perbaikan dua blocker demo — 2 Desember 2026

> Status terbaru, matriks SRS-001–030 dan hasil live browser 4 Desember 2026 ada di [QA-LIVE-DEMO.md](QA-LIVE-DEMO.md). Dokumen ini mempertahankan hasil audit/perbaikan sebelumnya sebagai catatan historis.


Perubahan dari baseline `0e175bc`. Tidak ada deployment atau penulisan ke Firebase tim. Pengujian hanya project demo di emulator loopback. [Audit awal](AUDIT-PRAKTI.md) dipertahankan sebagai baseline; [matriks Sprint 1–2](AUDIT-SPRINT-1-2.md) sekarang dilengkapi dari materi pengguna.

## Sebelum dan sesudah

| Kasus | Sebelum | Sesudah dan bukti |
|---|---|---|
| Aslab mengubah nominal setelah jadwal dibuat | `permission-denied`; seluruh transaksi rollback | Nominal 10000 → 15000 sukses. Jadwal tidak ikut ditulis jika lokasinya sama. `tests/lab-edit-rules.test.mjs`, `audit-evidence/fix-after-flow.log`. |
| Lokasi Lab diubah | Transaksi Aslab ditolak ketika menulis jadwal | Sinkronisasi `labId`/`ruangan` diizinkan khusus pemilik, harus sama dengan konfigurasi Lab/ruang sesudah transaksi. Pemilik tetap tidak dapat mengganti jam/hari/counter sembarangan. |
| Akun lain atau staf tidak verified/whitelist hilang mengubah kebijakan | Ditolak | Tetap ditolak, diuji melalui repository dan write langsung Rules. |
| Hapus Lab dengan jadwal kosong | Ditolak saat delete schedule oleh Aslab | Sukses jika tidak ada peserta maupun sesi. Jadwal dan pengampu dibersihkan; counter tetap berpasangan dengan child write. |
| Hapus Lab baru tanpa jadwal | Delete kelas dapat berhasil, lalu read schedules pada parent yang sudah hilang ditolak | Langsung kembali setelah kelas terhapus, tidak membaca parent yang sudah tidak ada. |
| Hapus Lab dengan peserta/sesi berjalan | Diblokir | Tetap diblokir. Sesi tersimpan termasuk histori tertutup juga tetap dilindungi, pembatasan konservatif baseline untuk mencegah kehilangan riwayat. Tidak ada penghapusan histori otomatis. |
| Profil valid | Form dan listener sama-sama mengubah state masuk | Hanya controller sesi memasukkan profil server ke state role. Login Auth emulator + restore profil produksi berhasil. |
| Error baca profil sementara/cache kosong | Listener langsung `keluar`, guard membawa ke login | Cache/pending write tidak dipakai untuk menyimpulkan profil hilang. Error sementara mempertahankan Auth/identitas, guard menampilkan error dengan retry. Timeout 12 detik menyediakan retry, bukan spinner selamanya. |
| Profil benar-benar tidak ada di server | UI keluar tanpa sebab yang jelas | Pesan profil hilang, opsi lanjut registrasi staf/coba baca lagi/ganti akun. Akun Auth tidak dihapus. |
| Permission denied | Error listener dibuang | Pesan akses ditolak dengan arahan cek project/Rules, tombol retry dan ganti akun; error code dicatat tanpa token/password. Protected routes diblokir. |
| Email belum verified / role atau UID invalid | Bisa berakhir sebagai login tanpa penjelasan | Pesan verifikasi atau perbaikan profil/migrasi; tidak memasukkan role ke route. Pemeriksaan Rules verified/whitelist tetap berlaku. |
| Callback lama | Callback error tidak mengecek akun/generasi | Semua callback mengecek UID dan generasi, termasuk setelah unsubscribe/account switch/disposal. |

Operasi yang terbukti ditolak sebelumnya adalah `update classes/<class>/schedules/<schedule>` dari `simpanLabPraktikum`, yang selalu menyertakan `labId`, `ruangan`, `updatedAt`; Rules hanya membolehkan `mengampu(kelas)`. Penghapusan gagal pada `delete schedules` karena pembatasan Asprak yang sama. Perbaikan tidak memberikan Aslab izin operasional jadwal/sesi secara umum.

## File kode dan pengujian yang berubah

| File | Perubahan |
|---|---|
| `firestore.rules:267` | Helper sinkron lokasi oleh pemilik, izin update jadwal yang terbatas, serta cleanup jadwal kosong saat parent tanpa peserta/sesi. |
| `src/features/laboratorium/repository.ts:197` | Lewati write jadwal yang tidak berubah; kembalikan hasil delete sebelum membaca jadwal milik parent yang sudah hilang (`:242`, `:287`). |
| `src/features/auth/session.ts:16` | Controller produksi untuk lifecycle Auth/profil, metadata server, timeout, klasifikasi error, dan callback usang. |
| `src/features/auth/useAuthSession.ts:5` | Hook memasang controller dan menyediakan retry. |
| `src/app/_layout.tsx:12` | Guard loading/error/registrasi diproses sebelum route terlindungi; error tidak disamakan dengan signed-out. |
| `src/screens/auth/AuthScreen.tsx:30` | Tidak lagi memanggil masuk langsung; menampilkan pesan pemulihan dan aksi lanjut registrasi/ganti akun. |
| `src/features/auth/SessionErrorScreen.tsx:9` | UI error profil dengan pesan tindakan, retry, dan ganti akun; error logout juga tampil. |
| `tests/auth-session.test.cjs` | Enam tes valid/cache, error sementara/recovery, timeout, missing/denied, verified/role/UID, callback usang. Memakai adapter controller produksi; bukan tes renderer native. |
| `tests/lab-edit-rules.test.mjs` | Dua tes integrasi dengan banyak assertion untuk edit kebijakan/lokasi, adversarial write, verified/whitelist dan pembatasan hapus. |
| `firebase.emulators.json` | Konfigurasi terpisah Auth/Firestore/Functions; firebase.json dan default project tim tidak diubah. |
| `audit-evidence/auth-repro.cjs`, `flow-repro.cjs` | Reproduksi lama diperbarui menjadi assertion regresi sesudah perbaikan; log sebelum disimpan terpisah. |
| `audit-evidence/trigger-flow.mjs` | Login Auth emulator nyata, lookup callable HTTP produksi, penugasan, sesi, presensi dan verifikasi denda otomatis. |

Dokumen yang diperbarui/ditambah: `AUDIT-PRAKTI.md`, `AUDIT-SPRINT-1-2.md`, laporan ini dan log bukti `audit-evidence/fix-*`.

## Hasil pengujian

- **111/111 tes unit lulus**, tanpa gagal/skip (`fix-unit-final.log`). Termasuk enam tes baru controller profil dan seluruh konsumen lama.
- **37/37 tes Rules lulus**, tanpa gagal/skip (`fix-rules-all.log`). Setelah tambahan kasus hapus tanpa jadwal, dua tes Lab dijalankan ulang dan lulus (`fix-lab-final.log`).
- Typecheck aplikasi akhir lulus (`fix-typecheck-final.log`, exit 0); build/typecheck Functions lulus (`fix-functions-build.log`, build memakai tsc strict).
- Lint lulus (`fix-lint-final.log`); export web UI berubah lulus (`fix-web-export.log`). Ini bukan klaim pengujian UI/perangkat asli.
- Reproduksi baseline tetap menunjukkan dua kegagalan lama (`fix-before-flow.log`, `fix-before-auth.log`); reproduksi setelah perbaikan lulus (`fix-after-flow.log`, `fix-after-auth.log`).
- **Alur trigger otomatis lulus** (`fix-trigger-flow.log`): akun Aslab verified melalui Auth emulator → restore profil server → exact lookup Asprak/email dan praktikan/NIM lewat callable HTTP dengan Auth VALID → penugasan/roster → jadwal → Aslab edit nominal menjadi Rp15.000 → buka sesi → `saveAttendance` produksi → trigger Functions `klasifikasiKehadiran` otomatis → tepat satu denda Rp15.000 terbaca oleh praktikan. Presensi duplikat ditolak.
- `fix-emulators.log` merekam eksekusi callable dan trigger `klasifikasiKehadiran`, kemudian trigger notifikasi denda. Script **tidak mengimpor/memanggil handler denda manual**. Tidak ada pushTokens yang di-seed, sehingga tidak ada push perangkat atau permintaan Midtrans yang diuji.

Runtime: Node 22.23.4, Java 21, Firebase CLI cache 15.25.1, Firestore emulator cache v1.22.0. Peringatan metadata lookup dari SDK admin muncul pada lingkungan lokal, tetapi alur selesai menggunakan emulator; tidak ada kredensial project tim dipakai.

## Mengulang pengujian

Gunakan Node 22 dan Java 21 pada PATH. Pastikan dependency root/Functions terpasang dan `npm --prefix functions run build` lulus. Jalankan suite terpisah ini dari root:

```sh
firebase emulators:start --config firebase.emulators.json --project demo-prakti-integration --only auth,firestore,functions
```

Setelah **semua delapan definisi Functions** terdaftar, terminal lain:

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:18088 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:19099 node audit-evidence/trigger-flow.mjs
node audit-evidence/auth-repro.cjs
node --test tests/*.test.cjs
FIRESTORE_EMULATOR_HOST=127.0.0.1:18088 node --test --test-concurrency=1 tests/*.test.mjs
./node_modules/.bin/tsc --noEmit
```

Tes Rules memakai project demo berbeda dan trigger-flow memakai `demo-prakti-integration`. Script trigger menolak host yang berbeda; seed/flush terbatas pada project demo tersebut. Script alur manual lama tetap memakai emulator awal port 18087; gunakan `flow-repro.cjs` hanya ketika emulator itu aktif. Jangan mengganti project demo dengan project tim. Aplikasi Expo sendiri belum diubah agar tersambung ke emulator; harness memasukkan koneksi lokal eksplisit.

## Verifikasi UI manual dan batas hasil

- Login Aslab valid: tunggu konfirmasi profil server, buka beranda, refresh/restart; tidak ada state masuk dari form yang mendahului controller.
- Putus jaringan saat profil dimuat: tunggu maksimal 12 detik, UI memberi pesan koneksi dan retry, bukan login seolah password salah. Pulihkan jaringan dan coba lagi.
- Profil hilang pada project uji: UI memberi arah registrasi/profil; akses ditolak pada Rules uji: UI memberi arah project/Rules. Keduanya tidak boleh membuka layar role terlindungi.
- Staf belum verified harus melanjutkan tautan verifikasi dan refresh token melalui tombol; whitelist hilang tetap menolak operasi staf. Jangan membuka Rules untuk memaksa login berhasil.

**Penyebab insiden akun demo tim belum terbukti.** Mekanisme listener lama yang mengosongkan state telah direproduksi dan diperbaiki; belum ada error code/timeline dari akun tersebut. Masih dibutuhkan project ID build, platform/commit/waktu, keberadaan dan kesesuaian UID/role profil, boolean verified sesudah reload/refresh, kecocokan whitelist, serta Rules aktif dan log error listener. Jangan kirim password, JWT, token push atau secret. Whitelist hilang saja tetap bukan bukti penyebab bounce: Rules saat ini masih membolehkan membaca profil sendiri dan menolak query operasional.

Blocker tersisa: pengujian UI native/restart perangkat, GPS/kamera nyata, Maps build, push delivery dan Midtrans Sandbox; juga gap AC Sprint 1 berupa konfirmasi sebelum presensi dan drill-down rekap/riwayat. Trigger denda lokal kini **sudah terbukti otomatis**, bukan lagi dependensi yang belum tersedia. Konfigurasi project tim tidak disentuh.
