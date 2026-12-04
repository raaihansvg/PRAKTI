# Audit PRAKTI — 2 Desember 2026

> Status terbaru, matriks SRS-001–030 dan hasil live browser 4 Desember 2026 ada di [QA-LIVE-DEMO.md](QA-LIVE-DEMO.md). Dokumen ini mempertahankan hasil audit/perbaikan sebelumnya sebagai catatan historis.


**Pembaruan:** dua blocker kode sudah diperbaiki dan trigger denda otomatis lulus di emulator; lihat [PERBAIKAN-DEMO.md](PERBAIKAN-DEMO.md). Bagian diagnosis dan Sprint 3–4 di bawah adalah baseline sebelum perbaikan. SRS Sprint 1–2 kini tersedia dari materi pengguna; lihat [matriks pelengkap](AUDIT-SPRINT-1-2.md).

Revisi aplikasi: `0e175bc`, aplikasi aktif di root, entry `package.json:5` → Expo Router `src/app`. Audit saja: tidak ada perubahan kode aplikasi, deployment, atau penulisan ke Firebase tim. Data pengujian hanya di Firestore emulator `127.0.0.1:18087`, project berawalan `demo-`.

## Batas sumber SRS

Pada audit awal hanya Sprint 3–4 tersedia lokal. Pengguna kemudian memberikan acceptance criteria Sprint 1–2 melalui percakapan; sumber dan matriksnya sekarang dilengkapi:

| Dokumen | Sumber | Status audit dokumen |
|---|---|---|
| Sprint 1 | Materi pengguna pada permintaan lanjutan | SRS-001–006 dicocokkan di AUDIT-SPRINT-1-2.md. |
| Sprint 2 | Materi pengguna pada permintaan lanjutan | SRS-007–011 dicocokkan di AUDIT-SPRINT-1-2.md. |
| Sprint 3 | `/home/remoniceguy/Downloads/SRS-Sprint-3.md` | Dibaca seluruhnya; SRS-012–018. |
| Sprint 4 | `/home/remoniceguy/Downloads/SRS-Sprint-4.md` | Dibaca seluruhnya; kontrak data dan SRS-019–030. |

Salinan Sprint 3 dengan nama `(1)` identik: SHA256 `b42e8f4e291de9d4ee92ddb86ca32c5a9fde5f783ffff3d7cb0ac391a36270c8`. Salinan Sprint 4 `(1)` juga identik: `fbaa7d4761dc575cecaffdf8f8bb5fbe3ef78f933f96a2f82352740e92bf2bbd`. Kandidat `SRS.md` dan `SRS_PPK*.pdf` ternyata proyek lain dan tidak dipakai. Materi Sprint 1–2 yang kemudian diberikan pengguna menjadi sumber untuk matriks pelengkap; kandidat proyek lain tidak dipakai.

Status **terverifikasi** berarti ada pengujian perilaku pada lapisan yang disebutkan; bukan klaim pengujian produksi/perangkat. **Parsial** berarti sebagian kriteria terbukti, tetapi ada kegagalan atau bagian penting belum diuji. **Belum diimplementasikan** berarti bagian tersebut memang tidak ada. **Belum terverifikasi** berarti bukti belum cukup. Status dokumen yang hilang tidak berarti fiturnya tidak ada.

## Hasil pemeriksaan lokal

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| `./node_modules/.bin/tsc --noEmit` | Lulus | `audit-evidence/typecheck.log`, exit 0, output kosong. |
| `CI=1 npm run lint`, Node 22.23.4 | Lulus | `audit-evidence/lint-node22.log`, exit 0. Node 20 awalnya ditolak Expo. |
| `node --test tests/*.test.cjs` | **105 lulus, 0 gagal, 0 skip** | `audit-evidence/unit.log`; logika produksi dengan adapter/mock, bukan UI/perangkat. |
| `node --test --test-concurrency=1 tests/*.test.mjs`, env emulator | **35 lulus, 0 gagal, 0 skip** | `audit-evidence/rules.log`; Rules asli, data demo lokal. Log permission-denied pada skenario negatif adalah hasil yang diharapkan. |
| Functions typecheck/build awal | Gagal, 11 error tipe | `audit-evidence/functions-typecheck-initial.log`. SDK opsional `@google-cloud/firestore` tidak terpasang pada instalasi awal dengan Node 20. |
| Functions build setelah dependency lengkap di Node 22 | Lulus | `audit-evidence/functions-build-node22.log`. SDK ditambahkan hanya ke node_modules dengan `--no-save --package-lock=false`; manifest tidak diubah. Ini masalah setup yang ditemukan, bukan 11 bug kode yang sudah terbukti. |
| Expo export web ke `/tmp/prakti-audit-web` | Lulus | `audit-evidence/web-export.log`; bundling saja, bukan bukti login/browser/perangkat berjalan. |
| Reproduksi autentikasi | Mekanisme kembali ke login terbukti dengan mock | `audit-evidence/auth-repro.log` dan script terkait. Tidak memakai Auth emulator atau akun nyata. |
| Reproduksi rantai demo | Berhasil di emulator, lalu dua bug Lab terbukti | `audit-evidence/flow-repro.log` dan script terkait. GPS sintetis; handler denda dipanggil langsung. |

Instalasi audit memakai `npm ci --ignore-scripts --no-audit --no-fund` di root serta instalasi dependency Functions tanpa lock baru. Node default mesin 20.19.6 tidak sesuai requirement Expo/RN; gunakan Node 22.23.4 yang tersedia. Emulator cache v1.22.0 memerlukan Java 21; Java 17 gagal memuatnya. `firebase.json` belum mendefinisikan konfigurasi emulator dan `src/services/firebase.ts` belum memiliki `connectAuthEmulator`, `connectFirestoreEmulator`, atau `connectFunctionsEmulator`. Mengisi env emulator saja **tidak mengalihkan aplikasi Expo saat ini**; tes memasukkan adapter sendiri.

## Prioritas: Aslab masuk lalu kembali ke login

Rantai aktual:

1. `src/services/firebase.ts:26` menginisialisasi project dari konfigurasi yang ditulis langsung di file. Auth web memakai `getAuth`; mobile memakai AsyncStorage (`:30`). Project native di `google-services.json` tidak otomatis mengganti project JS ini.
2. `authService.ts:132` membuat Auth account. Untuk staf, draft disimpan lokal dan email verifikasi dikirim; **profil belum dibuat** (`:136`). Akun Auth yang ada belum berarti registrasi staf selesai.
3. Tombol lanjut menjalankan `completeStaffRegistration`: `reload`, refresh ID token, pemeriksaan `emailVerified`, lalu menulis `users/{uid}` (`authService.ts:111`). Whitelist harus lolos Rules.
4. `firestore.rules:34`: dokumen `staf_terdaftar/{email_lowercase}` harus ada, role persis `aslab` atau `asprak`, klaim token `email_verified=true`; jika field `email` ada, nilainya juga harus cocok. Whitelist lama `asisten_terdaftar` tidak memberikan akses staf baru.
5. `firestore.rules:49` mengizinkan pengguna membaca profil sendiri. Create profil memeriksa UID, email, nama/kode, role, dan timestamp server. `authService.ts:176` memakai `getDocFromServer` dan memeriksa field `profile.uid`.
6. Form memanggil `masuk(toCurrentUser(profile))` (`AuthScreen.tsx:75`). Secara terpisah `useAuthSession.ts:12` memasang listener `users/{uid}`.
7. Listener memanggil `keluar()` jika snapshot tidak ada, staf belum verified, role tidak valid, atau listener error (`useAuthSession.ts:15`). Callback error **membuang error tanpa log/pesan** (`:22`). `keluar` hanya mengosongkan state aplikasi (`PraktiContext.tsx:74`); bukan `signOut` Firebase.
8. `src/app/_layout.tsx:16` melindungi route berdasarkan `currentUser`. Saat state kosong, route peran ditutup dan login dibuka. Guard role tambahan di `src/app/[role]/_layout.tsx:9` dan `navigation/RoleScreen.tsx:32`.

### Yang terbukti

- Harness menjalankan hook dan mapper produksi: setelah state login sukses, callback error listener `permission-denied` membuat `currentUser=null`, sementara `auth.currentUser` tetap ada. Ini mereproduksi **mekanisme gejala**, bukan memastikan penyebab kejadian akun tim.
- Snapshot profil tidak ada, termasuk snapshot cache yang disimulasikan, juga langsung mengosongkan state. Hook tidak memeriksa `metadata.fromCache` sebelum menyimpulkan profil hilang. Urutan kedatangan snapshot seperti insiden asli belum dibuktikan dengan SDK/perangkat nyata.
- Callback error lama tidak memeriksa UID/generasi listener. Harness dapat membuat callback lama mengosongkan state akun baru. Ini bukti kelemahan saat urutan callback disimulasikan, bukan bukti SDK pasti mengirim callback itu setelah unsubscribe.
- Emulator dengan Rules saat ini membuktikan: **whitelist hilang masih mengizinkan pembacaan profil sendiri, tetapi menolak query kelas/operasi staf**. Jadi whitelist hilang saja tidak cukup menjelaskan logout melalui listener profil dengan Rules repository ini.
- Migrasi role lama, verifikasi token, whitelist role yang salah dan eskalasi role ditolak/diizinkan sesuai skenario tes `tests/srs019-rules.test.mjs:46` dan `:183`. Login role lama meminta migrasi (`authService.ts:157`).

### Hipotesis insiden yang belum dibuktikan

Rules yang terpasang berbeda dari repository; project Auth dan Firestore berbeda; profil UID hilang/salah/role lama; email sudah diklik tetapi user/token belum diperbarui; snapshot cache kosong/race registrasi; atau kegagalan listener lain. Gangguan jaringan tidak otomatis membuktikan listener memanggil error: SDK juga dapat menunggu atau memakai cache. Jangan menyatakan semua query permission-denied menyebabkan logout—query data praktikum memakai jalur error tersendiri (`data-praktikum/hooks.ts:66`).

Data minimum untuk menetapkan penyebab insiden:

- Platform, build/commit, waktu kejadian, dan langkah login atau registrasi yang dilakukan.
- Project ID Auth/Firestore dari build tersebut; UID akun (boleh disamarkan secara konsisten), role, keberadaan serta kesesuaian field `users/{uid}`.
- Boolean `emailVerified` setelah `reload` dan klaim `email_verified` setelah refresh; **jangan mengirim JWT, password, atau token penuh**.
- Keberadaan/role whitelist dengan doc ID email lowercase; cek lewat Console/admin, bukan client yang memang dilarang membacanya.
- Rules aktif dan waktu publish, serta error code/message listener profil; urutan callback Auth/profil beserta `exists`, `fromCache`, UID/generasi listener. Saat ini error listener tidak tercatat, sehingga log lama mungkin tidak tersedia.

Perbaikan yang disarankan, **belum diterapkan**: satukan keputusan sesi pada satu sumber; tampilkan loading/retry/error profil alih-alih menganggap semua error sebagai logout; bedakan profil belum selesai, verified belum segar, dan benar-benar signed out; abaikan callback usang. Tetap pertahankan pemeriksaan otorisasi di Rules.

## Matriks Sprint 1–2

Lihat [AUDIT-SPRINT-1-2.md](AUDIT-SPRINT-1-2.md) untuk tabel SRS-001–011 per AC, bukti, gap, dan perubahan yang digantikan Sprint 4. Sumbernya materi pengguna pada permintaan lanjutan.

## Matriks Sprint 3

Nomor AC di bawah mengikuti urutan bullet dalam dokumen sumber.

| SRS | Status | Kriteria terbukti dan bagian yang kurang |
|---|---|---|
| 012 — Halaman Presensi | parsial | AC1–2: route terpisah dan identitas/status sesi di `PresensiScreen.tsx:45`; AC3: `saveAttendance` sukses di emulator; AC4: QR dapat diganti ketik kode dan keduanya validasi lokasi (`:82`, `:113`). Tes `presensi.test.cjs` dan `firestore-rules.test.mjs:534`. Belum uji navigasi/kamera pada perangkat. QR opsional bukan berarti kode juga opsional. |
| 013 — Validasi Lokasi | parsial | AC1–3: koordinat/radius, sesi terbuka, duplikat dan pesan diuji; repository membaca ulang ruang terkini (`attendance.ts:24`), timestamp server dan lokasi privat disimpan atomik. AC4: data rekap memakai attendance live (`hooks.ts:259`, `rekap.ts:7`). Emulator menjalankan penyimpanan produksi; GPS masih sintetis, belum bukti sensor nyata sampai tampilan rekap perangkat. |
| 014 — Lokasi Laboratorium | parsial | AC2–3: nama/koordinat/radius di `laboratories`, dipakai Maps dan presensi. AC1 kini dibagi: konfigurasi ruang/radius oleh Aslab (020), pemilihan ruang jadwal oleh Asprak (024). **Edit Lab yang sudah punya jadwal gagal**: `laboratorium/repository.ts:197` berlawanan dengan `firestore.rules:285`. |
| 015 — Maps Interaktif | parsial | AC1/3: marker dan pilih ruang ada di `LabMap.tsx:41`. AC2: `lokasi.ts:69` memantau posisi sampai unmount. Rendering, pergerakan marker dan izin nyata belum diuji; konfigurasi Maps Android belum ada di `app.json`. Peta interaktif web **belum diimplementasikan**: `LabMap.web.tsx:11` hanya fallback. |
| 016 — Aktivitas Lab | parsial | AC1–3: perhitungan berlangsung/berikutnya dan pembaruan dari data live ada (`aktivitas.ts:23`, `MapsScreen.tsx:39`); logika diuji `kelola-lab.test.cjs` dan `dashboard026.test.cjs`. Informasi sesi mengikuti scope peran Sprint 4 (`hooks.ts:239`), bukan seluruh aktivitas lintas Lab. Marker dan update UI native belum diuji. |
| 017 — Push Kegiatan | parsial | AC1–3: buka sesi, ubah jadwal dan keputusan izin memanggil server **setelah commit**, tes `push-actions.test.cjs` dan `firestore-rules.test.mjs:154`. Penerima diselesaikan server dan transport Expo dimock. Belum ada bukti notifikasi diterima perangkat. Ada celah ketahanan: commit dan pemanggilan callable terpisah (`notifikasi/aksi.ts:34`), sehingga app berhenti di antaranya dapat kehilangan pengiriman; bukan antrean durable berbasis trigger data. |
| 018 — Izin/Kondisi Perangkat | parsial | AC1/3: registrasi, izin ditolak, platform tak didukung dan gagal token diuji mock (`push-registration.test.cjs`, `perangkat-lokasi.test.cjs`). AC2: pesan GPS mati/koordinat/error ada di lokasi Maps dan presensi. Belum uji dialog OS, pemulihan setting/jaringan dan GPS nyata. Notifikasi saat ini meminta izin setelah login praktikan (`NotifikasiContext.tsx:65`), bukan hanya setelah membuka fitur tertentu; perlu review kesesuaian AC1. |

## Matriks Sprint 4

| SRS | Status | Kriteria terbukti dan bagian yang kurang |
|---|---|---|
| 019 — Aslab/Asprak | parsial | AC1: profil staf perlu whitelist + verifikasi, Rules emulator lulus; account Auth dapat tercipta sebelum whitelist lolos. AC2: migrasi diuji dry-run/repeat apply di emulator, data dan UID dipertahankan (`srs019-rules.test.mjs:118`); migrasi tim belum diperiksa. AC3–4: menu/route matrix dan isolasi Rules diuji. Login/restorasi perangkat belum terbukti stabil; bug listener masih ada. |
| 020 — Kelola Lab | parsial | AC1: tambah dan ubah sebelum ada jadwal terbukti; **ubah setelah ada jadwal dan hapus Lab dengan jadwal kosong gagal permission-denied**. AC2: kepemilikan diuji. AC3: peserta/sesi berjalan memblokir hapus; implementasi juga menolak sesi tersimpan yang sudah tidak berjalan (`repository.ts:257`), lebih ketat dari larangan AC. AC4: batas radius/toleransi/nominal diuji. AC5 belum terpenuhi untuk perubahan Lab setelah ada jadwal karena transaksi rollback. |
| 021 — Bulk Lab | parsial | AC1/3/4/5: single/bulk, satu mata kuliah, review edit/terima/tolak/validasi/ringkasan diuji mock `impor.test.cjs:194`. AC2 template CSV punya implementasi web/native (`template.ts:64`) dan kontennya diuji (`impor.test.cjs:181`), tetapi unduh/share/picker serta daftar scroll belum diuji pada perangkat. Persistensi produksi bulk dari layar belum diuji menyeluruh; membuat Lab satuan terbukti emulator. |
| 022 — Praktikan | parsial | AC1–2: single/bulk/template sendiri, lookup NIM/email dan duplikat diuji mock; exact lookup backend + enroll diuji emulator (`srs025-rules.test.mjs:122`). AC3–5: pindah atomik, riwayat, jadwal/presensi tetap, role owner diuji `impor.test.cjs:238` dan `felicia-rules.test.mjs:172`. UI nyata memerlukan callable `cariAkunImpor`, bukan hanya Auth+Firestore; picker/template dan flow UI belum diuji. |
| 023 — Asprak | parsial | AC1: single/bulk/template ada dan mesin diuji mock. AC2–4: target role, sesi terbuka memblokir pindah, histori dan pencabutan scope diuji mock/Rules (`impor.test.cjs:295`, `srs019-rules.test.mjs:87`). Penugasan baru melalui repository produksi berhasil di harness. Belum uji transport callable lookup dan UI pada project sendiri. |
| 024 — Sesi Asprak | terverifikasi | **Lingkup unit + emulator:** AC1 scope kelas/jadwal/sesi; AC2 listener praktikan melihat buka/tutup; AC3 empat status rekap; AC4 keputusan izin tidak membuat attendance; AC5 distribusi/konfigurasi ditolak. Bukti `srs024-rules.test.mjs:34`, `:43`, `:53`, `rekap024.test.cjs:5`, route matrix `auth-roles.test.cjs:81`. Ini bukti perilaku data/otorisasi; tampilan dan koneksi perangkat belum diuji. |
| 025 — Denda | parsial | AC1–2: tepat batas dan +1ms diuji. AC3: timestamp Firestore + kebijakan server WIB. AC4–6: satu denda tetap, retry/concurrency, pembayaran tidak mengubah hadir, izin tidak membuat hadir dan membebaskan denda diuji `srs025-rules.test.mjs:29`, `:45`, `:93`. Harness membuktikan presensi nyata di emulator → handler → denda terbaca. **Pemicu Functions otomatis belum diuji**; handler dipanggil langsung. Kontrak status awal beda dari dokumen: kode `belum_dibayar`, SRS `belum_bayar`. |
| 026 — Dashboard | terverifikasi | **Lingkup unit + emulator:** AC1 ringkasan Lab/peserta/sesi/lokasi/jadwal/histori/keuangan dan AC2 periode WIB diuji `dashboard026.test.cjs:12`, `:20`, `:28`. AC3 listener/isolasi owner diuji `srs026-rules.test.mjs:15`, `:30`. AC4 state loading/error/kosong ada di `DashboardScreen.tsx`, bukan data demo pada jalur Firebase. Belum uji interaksi filter/tampilan di perangkat. |
| 027 — Tagihan/Midtrans | parsial | AC1 detail/nominal di `TagihanScreen.tsx:113`, data/query diuji emulator. AC2/4 backend memakai nominal server dan secret Functions (`pembayaran.ts:29`, `index.ts:16`), tes mock Snap lulus. **AC3 buka Snap nyata lalu kembali ke app belum diuji**. `prakti://pembayaran` di kontrak harus diuji warm/cold start; tidak ada route khusus pembayaran di `src/app` saat ini. Ini risiko routing, bukan klaim deep link pasti gagal. |
| 028 — Webhook | parsial | AC1–4: signature, Status API, mapping, idempotensi, no regression dan larangan client menentukan status diuji (`midtrans.test.cjs`, `srs025-rules.test.mjs:93`). Backend produksi dipanggil langsung dengan Status API/Snap mock. **Belum uji request HTTP webhook yang dideploy dan transaksi Sandbox nyata**; status lokal bukan bukti Midtrans menerima konfigurasi. |
| 029 — Push/Riwayat | parsial | AC1: trigger server dan pemilik penerima diuji mock (`pembayaran-notifikasi.test.cjs:63`). Pending push dikirim saat status Midtrans menjadi pending, bukan saat reservasi order pertama dibuat (`pesan.ts:161`). AC2 field riwayat di `RiwayatPembayaranScreen.tsx:78`; persistensi Firestore diuji pada lapisan data. **AC3 reboot app dan AC4 ketuk notifikasi nyata belum diuji**; pemetaan rute hanya unit test. |
| 030 — Antarmuka | parsial | AC1–3 komponen status/tema/menu ada (`theme/status.ts:10`, `StatusPembayaranBadge.tsx`, `auth/roles.ts:7`). **AC4 gagal:** teks asisten masih muncul `PraktikanSessionPanel.tsx:48`, `PresensiScreen.tsx:190`, `:198`. Nama folder/type lama saja bukan pelanggaran label UI. **AC5 layar 360 dp belum diuji**; export web berhasil tidak membuktikan layout aman. |

### Perilaku sprint lama yang diganti Sprint 4

- `asisten` → `asprak` dengan UID/data tetap; jangan menguji akun lama sebagai role yang masih sah. Migrasi tersedia di `scripts/migrate-srs019.cjs`; bukan auto-migration saat login.
- Whitelist efektif sekarang `staf_terdaftar/{email}: {role}`; whitelist lama tidak cukup. `aslab` mengelola kepemilikan Lab, kebijakan dan distribusi; `asprak` mengelola jadwal/sesi/izin pada Lab penugasan. Kriteria lama “Asisten mengelola semua data/lokasi” harus dinilai dengan pembagian 019/020/024.
- Lab logis adalah `classes`, ruang geografis `laboratories`. Roster dan penugasan memakai ID `classId~uid`; akses Asprak ditentukan `pengampu`, bukan hanya `sessions.asistenId` historis.
- Rekap menjadi tepat waktu/terlambat/izin/belum hadir, dengan status sementara menunggu klasifikasi server. Izin disetujui tidak menjadi hadir; pembayaran juga tidak mengubah hadir.
- Selisih kontrak `belum_bayar` vs `belum_dibayar` adalah ketidaksesuaian, **bukan perubahan sprint yang dapat dianggap otomatis disetujui**. Samakan kontrak dan data migrasi sebelum memakai seed dari dokumen.

## Setup project Firebase sendiri berdasarkan kode

Bagian ini adalah instruksi untuk tahap berikutnya; **tidak dijalankan pada Firebase tim atau project pengguna**. Jangan menjalankan deploy/migrasi apply hanya karena contoh perintah tercantum.

### A. Minimum login dan presensi

1. Pakai Node 22.13+ (audit memakai 22.23.4), `npm ci` di root; install dependency Functions menggunakan Node yang sama. Pastikan `@google-cloud/firestore` benar-benar terpasang, lalu jalankan `npm --prefix functions run typecheck` dan `npm --prefix functions run build`. Tidak ada script `npm test`/`typecheck` di package root; gunakan perintah pada tabel hasil.
2. Buat project Firebase sendiri dan Firestore **Native**, database default. Pilih lokasi database dengan sadar; kode `databaseURL` RTDB bukan lokasi Firestore dan RTDB tidak dipakai alur ini. Aktifkan provider Auth **Email/Password**. Google/phone provider tidak dipakai kode ini. Atur template/action email verifikasi serta authorized domains untuk web yang digunakan.
3. Ganti seluruh objek `firebaseConfig` pada `src/services/firebase.ts:14` dengan config web app project sendiri. Ganti default project `.firebaserc:3`. Jangan hanya mengganti `google-services.json`: Auth/Firestore JS tetap menggunakan objek tersebut. Pertahankan satu project yang sama untuk Auth, Firestore dan Functions.
4. Untuk build Android sendiri, unduh `google-services.json` dari Android app pada project sendiri dengan package yang cocok `app.json:13` (`com.prakti.app` saat ini). Jika mengubah package, konfigurasi Firebase/EAS/Maps juga harus sesuai. Ganti `app.json` owner dan `extra.eas.projectId` dengan EAS milik sendiri saat memerlukan build/push; project EAS berbeda dari Firebase project ID.
5. Buat dua whitelist dengan Console/admin: `staf_terdaftar/<email-aslab-lowercase>` berisi `{role:'aslab'}` dan `<email-asprak-lowercase>` berisi `{role:'asprak'}`. Field email opsional; jika ada, harus lowercase dan cocok. Client tidak dapat membaca/menulis whitelist; itu disengaja. Praktikan tidak memakai whitelist staf.
6. Daftar satu akun tiap peran. Staf: gunakan email yang sama dengan whitelist, isi nama/kode, klik tautan email, lalu **Saya sudah verifikasi · Lanjutkan**. Kode melakukan reload + refresh token dan membuat profil dengan UID yang sama. Akun yang dibuat langsung lewat Console Auth **belum memiliki profil**; seed lewat admin atau selesaikan form registrasi. Profil minimal lengkap: `users/<authUid>` dengan `uid`, `email` persis email Auth, `name`, `role` lowercase, `nimOrCode`, dan `createdAt` timestamp. Jangan simpan password pada Firestore. Praktikan dapat mendaftar langsung. Untuk seed admin staf, tetap verifikasi email; profil saja tidak membuat klaim token verified.
7. Pasang Rules dari `firestore.rules` pada project sendiri dan index dari `firestore.indexes.json` dalam tahap konfigurasi yang diotorisasi. Hindari mode allow-all untuk membuktikan alur. Command tahap berikutnya: `firebase deploy --project <PROJECT_SENDIRI> --only firestore:rules,firestore:indexes`. Tunggu index siap. Rules lokal lulus bukan bukti Rules tim saat ini sama.
8. Login Aslab → Kelola Lab → tambah Lab dan ruang dengan koordinat lokasi demo, radius 10–1000 m, toleransi 0–120, nominal rupiah integer >0. Untuk mempercepat demo, tetapkan kebijakan sebelum jadwal dibuat karena bug edit di atas. Catat classId dan labId yang dihasilkan.
9. Siapkan roster `participants/<classId>~<uid-praktikan>` dan `pengampu/<classId>~<uid-asprak>`. Gunakan UI yang memelihara counter, atau seed admin yang konsisten. **UI penambahan lewat email/NIM/kode memanggil callable `cariAkunImpor`**, sehingga minimum demo yang mencakup distribusi lewat UI juga memerlukan Functions/Blaze. Alternatif demo login+presensi tanpa Functions: seed roster dan assignment sebelumnya lewat Console/admin pada project sendiri; bagian distribusi UI belum dibuktikan dengan alternatif itu.
10. Login Asprak → Data Praktikum → buat jadwal dan sesi di Lab penugasan. Hari jadwal harus cocok tanggal sesi. Gunakan labId ruang yang valid, jam mulai/selesai, tanggal `YYYY-MM-DD`, modul dan keterangan. Buka sesi; pastikan akun praktikan melihat `dibuka`. Praktikan memakai ketik kode agar pengujian awal tidak bergantung kamera; GPS dan radius tetap wajib. Cek timestamp server dan satu attendance, kemudian rekap Asprak. Ulangi kode salah, posisi luar radius, presensi duplikat dan sesi ditutup.

Data minimum jika menyiapkan seed admin (timestamp Firestore, angka sebagai angka, bukan string):

| Path | Field utama |
|---|---|
| `users/<uid>` ×3 | `uid,email,name,role,nimOrCode,createdAt`; role satu aslab, satu asprak, satu praktikan. |
| `staf_terdaftar/<email>` ×2 | `role`; email lowercase sebagai document ID. |
| `laboratories/<room>` | `nama,lat,lng,radiusMeter,aslabUid,createdAt,updatedAt`. |
| `classes/<class>` | `kode,namaLab,namaPraktikum,aslabUid,labId,toleransiMenit,nominalDenda,participantCount,scheduleCount,sessionCount,createdAt,updatedAt`. Counter sesuai isi anak. |
| `participants/<class>~<studentUid>` | `classId,uid,nama,nim,createdAt,updatedAt`; peserta terdaftar pada kelas tersebut. |
| `pengampu/<class>~<asprakUid>` | `classId,uid,nama,kode,email,createdAt,updatedAt`. |
| `classes/<class>/schedules/<schedule>` | `hari,mulai,selesai,ruangan,labId,sessionCount,createdAt,updatedAt`. |
| `classes/<class>/sessions/<session>` | `scheduleId,tanggal,modul,keterangan,status:'belum_dibuka',asistenId:<asprakUid>,topik:null,createdAt,updatedAt`. |

Biarkan aksi buka sesi membuat `sessionCodes` dan aksi presensi membuat `attendance` + `attendanceLocations` atomik; jangan membuat attendance dari client seed. Untuk akun lama, rencanakan migrasi dengan `scripts/srs019-mapping.example.json` (pemilik kelas dan assignments). Tinjau `--dry-run` pada **project sendiri** sebelum `--apply`; audit hanya menjalankannya pada data emulator.

**Blaze:** Auth email/password + Firestore untuk login/presensi dasar dapat dipisahkan dari backend. Akan tetapi deploy Functions membutuhkan Blaze; UI lookup akun, klasifikasi/denda otomatis, pembayaran dan push server memakai Functions. Emulator lokal tidak membutuhkan deploy/Blaze. Lihat [Firebase Functions](https://firebase.google.com/docs/functions/get-started).

### B. Denda otomatis, pembayaran Sandbox

1. Denda muncul otomatis hanya jika `klasifikasiKehadiran` aktif: trigger `attendance/{attendanceId}`. Deploy juga `bebaskanDendaIzin` untuk pembebasan saat izin disetujui (`functions/src/denda.ts:6`). Lab wajib punya kebijakan lengkap; tidak ada nominal fallback server. Perhitungan jam memakai WIB dan waktu hadir server.
2. Backend yang diekspor: `cariAkunImpor`, `kirimNotifikasi`, `buatTransaksi`, `midtransNotifikasi`, `notifikasiDendaDibuat`, `notifikasiPembayaranBerubah`, `klasifikasiKehadiran`, `bebaskanDendaIzin` (`functions/src/index.ts`). Client memakai `getFunctions(app)` tanpa region eksplisit; pertahankan region default yang konsisten atau ubah client/server bersama saat konfigurasi nanti.
3. Gunakan akun Midtrans **Sandbox**, simpan `MIDTRANS_SERVER_KEY` melalui Firebase secret manager untuk project sendiri. Jangan menaruh nilai pada source, EXPO_PUBLIC, app.json atau client. Kode memakai Snap/Status Sandbox (`functions/src/midtrans.ts:17`), bukan production. Client key tidak dibutuhkan oleh alur hosted redirect saat ini.
4. Setelah deployment yang diotorisasi, ambil URL HTTP `midtransNotifikasi` hasil deploy dan daftarkan sebagai Payment Notification URL di Midtrans Sandbox. Endpoint harus dapat menerima POST dari internet; localhost emulator saja tidak dapat menerima webhook Midtrans. Signature dan konfirmasi Status API diwajibkan implementasi. Lihat [panduan webhook Midtrans](https://docs.midtrans.com/docs/https-notification-webhooks).
5. `scheme:'prakti'` sudah ada (`app.json:62`), return URL kontrak `prakti://pembayaran` (`kontrak.ts:61`), browser dibuka dengan `openAuthSessionAsync` (`pembayaranService.ts:63`). Uji callback yang benar-benar diterima Midtrans dan warm/cold start app; saat ini belum ada bukti perangkat. Jangan menganggap browser ditutup/kembali berarti pembayaran success.
6. Uji Sandbox nyata: tagihan terlambat → Snap dengan nominal server → pending → settlement/capture valid → Firestore success/lunas; cek failed/expire, webhook duplikat/terlambat/signature salah, dan attendance tetap sama. Tes audit hanya mengganti API Midtrans dengan mock.

### C. Notifikasi, Maps dan kredensial perangkat

- **Push:** ganti EAS owner/projectId milik sendiri; config plugin expo-notifications sudah ada. Android membutuhkan FCM v1 credentials pada EAS yang sesuai project Firebase native, file google-services yang benar, dan development build. iOS memerlukan bundleIdentifier serta APNs credentials; konfigurasi iOS lengkap belum ada. Kode tidak mendukung push web/Expo Go Android (`registrasiPush.ts:35`). Jangan memasukkan service-account private key ke aplikasi. Ikuti [setup Expo](https://docs.expo.dev/push-notifications/push-notifications-setup/).
- Setelah login praktikan, berikan izin dan periksa status registrasi serta `pushTokens/<uid>` tanpa mencetak token. Backend mengirim melalui Expo Push Service → FCM/APNs (`functions/src/transport.ts`). Uji foreground/background/app tertutup, sesi dibuka, jadwal berubah, keputusan izin, denda, pembayaran pending/success/failed, dan ketukan membuka layar yang benar. Tiket Expo mock bukan bukti delivery perangkat.
- **Maps:** `react-native-maps` sudah terpasang, tetapi app.json belum punya plugin/key Maps. Untuk Android development build sendiri aktifkan Maps SDK for Android dan konfigurasikan API key terbatas package+SHA-1 melalui plugin `react-native-maps` dengan `androidGoogleMapsApiKey` sesuai [dokumentasi SDK 58](https://docs.expo.dev/versions/latest/sdk/map-view/). Rebuild binary. Jangan memakai API key Firebase sebagai key Maps. iOS saat ini memakai MapView tanpa provider eksplisit; default Apple Maps, bukan otomatis Google Maps. Jika memilih Google Maps iOS, perlu konfigurasi/key sendiri.
- Presensi GPS tidak memerlukan rendering Google Maps. Izin expo-location dan kamera sudah dideklarasikan melalui plugin. Uji GPS nyata di dalam/luar radius dan akurasi buruk; web hanya menyediakan daftar ruang sebagai fallback peta. Kredensial/billing Maps dan APNs berbeda dari Blaze Functions; audit tidak memverifikasi status akun billing apa pun.
- **AI opsional:** default endpoint kosong. Mode `EXPO_PUBLIC_AI_API_URL=mock` hanya simulasi keyword, bukan klasifikasi model nyata. Endpoint/kredensial AI tidak diperlukan untuk membuktikan login-presensi; jangan menaruh secret AI di env publik client.

## Tiga blocker demo teratas dan urutan tercepat

1. **Sesi Aslab dapat diputus UI oleh listener profil; penyebab insiden akun tim belum teridentifikasi.** Reproduksi aman: jalankan `node audit-evidence/auth-repro.cjs` dari repository ini; form sukses lalu callback error/absent membuat UI keluar dengan Auth masih masuk. Perangkat nyata: login akun Aslab lalu catat callback profil/metadata dan Rules aktif. Urutan pertama: pastikan project sama, profil lengkap, email/token verified dan whitelist benar; kemudian perbaiki pengelolaan error/listener. Bukti selesai: login dan restart tetap masuk, sementara akun tak berwenang ditolak dengan pesan yang jelas.
2. **Konflik Rules membuat edit/hapus Lab gagal setelah jadwal ada — terbukti emulator.** Reproduksi UI: buat Lab sebagai Aslab, tugaskan Asprak, buat satu jadwal sebagai Asprak, lalu ubah nominal denda sebagai Aslab. `simpanLabPraktikum` ikut mengubah schedules dan mendapat permission-denied; transaksi rollback. Hapus Lab dengan jadwal kosong juga ditolak. Perbaiki kontrak penulisan bersama Rules secara terbatas sesuai kewenangan Aslab; jangan membuka semua tulis jadwal. Sebelum perbaikan, isi konfigurasi final saat Lab baru dibuat agar alur demo utama dapat dibuktikan.
3. **Rantai backend pada project sendiri belum dibuktikan: lookup UI dan denda otomatis bergantung Functions/konfigurasi.** Reproduksi pada project tanpa callable: pencarian email/NIM/kode untuk menugaskan akun gagal; dengan roster seed, presensi bisa tersimpan tetapi denda tidak muncul bila trigger klasifikasi belum aktif. Ini dependency konfigurasi yang terbukti kode, bukan klaim bahwa Functions tim pasti belum dideploy. Urutan tercepat: Node 22 + dependency lengkap → Rules/indexes/project/3 akun → lookup `cariAkunImpor` dan roster/pengampu → buka sesi dan presensi kode+GPS → pastikan trigger membuat tepat satu denda. Sesudah itu baru Midtrans Sandbox dan push perangkat.

Harness alur lengkap yang sudah berhasil: `FIRESTORE_EMULATOR_HOST=127.0.0.1:18087 node audit-evidence/flow-repro.cjs` dengan emulator aktif. Script menjalankan fungsi repository produksi dan Rules; akun/token Auth adalah mock emulator, GPS sintetis, dan pemicu denda dipanggil langsung. Hasil ini belum membuktikan email verification nyata, trigger delivery, callback pembayaran, push diterima, Maps native, atau UI 360 dp. Matriks Sprint 1–2 kini dilengkapi dalam AUDIT-SPRINT-1-2.md. Hasil sesudah perbaikan dan trigger otomatis ada di PERBAIKAN-DEMO.md.
