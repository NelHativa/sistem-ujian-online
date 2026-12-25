# CONTEXT.md

Catatan kerja yang hidup untuk melanjutkan proyek antar sesi Claude Code dan antar anggota tim. Panduan teknis ada di `CLAUDE.md`. Rencana versi full ada di `docs/ROADMAP-VERSI-FULL.md` dan `docs/PEMBAGIAN-TUGAS.md`. Catatan persiapan demo November (mkcert, firewall WSL, checklist) sudah diarsipkan di `docs/arsip/demo-2026-11.md`. Perbarui file ini di akhir setiap sesi dengan `/handoff`.

## Fokus saat ini

**Versi full, server di VPS** (diputuskan 7 Des 2026). Fondasi Raka, gelombang 1–2 Jo, dan fitur guru Gusti sudah ada di `main` (PR #6 dan #7). Sejak 10 Des, Jo mengerjakan perbaikan dari `docs/List Problem 3.md` di branch `beta.6`. Sejak 12 Des, saran fitur dicatat di `docs/PERMASALAHAN-DAN-SARAN.md`; Saran #1 dan #2 dikerjakan Gusti dan sudah masuk `main` fork `Falih16` lewat PR #2. Sejak 13 Des, Gusti mengerjakan butir List Problem 3 yang pemiliknya hanya Gusti, di empat branch bertumpuk `gusti/guru-*` (lokal, belum di-push). Sejak 15 Des, Jo bekerja di branch `beta.8` (= `Anak-CFO-ini-lagi-brach` + README): sisa tugas murid, Jo #10 (test integrasi), dan perbaikan ruang tunggu dari `beta.7`. Pada 17–18 Des, seluruh sisa bagian Raka (admin & server) dikerjakan di laptop Jo di atas `beta.8`, karena Raka menyerahkan pekerjaannya ke Jo dan akan memeriksanya nanti. Hasilnya di-commit Jo sebagai `08ee346` (18 Des malam) dan di-push ke branch baru **`beta.9`**, yang sejak itu menjadi branch kerja Jo (lihat bagian Raka dan Log sesi 18 Des). Sejak 17 Des, di salinan ZIP `beta.8` tanpa `.git` di laptop Gusti, dibuat alat komentar UI sementara dan dikerjakan 29 perbaikan tampilan dari komentar pengguna di `docs/komentar-ui.md`; hasilnya masuk git sebagai `888e509` di branch **`beta.10`** (lihat bagian Gusti). Pada 22 Des, `origin/beta.10` di-merge ke `beta.9` lokal Jo, sehingga pekerjaan admin dan perbaikan tampilan kini ada di satu branch (lihat Log sesi 22 Des, merge). Hasilnya di-commit Jo sebagai `bd5d4a8` dan di-push sebagai branch baru **`beta.11`**, yang kini menjadi branch kerja Jo dan dasar garis lurus untuk tim. Di `beta.11`, semua butir kode `docs/List Problem 3.md` diselesaikan pada 22 Des (lihat Log sesi 22 Des, List Problem 3).

## Status terkini

_Terakhir diperbarui: 2026-12-25 (Gusti, Saran #9–#13 di `beta.12`, belum di-commit; sebelumnya Gusti 24 Des, komentar UI 30–56, di-commit `102c554`; sebelumnya Jo 22 Des, Saran #3–#8 foto hitungan, kumpul, dan gestur iPhone di `beta.11`; sebelumnya Jo 22 Des, sisa List Problem 3 dan merge `origin/beta.10`)_

**Git** (repo `NelHativa/sistem-ujian-online`; nama remote-nya berbeda per laptop, lihat Lingkungan)
- `main` di `5f756c2` (merge PR #7 `like-a-dragon`), sudah memuat PR #6 (fitur guru Gusti) dan gelombang 1–2 Jo (`58a6fe0`). PR #6 dan #7 digabung langsung ke `main`.
- `god-is-good` masih di `4d97f35` dan tertinggal 17 commit dari `main` (tidak punya commit sendiri). Aturan "bercabang dari `god-is-good`" (8 Des) tidak lagi diikuti dalam praktik; lihat Pertanyaan terbuka.
- **`beta.6`** (branch kerja Jo, 10 Des) = `main` + `fd3f818` (`docs/List Problem 3.md`) + `b470b99` (perbaikan P3 Kelompok 1) + `df2b0fb` (P3-45, P3-52, P3-09) + `bdeca06` (`PETA-PROYEK.html` dan tautannya di `README.md`). Semuanya sudah di-push ke `origin/beta.6`, dan working tree bersih (11 Des).
- **Branch `2` di fork `Falih16/sistem-ujian-online`** (laptop Gusti, 9 Des): fitur guru Gusti, yang sebelumnya berjalan di SQLite, digabung dengan `like-a-dragon` (`6c6186a`, yaitu `god-is-good` ditambah commit gelombang 1–2 Jo `58a6fe0`) lewat merge `9d8da6c`. Sesudahnya ada commit penyesuaian: `190bd1b` (konsep skema), `c3b34bf` (foto hitungan), `140b02a` (acak soal), `1c32629` (kolom Json), dan commit dokumen. `origin/2` ada di `140b02a`, dan commit sesudahnya belum di-push. Belum ada PR ke `god-is-good`.
- **Folder `~\Downloads\sistem-ujian-online-beta.6\sistem-ujian-online-beta.6` di laptop Gusti** (dulu salinan ZIP tanpa `.git`) kini berupa repo git dengan `origin` = fork `Falih16/sistem-ujian-online`, tanpa remote repo tim. `main` = `origin/main` di `d3b3551` (13 Des). Isinya: PR #1 (branch `2`), PR #2 (`beta.6`, commit `aba342a` 12 Des, berisi Saran #1 dan #2), `6af342f` (logo YASPEND dan favicon), dan `d3b3551` (typecheck CI untuk impor gambar). Belum dicek apakah isi ini sudah sampai ke repo tim `NelHativa`.
- **Empat branch bertumpuk perbaikan List Problem 3 bagian Gusti** (14 Des, lokal, **belum di-push**): `main` → `gusti/guru-akses-guru` (`f930511`) → `gusti/guru-nomor-soal` (`87056ad`) → `gusti/guru-rekap-ringan` (`65ff22d`) → `gusti/guru-kerapian` (`2774524`). Setiap branch memuat branch sebelumnya, jadi PR-nya harus digabung berurutan. Isinya ada di tabel bagian Gusti. Working tree bersih, kecuali `CONTEXT.md` ini yang belum di-commit.

- **Merge `beta.7` → `Anak-CFO-ini-lagi-brach`** (14 Des malam): `beta.7` (`5c83682`, fitur admin berbasis SQLite) di-merge ke `Anak-CFO-ini-lagi-brach` sebagai `ab425b6` dan sudah di-push. Rinciannya di Log sesi 14 Des (Raka).
- **`beta.8`** (branch kerja Jo) = `ab425b6` + `02d7469` dan `5fd42eb` (README) + `a2130f1` (perubahan bagian murid 15 Des) + **`08ee346`** (pekerjaan admin 17–18 Des: 248 file, termasuk dua migrasi baru dan `CONTEXT.md`). Satu file dipindah di commit itu: `src/components/admin/data/kirimData.ts` → `src/components/kirimData.ts`.
- **`beta.9`** (branch kerja Jo sejak 18 Des malam) = `beta.8` lokal, yaitu sampai `08ee346`, dan sudah di-push (`origin/beta.9` = `08ee346`). `origin/beta.8` masih di `a2130f1`, sehingga `beta.8` lokal tercatat 1 commit di depan remote-nya; isinya sudah ada di `beta.9`, jadi tidak perlu di-push lagi. Per 22 Des, `beta.9` lokal ada di `bd5d4a8` (merge `beta.10`) dan 6 commit di depan `origin/beta.9` (`f4f1215`); isinya sudah di-push lewat `beta.11`.
- **`beta.11`** (branch kerja Jo sejak 22 Des) = `bd5d4a8` ("Perbaikan bentrok beta.9 dan beta.10": merge `f4f1215` + `888e509`, memuat semua isi `origin/beta.10`) + `23be718` (perapian butir C List Problem 3) + `18d0fba` (putaran kedua List Problem 3 dan dokumen), semuanya sudah di-push. Lalu `1366ea2` (Saran #3–#8, 22 Des; lihat bagian Jo). Semuanya sudah di-push (`origin/beta.11` = `1366ea2`), working tree bersih. `origin/beta.10` (`888e509`) sudah tercakup, jadi `beta.10` bisa maju ke `beta.11` tanpa konflik.
- **`beta.12`** (branch kerja Gusti sejak 25 Des, folder `C:\Users\ASUS\Downloads\sistem-ujian-online-beta.11\sistem-ujian-online-beta.11`, kini repo git dengan `origin` = repo tim `NelHativa`) = `beta.11` (`af0de65`) + `102c554` (komentar UI 30–56), sudah di-push. `origin/beta.13` menunjuk commit yang sama. Di atasnya, perubahan Saran #9–#13 **belum di-commit** (38 file termasuk dokumen, ditambah `CONTEXT.md` ini).
- Branch lokal di laptop Jo (15 Des): `main` tertinggal 26 commit dan `beta.7` tertinggal 1 (`git fetch origin main:main beta.7:beta.7`); `beta.6` punya 10 commit lokal yang belum di-push (merge `main`, `793b5a3`); `Anak-CFO-ini-lagi-brach` 1 commit di depan remote-nya (commit README itu sudah ada di `beta.8`). Ada branch lokal bernama `origin` (`5f756c2`, isinya sudah di `main`) yang membingungkan dan aman dihapus dengan `git branch -d origin`.
- **Folder ZIP `C:\Users\ASUS\Downloads\sistem-ujian-online-beta.8\sistem-ujian-online-beta.8` di laptop Gusti** (17–22 Des): salinan `beta.8` **tanpa `.git`**, jadi `git status`/`git diff` tidak bisa dipakai. Isinya sudah memuat perubahan Jo 15 Des yang belum di-commit (mis. `tests/integrasi/`, `src/lib/jeda.ts`, migrasi `20261214193031_konsep_jo_ruang_tunggu`). Di atasnya ada alat komentar UI dan perbaikan komentar 1–29 yang **belum masuk git mana pun**; daftar file-nya di bagian Gusti. `package-lock.json` dan `next-env.d.ts` bertanggal 17 Des karena `npm install` dan build, bukan karena perubahan sesi ini; bandingkan dengan git sebelum ikut di-commit.

**Lingkungan lokal**
- Laptop Jo (WSL, `origin` = repo `NelHativa`, tanpa remote `upstream`):
  - PostgreSQL 18.6 dipasang lewat apt (bukan Docker), user/DB/password `ujian`, sesuai `.env.example`. Nyalakan dengan `sudo service postgresql start` bila mati setelah WSL restart.
  - `.env` sudah memakai PostgreSQL. `.env` SQLite lama dicadangkan di `~/env-sistem-ujian.sqlite-lama` (di luar repo).
  - Migrasi awal sudah diterapkan (`db:deploy`) dan data contoh sudah diisi (`npx tsx prisma/seed.ts`). `npm run dev:reset` ditolak Prisma bila dijalankan oleh AI tanpa persetujuan eksplisit; jalankan sendiri bila perlu.
  - Halaman admin sesi (`PengawasSesi`) yang sebelumnya error di SQLite sudah jalan.
  - Semua migrasi sampai `20261214193031_konsep_jo_ruang_tunggu` sudah diterapkan di DB lokal (15 Des; `prisma migrate status` up to date). Setelah `git pull` yang mengubah `prisma/schema/`, jalankan `npm run db:deploy` **lalu** `npm run db:generate` (deploy tidak membuat ulang client); tanpa itu penjadwal error `Unknown field ...` dan Pantau 500 `Invalid time value` (terjadi 15 Des). Langkahnya kini di `README.md`. Data lokal sudah tidak segar: sesi 1 ditutup penjadwal pada 10 Des, dan ada **sesi uji 5** (paket 4, kelas XI IPS 2, 10 Des 15:00–16:30) dengan peserta 0081230021 dan 0081230022 yang sudah mulai/kumpul. Jalankan `npm run dev:reset` sendiri untuk data contoh yang segar.
  - Uji coba bersama (10 Des): Raka dan Gusti membuka `npm run dev` yang berjalan di laptop Jo lewat LAN, di `http://192.168.1.10:3000`; sejak 15 Des IP-nya **`192.168.1.14`**. IP itu diberi router lewat DHCP (Ethernet, gateway/DHCP `192.168.1.1`), jadi bisa berubah saat pindah jaringan atau router di-restart; cek dengan `hostname -I`. WSL memakai `networkingMode=Mirrored` (`.wslconfig` di Windows), jadi IP WSL = IP Windows. Bila perangkat lain tidak bisa membuka, buat aturan firewall Hyper-V `WSL-Ujian-SMAS` (perintahnya di `docs/arsip/demo-2026-11.md`).
  - Semua data uji coba bersama tersimpan di laptop Jo: PostgreSQL (`/var/lib/postgresql/18/main`, ~10 MB) dan `data/uploads/` (gambar soal dan foto hitungan). `npm run dev:reset` ikut menghapus data yang dimasukkan Raka dan Gusti, jadi kabari mereka dulu.
  - `npm run dev:https` memakai port **3000** (`next dev --experimental-https`, sertifikat bawaan Next.js hanya untuk `localhost`). Port 3443 dan sertifikat mkcert untuk `192.168.18.100` di arsip demo sudah tidak berlaku; buat ulang mkcert untuk `192.168.1.10` bila HP perlu HTTPS (Wake Lock).
  - **Migrasi `20261217150000_admin_versi_full` dan `20261217160000_isi_ringkasan_pantau` belum diterapkan ke DB `ujian`** (18 Des). Keduanya hanya diterapkan dan diuji di DB sementara `ujian_raka`. Sebelum `npm run dev` dengan kode working tree ini, jalankan `npm run db:deploy` lalu `npm run db:generate`. Cadangan DB `ujian` sebelum pekerjaan admin ada di scratchpad Claude (`ujian-sebelum.dump`, folder `/tmp`, tidak permanen).
  - DB sementara `ujian_raka` dan `ujian_raka_bayangan` dibuat untuk test pekerjaan admin. Sejak 22 Des `ujian_raka` (semua migrasi) dipakai Claude untuk test integrasi, dengan `UPLOAD_DIR` di folder sementara di luar repo, karena DB `ujian` belum punya dua migrasi 17 Des. Hapus (`DROP DATABASE`) setelah DB `ujian` dimigrasi.
  - **17 Des, Claude menjalankan `prisma/seed.ts` lama**, yang ikut menghapus `data/uploads/g3-1796908996452-510ca2ca.jpg` (gambar soal "Siapa itu ambatukam", paket 6 PTS Sejarah Indonesia, guru Maria Sitompul). File itu tidak bisa dipulihkan; mungkin ada file lain tak terujuk yang ikut hilang. `jaring-makanan.svg` sudah dipulihkan. Seed kini tidak lagi menghapus file unggahan, tetapi anggota tim yang masih memakai kode lama jangan menjalankan `seed:dev`/`dev:reset` bila ada gambar penting.
  - Server uji Claude: `COOKIE_SECURE=0 TZ=Asia/Jakarta npx next start -H 127.0.0.1 -p 3917` setelah `npm run build`. Jawaban captcha dibaca dari tabel `Captcha` lewat `psql` (`PGPASSWORD=ujian psql -h localhost -U ujian -d ujian`). Browser bawaan Claude tidak tersedia di laptop ini, jadi tampilan tidak bisa dicek oleh Claude.
- Laptop Raka (WSL): `origin` = fork, `upstream` = repo `NelHativa`. Sejak 9 Des PostgreSQL berjalan lewat Docker (`PORT_DB=5433 npm run db:up`), karena port 5432 dipakai container proyek lain. Migrasi + data contoh sudah diterapkan. `.env` masih SQLite; perintah dijalankan dengan `DATABASE_URL="postgresql://ujian:ujian@localhost:5433/ujian?schema=public"` inline. Port 3100 juga dipakai aplikasi lain; server uji Claude memakai 3917. Raka bekerja di branch `like-a-dragon` tanpa commit (Raka sendiri yang commit dan push).
- Laptop Gusti (Windows 11, `origin` = fork `Falih16/sistem-ujian-online`, `nelhativa` = repo tim):
  - PostgreSQL 18 dipasang lewat apt di WSL (distro `Ubuntu-26.04`), user/DB/password `ujian`. Node berjalan di Windows dan menyambung ke `localhost:5432`.
  - Distro WSL berhenti sendiri bila tidak ada proses yang memakainya, dan `localhost:5432` ikut putus. PostgreSQL menyala lagi tanpa sudo begitu distro dinyalakan (systemd), mis. dengan `wsl -d Ubuntu-26.04 -- true`. Selama bekerja dengan DB, biarkan satu terminal WSL terbuka.
  - Skrip npm memakai Git Bash (`npm config set script-shell "C:\Program Files\Git\bin\bash.exe"`), karena awalan `TZ=Asia/Jakarta` di `package.json` gagal di cmd.
  - Ketiga migrasi (sampai `20261208134447_konsep_gusti_gelombang1`) sudah diterapkan, dan data contoh sudah diisi. Cadangan versi SQLite ada di tag lokal `cadangan/sqlite-824065f`. Sejak 17 Des, DB `ujian` ini sudah sampai `20261214193031_konsep_jo_ruang_tunggu` (lihat folder ZIP `beta.8` di bawah).
  - Jangan `npm run build` selagi `npm run dev` berjalan di folder yang sama: keduanya memakai `.next`, dan server dev lalu membalas 500 (terjadi 12 Des). Pemulihannya: hentikan dev, hapus `.next`, lalu `npm run dev` lagi.
  - Server uji Claude di laptop ini: salinan proyek di folder scratchpad Claude (`node_modules` lewat junction, dilepas dengan `cmd /c rmdir`, jangan `rm -r`), `npm run build`, lalu `next start` di 127.0.0.1:3917 dengan `PENJADWAL_TERPISAH=1 COOKIE_SECURE=0`. Jawaban captcha dibaca lewat skrip Prisma kecil (tidak ada `psql` di Windows). Browser bawaan Claude tidak tersedia, tetapi Edge headless lewat DevTools protocol bisa dipakai untuk screenshot, klik, dan cetak PDF. Selama pengujian, distro WSL dijaga hidup dengan `wsl -d Ubuntu-26.04 -- sleep 1200` di latar belakang.
  - Data lokal (12 Des): paket yang bisa diekspor PDF hanya paket 2 (Final, guru `161234567890`, sesi 4 ditutup) dan paket 4 (Final, Maria, sesi 1 ditutup). Tidak ada paket Final yang berisi rumus atau gambar; gambar hanya ada di paket 1 (Draf, Rina).
  - Uji ke DB tanpa server (13–14 Des): route handler dipanggil langsung dari file vitest sementara `tests/_*.test.ts` ke PostgreSQL lokal (mis. uji paralel penomoran soal, pembanding riwayat kunci, snapshot rekap/leger/analisis). File itu disimpan di scratchpad Claude dan tidak di-commit. Suite biasa dijalankan dengan `npx vitest run --exclude "tests/_*"` bila file sementara sedang ada di `tests/`. Data uji (soal, log kunci, peserta susulan) dihapus lagi, dan tanda `harusGantiPassword` guru id 2 yang dipasang sementara sudah dikembalikan ke `false`.
  - Folder ZIP `beta.8` (sesi komentar UI 17–22 Des):
    - Setelah `npm install`, Prisma Client tidak terbentuk dan semua halaman membalas 500 sampai `npm run db:generate` dijalankan (17 Des).
    - DB lokal `ujian` (PostgreSQL di WSL `Ubuntu-26.04`) kini sudah sampai `20261214193031_konsep_jo_ruang_tunggu`: dua migrasi `20261214120000_toleransi_sesi_password_teks` dan `20261214193031` diterapkan 17 Des dengan `npm run db:deploy` atas persetujuan Gusti. Isi DB per 22 Des: 40 siswa, 6 sesi, dan `Pengaturan.judulLogin` = "Ujian Akhir Semester Tahun Ajaran 2026/2027" (diisi Gusti 18 Des). Clone git `beta.6` dan branch `gusti/guru-*` di laptop ini migrasinya hanya sampai `20261208134447` dan kemungkinan memakai DB yang sama: kodenya tidak tahu toleransi per sesi (toleransi kumpul global sudah dipindah migrasi), dan `npm run db:migrate` di sana akan melihat riwayat migrasi yang berbeda sehingga Prisma bisa meminta reset. Tarik kedua migrasi itu dulu, atau pakai DB terpisah.
    - `.env` berisi `KOMENTAR_UI=0` sejak 22 Des (alat komentar disembunyikan; isi `1` lalu jalankan ulang `npm run dev` untuk memakainya lagi).
    - Server uji Claude: salinan proyek di scratchpad Claude dengan DB terpisah `ujian_uji_komentar` (`prisma migrate deploy` + `npx tsx prisma/seed.ts`), `npx next dev -H localhost -p 3917` dari jalur `C:/…` (jalur `c:\` huruf kecil membuat React termuat dua kali), dan Edge headless lewat DevTools protocol. Salin `node_modules` dengan `robocopy` **tanpa** `/XD data`, karena folder `data` di dalam paket (`fast-check`, `caniuse-lite`, dll.) ikut terlewat. Di Git Bash, pakai `MSYS_NO_PATHCONV=1` agar argumen `/guru/...` tidak diubah jadi jalur Windows. vitest tidak membaca `.env`, jadi `DATABASE_URL` diekspor manual. DB uji, salinan, dan profil Edge dihapus setelah setiap putaran.
- `data/ujian.db*` dan `.next/` lama adalah sisa demo 26 Nov dan tidak dipakai lagi.

## Status per bagian

Setiap orang memperbarui bagiannya sendiri. Nomor tugas mengikuti `docs/PEMBAGIAN-TUGAS.md`.

### Raka: admin & server

Dianalisis 7 Des 2026 dari kode di branch `god-is-good`.

| # | Tugas | Status |
|---|---|---|
| 1–2 | PostgreSQL + migrasi, skema banyak file | Kode selesai dan ditinjau (`prisma/schema/`, migrasi awal, `docker-compose.yml`, `src/lib/kolomJson.ts`). Kolom untuk fitur #9–#17 sudah ada di skema. Migrasi dan seed belum diuji di DB |
| 3 | Transaksi penutupan sesi | Kode selesai dan ditinjau (`tutupSesi`, `kumpulkanPeserta` di `src/lib/penutupan.ts`; kumpul siswa dan paksa kumpul bersyarat). Balapan nyata belum diuji di DB |
| 4 | Penjadwal terpisah | Kode selesai dan ditinjau (`scripts/penjadwal.ts`, `PENJADWAL_TERPISAH`, detak di `StatusLayanan`) |
| 5 | WIB | Selesai dan ditinjau (zona eksplisit, `TZ=Asia/Jakarta` di script, `tests/waktuWib.test.ts`) |
| 6 | Hapus jalur demo | Selesai dan ditinjau (9 Des): `dev:reset`/`seed:dev` + penjaga produksi (`scripts/penjaga-dev.ts`), `npm run setup` (`scripts/setup-produksi.ts`) |
| 7 | Reverse proxy + Let's Encrypt | Selesai dan ditinjau (9 Des): `deploy/Caddyfile`, `deploy/systemd/`, `docs/DEPLOY-VPS.md`. Aplikasi produksi lewat `npm run start:produksi` (hanya 127.0.0.1) |
| 8 | CI | Selesai dan ditinjau (9 Des): `.github/workflows/cek.yml`. Kerangka test integrasi belum dibuat |
| 9 | Data master (CRUD, import Excel) | Selesai (CRUD, impor, kartu peserta sejak 9 Des). **18 Des, di-commit `08ee346`:** kelola akun admin per orang (`src/lib/akunAdmin.ts`, `api/admin/admin/**`, `FormAdmin.tsx`; password acak 16 karakter ditampilkan sekali; username admin tidak peka huruf besar-kecil), toggle sembunyikan password semua siswa (default tersembunyi, `PasswordSiswa.tsx`, `api/admin/siswa/password`), periode semester Ganjil/Genap per tahun ajaran dengan kalender (`aturanPeriode.ts`, `periode.ts`, `api/admin/periode/**`), kenaikan kelas lewat templat `.xlsx` + pratinjau + konfirmasi (`/admin/data/kenaikan`, `kenaikanKelas.ts`, `excelKenaikan.ts`, `terapkanKenaikan.ts`), ekspor nilai setahun (`eksporNilai.ts`, `api/admin/ekspor-nilai`), dan purge tahun ajaran bertahap (`purgeTahunAjaran.ts`, `api/admin/purge`). Semua khusus Admin Utama |
| 10 | Atur jam | **18 Des, di-commit `08ee346`:** ubah jam per sesi (`src/lib/ubahSesi.ts`, `PATCH api/admin/sesi/[id]`, tombol Ubah jam di Pantau). Jam mulai terkunci setelah ujian dimulai; jam selesai bisa diubah sampai sesi ditutup; layar siswa mengikuti lewat detak. **Tanpa perpanjangan per siswa** (ditolak pemilik), kolom `tambahanMenit` dibiarkan tidak dipakai |
| 11 | Edit/hapus sesi, jadwal massal | **18 Des, di-commit `08ee346`:** edit sesi `/admin/sesi/[id]/ubah` (paket/kelas hanya sebelum ruang tunggu dibuka), hapus sesi selama belum ada siswa masuk (`HapusSesi.tsx`, `DELETE api/admin/sesi/[id]`), jadwal massal `/admin/sesi/massal` (maks 50 baris, semua-atau-tidak, peringatan bentrok kelas/pengawas/paket Draf, `sesiMassal.ts`, `peringatanSesi.ts`, `bentrokSesi.ts`). Logika bersama di `src/lib/sesiAdmin.ts` |
| 12 | Ruang & pengawas | **18 Des, di-commit `08ee346`:** ruang diisi admin, tampil di jadwal/Pantau/Mengawas, dan jadi isian awal berita acara |
| 13 | Backup | Ditunda ke paling akhir (keputusan 17 Des, `docs/PEMBAGIAN-TUGAS.md`). Halaman kesehatan menampilkan "Backup: belum diatur" |
| 14 | Halaman kesehatan | **18 Des, di-commit `08ee346`:** `/admin/kesehatan` (Admin Utama), `kesehatan.ts`, `aturanKesehatan.ts`, `PanelKesehatan.tsx` |
| 15 | Pengaturan baru (sirine, jendela unggah) | Sudah dibuat Jo (8 Des: `suaraSirine`, `durasiUnggahFotoMenit`). Cache `getPengaturan()` 15 detik (18 Des) |
| 16 | Keamanan login | **Selesai, belum di-commit, diuji lewat API di PostgreSQL (9 Des)**: batas percobaan per akun 5/15 mnt (kunci per id akun, NISN/NIS berbagi) dan per IP 100/15 mnt (`src/lib/batasLogin.ts`, tabel `PercobaanLogin`), akun nonaktif ditolak dan sesinya berakhir, cookie `secure` di produksi (`COOKIE_SECURE=0` untuk uji HTTP) + SameSite strict untuk staf, header keamanan di `next.config.ts`, panjang password siswa 8/guru 10/admin 12, wajib ganti password (`harusGantiPassword`, halaman `/ganti-password/[peran]`, API staf menolak 403). Reset password guru memasang wajib ganti; siswa tidak (password awal siswa tetap tanggal lahir, keputusan Raka 9 Des) |
| 17 | Pantau lebih ringan | **18 Des, di-commit `08ee346`:** Pantau membaca ringkasan `PesertaSesi.jumlahDijawab/aktivitasKode/aktivitasWaktu` (diisi route `jawaban`, `catatLog`/`tulisLog`, `kumpulkanPeserta`; migrasi `20261217160000_isi_ringkasan_pantau` mengisi data lama), 6 query per putaran (dulu 8–9), polling berhenti saat tab tersembunyi (`pollingTampak.ts`), tanda "di ruang tunggu" |
| 18 | Log admin mengikuti log minimal | **Selesai, belum di-commit (9 Des)**: `KODE_PELANGGARAN` = hanya `KELUAR_TAB`; PrintScreen/layar penuh tampil sebagai catatan lama; sheet Pelanggaran Excel tanpa kolom Tangkapan Layar/Sirine, ditambah kolom Kunci Layar |
| 19 | Hapus teks "demo" | Selesai dan ditinjau (9 Des) |
| 20 | Test hak akses admin, penutupan sesi | **18 Des, di-commit `08ee346`:** test hak akses admin, penjaga admin, balapan `tutupSesi` vs ubah jam, jadwal massal, purge, kenaikan, pembersihan, dan lain-lain. Total suite 914 test (74 file), lolos di WIB dan UTC |
| P3-08 | Pembersihan data dan retensi | **18 Des, di-commit `08ee346`:** log siswa dihapus otomatis 7 hari setelah nilai kelas dikunci (riwayat nilai/kunci tidak), kartu "Pembersihan data" di `/admin/beranda` (gambar tak terpakai, sesi login nonaktif, foto hitungan; semuanya > 14 hari), aksi per sesi dengan kotak centang. `retensi.ts`, `pembersihan.ts`, `penyimpanan.ts`, penjadwal sekali per jam (`penutupan.ts`) |
| Lain | Kelas saat ujian, sesi lintas grup, bug | **18 Des, di-commit `08ee346`:** `PesertaSesi.kelasId` (kelas saat ujian; semua rekap/leger/nilai membacanya), sesi lintas grup dilarang (`periksaSatuGrup()`), `aksesSesiInduk()`, `galatApi.ts` (`bacaBodyJson`), `idDariUrl`, `kirimJson`, captcha atomik, gambar soal untuk siswa, dan butir List Problem 3 bagian Raka |

**Pekerjaan admin 17–18 Des (sesi Jo, diserahkan Raka):** dibagi empat subbagian (A: kelas saat ujian, periode, bug, hak akses; B: akun admin, password, kenaikan kelas, purge; C: ubah/hapus sesi, jadwal massal; D: Pantau, pembersihan, kesehatan), delapan task A1–D2. Setiap task dikerjakan subagen, ditinjau subagen lain, lalu diperbaiki. Semua sudah lolos tinjauan per task. **Tinjauan akhir menyeluruh belum dilakukan.** Hasil uji terakhir: typecheck lolos, 914/914 test di WIB dan UTC, build lolos. Belum ada yang dicoba di browser atau HP, dan templat Excel kenaikan belum dibuka di Excel sungguhan.

File milik orang lain yang ikut berubah dan perlu ditinjau pemiliknya:
- **Jo:** `pengelolaSimpan.ts` (409 kini hanya membuang antrean bila `SUDAH_KUMPUL`; antrean dikirim lagi bila jam diperpanjang), `AlurUjian.tsx`, `LayarUjian.tsx` (pita "jam selesai diubah" dan "N jawaban belum tersimpan"), `UnggahHitungan.tsx`, `ujian/page.tsx` (`SegarkanBerkala`), route `mulai`, `kumpul`, `jawaban` (kunci baris peserta + hitung ulang `jumlahDijawab`), GET ujian (cap ulang `masukRuangTungguAt` dan `lastSeen`), `ujianSiswa.ts`, `faseUjian.ts`, `jeda.ts`. **Perlu keputusan Jo:** jam ruang tunggu kini juga disinkronkan lebih dari 5 menit sebelum jam mulai (sekitar sekali per menit per siswa; ±17 GET/detik per 1.000 siswa), berbeda dari keputusan 15 Des.
- **Gusti:** route dan halaman `mengawas`, route nilai guru (log ditulis di transaksi yang sama), halaman koreksi (keterangan foto yang sudah dihapus), `excel.ts`, `kunciNilai.ts`.

Temuan kecil yang ditampung untuk gelombang perbaikan akhir (belum dikerjakan):
- Setelah jam mulai diundur, paket/kelas masih bisa diganti walau ada siswa yang sudah memasukkan token (`ubahSesi.ts`).
- `SegarkanBerkala` di beranda siswa menyala untuk sesi mendatang kapan pun; batasi ke 7 hari.
- Pita "jawaban belum tersimpan" bisa tertutup layar "Waktu berakhir".
- `peringatanSesi.ts` `muatSesiAda` tanpa `orderBy`, sehingga sidik peringatan bisa berbeda urutan dan memicu 409 palsu.
- Route `kumpul` menulis log lewat `prisma.logAktivitas.create` langsung (menyimpang dari konvensi `catatLog`/`tulisLog`).
- Celah kecil antara cek rujukan dan penghapusan gambar soal (diterima); kueri kandidat retensi makin berat seiring jumlah log; dua test API pembersihan bisa gagal sesekali bila penjadwal `npm run dev` tim menyapu data uji pada saat yang sama.

**Catatan ketergantungan dari Jo (8 Des), mohon ditinjau Raka setelah pull:**
- Jo membuat **konsep skema** langsung di tugasnya (sesuai keputusan 8 Des), lalu Raka meninjau dan menyesuaikannya lewat GitHub. Sudah dibuat di migrasi `prisma/schema/migrations/20261207193801_konsep_jo_gelombang2/` (hanya menambah kolom dan tabel), setiap kolom diberi komentar "Konsep Jo 8 Des 2026":
  - `PesertaSesi.terkunciSampai` (kunci layar pelanggaran, Jo #4/#7)
  - `PesertaSesi.percobaanToken`, `PesertaSesi.tokenTerkunciSampai` (batas percobaan token, Jo #6)
  - `PaketSoal.acakSoal` (default `false`) dan `PaketSoal.acakOpsi` (default `true`) (Jo #1; sakelarnya di editor Gusti #4, belum dibuat)
  - `SesiUjian.durasiUnggahMenit Int?` (null = default Pengaturan) dan model baru `LampiranHitungan` (Jo #2)
- Setelan global baru di `Pengaturan` (kunci-nilai, tanpa migrasi): `suaraSirine` (default mati) dan `durasiUnggahFotoMenit` (default 15), lengkap dengan isian di `FormPengaturan.tsx` dan validasi di `api/admin/pengaturan`. Ini mengerjakan sebagian Raka #15.
- File Raka yang ikut diubah Jo (mohon ditinjau): `api/admin/pengaturan/route.ts`, `api/admin/sesi/[id]/aksi/route.ts` (aksi `ATUR_DURASI_UNGGAH`), `src/lib/pantau.ts` (`unggahHitungan` di respons pantau), `src/components/admin/Pantau.tsx` (kontrol durasi unggah, mode ADMIN dan PENGAWAS), `src/components/admin/FormPengaturan.tsx`, `admin/(app)/pengaturan/page.tsx`, dan `src/lib/log.ts` (label `ATUR_DURASI_UNGGAH`).
- Modul penyimpanan file: `src/lib/penyimpanan.ts` (folder dasar dari `.env` `UPLOAD_DIR`, default `data/uploads`; lampiran di `lampiran/<sesiId>/`). `FOLDER_UNGGAHAN` di `src/lib/unggahan.ts` ikut memakai folder dasar ini. Menyentuh Raka #1 dan #13: folder lampiran ikut di-backup, dan bila `UPLOAD_DIR` di luar repo, `.gitignore` tidak berlaku.
- Unggahan lampiran sampai 10 MB per file. `deploy/Caddyfile` tidak membatasi ukuran body, jadi aman. Bila reverse proxy diganti nginx, set `client_max_body_size` minimal `11m` (default nginx 1 MB).
- Belum ada pembersihan file lampiran di disk saat sesi/peserta dihapus (baris DB terhapus lewat cascade, file tertinggal). Perlu diputuskan bersama Raka #11 (hapus sesi).
- Log minimal (Jo #5) mulai berlaku: route `jawaban` tidak lagi mencatat `JAWABAN_DISIMPAN`/`JAWABAN_DITOLAK_WAKTU`. `LABEL_LOG` sengaja tidak diubah supaya log lama tetap tampil (Raka #18).
- Sirine diganti kunci layar (Jo #4/#7). Flag `PesertaSesi.sirine` tetap diisi server pada pelanggaran ke-3, jadi notifikasi Pantau masih jalan. Teks "sirine" di Pantau dan sheet Pelanggaran Excel perlu disesuaikan (Raka #18). `KODE_PELANGGARAN` masih memuat PrintScreen dan keluar layar penuh untuk log lama.

**Catatan ketergantungan dari Gusti (8 Des), mohon ditinjau Raka:**
- Konsep skema di migrasi `prisma/schema/migrations/20261208134447_konsep_gusti_gelombang1/`. Migrasinya hanya menambah kolom, dan setiap kolom diberi komentar "Konsep Gusti 8 Des 2026":
  - `PaketSoal.pgkParsial Boolean @default(false)`: skor sebagian untuk PGK (`skorSoal()` di `src/lib/penilaian.ts`), diatur lewat sakelar di editor paket.
  - `SesiKelas.nilaiDikunciAt DateTime? @db.Timestamptz(3)` (null berarti belum dikunci) dan `SesiKelas.nilaiDikunciOleh String?` (nama guru): kunci nilai per kelas pada sesi Reguler. Kuncinya juga berlaku untuk sesi susulannya (`src/lib/kunciNilai.ts`, `api/guru/nilai/kunci`). Membuka kunci wajib disertai alasan dan dicatat di log.
- Kolom-kolom ini sebelumnya ada di skema SQLite lokal Gusti. Saat `like-a-dragon` digabung ke branch `2` (repo `Falih16/sistem-ujian-online`), kolomnya dipindah ke `prisma/schema/`.
- Setelan lokal `menitUnggahHitungan` dibuang dan diganti `durasiUnggahFotoMenit` milik Jo, jadi Gusti tidak menambah setelan baru di `Pengaturan`.
- File Raka yang ikut diubah Gusti (mohon ditinjau): halaman leger `admin/(app)/leger/page.tsx` dan ekspor Excel-nya `api/admin/leger/route.ts` (Gusti #10), menu Leger di `admin/(app)/layout.tsx`, foto lembar hitungan di `admin/(app)/log/[pesertaId]/page.tsx`, token besar di `Pantau.tsx` yang kini dirender lewat `<Portal>` (Gusti #12), dan 7 label baru di `LABEL_LOG` (`src/lib/log.ts`): `POIN_ESAI_DIUBAH`, `PAKET_ACAK_SOAL`, `PAKET_PGK_PARSIAL`, `PAKET_DISALIN`, `SOAL_DIIMPOR`, `NILAI_DIKUNCI`, `KUNCI_NILAI_DIBUKA`.

**Tinjauan Raka atas konsep skema dan file admin dari Jo (9 Des):** diterima tanpa perubahan. Migrasi `20261207193801_konsep_jo_gelombang2` hanya menambah kolom/tabel; perubahan Jo di route pengaturan, aksi `ATUR_DURASI_UNGGAH`, `pantau.ts`, `Pantau.tsx`, dan `FormPengaturan.tsx` konsisten dengan pola admin.

Temuan di kode admin (status 9 Des; perbaikan belum di-commit, semua diuji lewat API):
1. ~~`ATUR_PENGAWAS` mengubah pengawas setelah berita acara Final.~~ Sekarang 409, dan tombol Atur nonaktif.
2. ~~`POST /api/admin/sesi` menerima sesi yang sudah lewat.~~ Sekarang 400 bila jam selesai sudah lewat (`src/lib/validasiSesi.ts`).
3. ~~Paksa kumpul semua dan `tutupSesi()` menimpa kumpul `MANUAL`.~~ Diperbaiki bersama #3 dan **terbukti di PostgreSQL** (tiga `tutupSesi()` bersamaan: tepat satu menutup, log tidak ganda).
4. ~~Kelas tidak ada / tanggal mustahil menjadi galat 500.~~ Sekarang 400.
5. ~~Reset password tidak mengakhiri sesi login.~~ Sekarang sesi aktif dinonaktifkan dalam satu transaksi.
6. ~~Sesi yang mencakup kelas lintas grup memberi Admin Grup akses ke seluruh pesertanya.~~ Diputuskan 17 Des: sesi lintas grup **dilarang** saat dibuat (`periksaSatuGrup()`). Untuk sesi lintas grup lama, aksi yang menghapus atau mengubah data mensyaratkan semua kelasnya ada di grup Admin Grup itu. DB `ujian` laptop Jo tidak punya sesi lintas grup (dicek 17 Des).

**Catatan ketergantungan dari Jo (15 Des, branch `beta.8`, di-commit `a2130f1`), mohon ditinjau Raka:**
- Konsep skema baru: `PesertaSesi.masukRuangTungguAt DateTime? @db.Timestamptz(3)` (komentar "Konsep Jo 15 Des 2026"), migrasi `20261214193031_konsep_jo_ruang_tunggu` (hanya `ADD COLUMN`). Diisi sekali oleh route `token` saat token benar sebelum jam mulai; `statusKehadiran()` menjadikan siswa yang sudah di ruang tunggu sebelum jam mulai `HADIR` walau `batasTerlambatMenit = 0`. Kolom ini juga bisa dipakai Pantau untuk membedakan siswa di ruang tunggu dari yang belum datang.
- Daftar soal paket kini di-cache di memori (5 menit, per `paketId`) untuk GET saat mengerjakan (`soalUntukSiswa()`), dengan anggapan paket terkunci sejak sesi pertama dimulai. Bila edit sesi (#10/#11) bisa memundurkan jam mulai sesi yang sudah berjalan atau membuka kunci paket, cache ini perlu dibuang.
- Test integrasi Jo #10 ikut `npm test` dan butuh PostgreSQL dengan migrasi terbaru dari `DATABASE_URL` (CI sudah punya). Mohon tinjau dampaknya ke CI.
- Temuan dari tinjauan `beta.7` (15 Des), status 18 Des: (1) selesai: `ATUR_WAKTU` menolak toleransi kumpul yang tidak melebihi toleransi edit, dan Pengaturan memberi peringatan; (2) belum: form sesi baru masih tanpa isian toleransi kumpul (default 3 menit, bisa diubah lewat kartu waktu di Pantau); (3) selesai: Pantau menandai siswa di ruang tunggu; (4) belum: uraian `sapuSesi()`/`tutupSesi()` di `CLAUDE.md` perlu diperbarui (kini `tutupSesi()` mengunci sesi dan membaca ulang batas kumpul).
- Cache daftar soal tetap aman: paket hanya bisa diganti sebelum ruang tunggu dibuka, dan cache dikunci per `paketId` yang dibaca ulang tiap permintaan (diperiksa tinjauan C1, 18 Des).

**Catatan ketergantungan dari Jo (22 Des, Saran #3), mohon ditinjau Raka:**
- Konsep skema baru: `PaketSoal.fotoHitungan Boolean @default(false)` (komentar "Konsep Jo 22 Des 2026"), migrasi `20261222120000_konsep_jo_foto_hitungan`: `ADD COLUMN` lalu `UPDATE` yang menyalakan sakelar untuk paket yang sudah punya soal hitungan, supaya paket lama tetap meminta foto. Sudah diterapkan dan diuji di DB `ujian_raka` (`prisma migrate diff` bersih); belum di DB `ujian`.
- Batas jumlah file lampiran (`MAKS_FILE_LAMPIRAN`, 5) dihapus (Saran #6), sehingga folder `lampiran/` bisa lebih besar per peserta. Batas 10 MB per file tetap; relevan untuk backup (#13) dan pembersihan foto.

### Jo: murid

Daftar tugas disetujui Jo pada 8 Des 2026. Gelombang 1–2 di-commit di `58a6fe0` (8 Des) dan sudah ada di `main`.

| # | Tugas | Gelombang | Status |
|---|---|---|---|
| 3 | Zoom dan mode gelap | 1 | Selesai (`58a6fe0`), **belum dicek di HP**: `KontrolTampilan.tsx` (zoom teks 90–150%, mode gelap, localStorage `ujian-tampilan`), kelas `ujian-gelap` hanya di pembungkus layar ujian (`darkMode` selector di `tailwind.config.ts`). Pratinjau guru tidak berubah |
| 5 | Log minimal | 1, 2 | Selesai (`58a6fe0`): log jawaban, token, PrintScreen, layar penuh, koneksi, dan wake lock dihentikan. Server tetap menerima kode lama dari antrean offline tanpa mencatatnya. Label lama di `LABEL_LOG` dipertahankan |
| 8 | Percepat simpan jawaban | 1 | Selesai (`58a6fe0`): satu transaksi untuk semua item, cache daftar soal per paket (5 menit, dimuat ulang bila ada soal tak dikenal), duplikat dalam satu antrean diambil yang terakhir. Diuji lewat alur siswa sungguhan di PostgreSQL |
| 9 | Hapus "demo" | 1 | Selesai (`58a6fe0`): komentar/keluaran seed dirapikan (`jamAcuan`, env `JAM_MULAI_DEV`), `contoh-gambar/` dipindah ke `docs/arsip/aset-demo/`. Teks UI sudah dibersihkan Raka (#19) |
| 4, 7 | Aturan pelanggaran baru + kunci layar (pengganti sirine) | 2 | Selesai (`58a6fe0`), **belum dicek di HP**: `src/lib/kunciLayar.ts`, route `peristiwa` (update bersyarat), `jawaban` menolak 423 `TERKUNCI_PELANGGARAN` selama terkunci, lapisan merah `LapisanKunci` di `LayarUjian.tsx` (kunci optimistis, hitung mundur jam server, `inert`). Sirine hanya berbunyi bila `suaraSirine` aktif. Diuji lewat API: 1 mnt/1 mnt/5 mnt, pindah tab saat terkunci tidak dihitung, kunci tetap setelah reload, peristiwa tertahan offline tidak mengunci dua kali |
| 6 | Batas percobaan token, hapus captcha kedua | 2 | Selesai (`58a6fe0`): `src/lib/batasToken.ts`, 5 kali salah → 429 terkunci 5 menit, token benar mereset. Diuji lewat API |
| 1 | Acak soal per jenis | 2 | Selesai (`58a6fe0`): `acakPerTipe()` di `src/lib/acak.ts` (posisi tiap tipe tetap), `soalUntukSiswa()` mengikuti `acakSoal`/`acakOpsi` dan mengirim `nomor` tampil + `nomorAsli`. Diuji dengan DB. Sakelar dan pengingat finalisasi di editor paket = Gusti #4 (belum) |
| 2 | Unggah foto lembar hitungan | 2 | Selesai (`58a6fe0`), **belum dicek di HP**: `src/lib/penyimpanan.ts`, `src/lib/unggahFoto.ts`, API `api/ujian/[sesiId]/lampiran/**` (siswa) dan `api/lampiran/[id]` (admin/pengawas/guru pemilik paket), komponen `UnggahHitungan.tsx` di langkah SELESAI (hanya bila paket punya soal hitungan). Durasi default di Pengaturan, per sesi lewat Pantau (admin dan pengawas). Diuji lewat API: format, maks 5 file, 10 MB, hak akses, jendela tertutup, durasi per sesi. Menampilkan lampiran di halaman koreksi = Gusti #6 |
| 10 | Test integrasi dan end-to-end | 3 | Test integrasi **selesai (15 Des, di-commit `a2130f1`)**: `tests/integrasi/` (`bantu.ts` + `loginSiswa`, `tokenUjian`, `alurUjian`, `waktuUjian`, `unggahHitungan`, `kehadiranRuangTunggu`), route dipanggil langsung ke PostgreSQL. Ikut `npm test` dan memakai DB dari `DATABASE_URL` (di laptop: DB dev `ujian`). Data dibuat dengan sufiks acak dan dihapus hanya berdasarkan id yang dicatat; jumlah baris semua tabel terbukti sama sebelum dan sesudah. Tidak menemukan bug di kode aplikasi. End-to-end browser belum (Playwright ditunda) |

**Perbaikan dari `docs/List Problem 3.md`** (10 Des, branch `beta.6`, lewat subagen lalu ditinjau Claude). Kolom Status di dokumen itu juga sudah diisi.

| No | Isi | Status |
|---|---|---|
| P3-10 | Respons `kumpul` mengirim `jamKumpul` dari DB bila penjadwal/admin mengumpulkan lebih dulu | Di-commit `b470b99`. Diuji: 8 kumpul bersamaan, semua jam = DB, log `KUMPUL_MANUAL` tepat 1 |
| P3-11 | `SIRINE_DIBUNYIKAN` tidak lagi dicatat ke log; flag `sirine` tetap diisi | Di-commit `b470b99`. Diuji lewat API |
| P3-15 | Id URL tidak sah (NaN, pecahan, ≤0, di luar int4) → 404 di route siswa dan lampiran (`idSah()` di `src/lib/idParam.ts`) | Di-commit `b470b99`, hanya bagian Jo. Route guru/admin belum |
| P3-20 | Tipe data ujian pindah ke `src/lib/tipeUjian.ts`; `components/ujian/tipe.ts` me-re-export | Di-commit `b470b99` |
| P3-45 | Langkah KONFIRMASI memakai `ringkasanSoal()` (dua query hitung), bukan `soalUntukSiswa()`; `adaSoalHitungan()` juga dipakai route lampiran | Di-commit `df2b0fb`. Diuji lewat API dan dibandingkan dengan SQL untuk keempat paket |
| P3-52 | `LayarUjian` tidak lagi dirender ulang tiap 250 ms: state jam diganti `fase`/`terkunci`/`tingkat`; hitung mundur di `SisaWaktu.tsx` (`useJamServer()`, tik bersama `langgananJam()` di `jamServer.ts`); logika murni di `src/lib/faseUjian.ts`. Detak saat DITUTUP: 2/4/8 s + jitter 0–1 s | Di-commit `df2b0fb`, **belum dicek di HP/browser** |
| P3-09 | `vitest.config.ts` (alias `@/`), contoh test route `tests/ruteTanpaLogin.test.ts` dengan `vi.mock('next/headers')`; catatan di `CLAUDE.md` | Di-commit `df2b0fb`. Route + DB juga terbukti jalan di vitest (percobaan sementara, sudah dihapus). Perlu ditinjau Raka (file root/CI) |

Hasil uji terakhir (10 Des, dengan semua perubahan di atas): typecheck lolos, 311/311 test (UTC dan WIB), build lolos.

Temuan terbuka di bagian Jo (belum diubah, menunggu keputusan Jo):
- `KEMBALI_TAB` masih dicatat ke log, jadi satu kali pindah tab = dua baris log (`peristiwa/route.ts`).
- Cabang `SIRINE_DIBUNYIKAN` di route `peristiwa` menerima kode dari klien tanpa syarat, padahal flag `sirine` sudah diisi server pada pelanggaran ke-3. Bisa dihapus.
- `src/app/ujian/[sesiId]/page.tsx` belum memanggil `notFound()` untuk id tidak sah (API-nya sudah 404).
- P3-52: ketikan di jendela ≤250 ms sebelum batas fase kini langsung ditolak di perangkat (sebelumnya diterima di perangkat lalu ditolak server). Detak pertama saat DITUTUP tetap serentak untuk semua perangkat.

**Perbaikan 15 Des** (branch `beta.8`, di-commit `a2130f1`, lewat subagen lalu ditinjau Claude). Status P3 juga diisi di `docs/List Problem 3.md`.

| Butir | Isi |
|---|---|
| Temuan terbuka lama | `ujian/[sesiId]/page.tsx` memanggil `notFound()` untuk id tidak sah. `SIRINE_DIBUNYIKAN` kini diterima lalu diabaikan server, dan `LayarUjian` tidak lagi mengirimnya (bunyi lokal tetap). `KEMBALI_TAB` **tetap dicatat** (keputusan Jo: durasinya dipakai sheet Pelanggaran di `excel.ts`) |
| P3-46, P3-25, P3-27, P3-29, P3-35 | Route `token` memakai `k.sesi.token` (tanpa query ulang) dan `sedangTerkunci()`; `tokenTerkunci()` dihapus; `formatSisa`/`durasi` sengaja tidak digabung (beda pembulatan, hanya komentar); `fmtJam` diganti `jam()` dari `format.ts`; helper `deteksiPngJpeg()` di `unggahFoto.ts` (`api/unggah` milik Gusti belum memakainya) |
| Ruang tunggu macet | `AlurUjian.tsx`: bila `/mulai` sukses tetapi GET soal gagal, dicoba ulang 4× (jeda 1/2/4 s), lalu pesan + tombol Muat ulang yang benar-benar mengulang pembukaan |
| "Saya siap" bisa dilewati | Soal hanya terbuka otomatis bila siswa sudah menekan Saya siap (`siapRef` bertahan saat langkah MENUNGGU → KONFIRMASI). Bila jam mulai tiba sebelum ditekan, tombol menjadi "Mulai mengerjakan". Menekan tombol = menyetujui tata tertib |
| Lonjakan di jam mulai | `src/lib/jeda.ts` (`jedaAcak`, `ulangiDenganJeda`): buka soal dengan jeda acak 0–5 s ("Membuka soal…"), detak pertama 0–10 s lalu 9–11 s (`pengelolaSimpan.ts`). Daftar soal paket di-cache 5 menit di `ujianSiswa.ts` (tanpa kunci jawaban; acak per request) |
| Jam ruang tunggu | Sinkron ulang saat layar kembali menyala dan tiap 20–30 s dalam 5 menit terakhir; Wake Lock setelah Saya siap. `BelumMulai` tidak macet di 00:00 (bertanya ulang tiap ±2 s) |
| Kehadiran ruang tunggu | Konsep skema `PesertaSesi.masukRuangTungguAt` (lihat catatan di bagian Raka) |

Hasil uji terakhir (15 Des): typecheck lolos, 427/427 test (34 file) di `TZ=UTC` dan WIB, build lolos, `prisma migrate diff` bersih.

Temuan terbuka di bagian Jo (15 Des):
- **Perlu keputusan Jo:** aturan HADIR ruang tunggu longgar. Siswa yang memasukkan token sebelum jam mulai tetap `HADIR` walau baru menekan Mulai jauh setelah batas terlambat. Bisa diperketat di `statusKehadiran()` (mis. HADIR hanya bila mulai ≤ batas terlambat + 1 menit).
- Setelah reload halaman ujian, Pantau bisa sebentar menampilkan siswa offline (detak pertama tertunda ≤10 s, GET tidak memperbarui `lastSeen`). Perbaikan kecil: GET ikut memperbarui `lastSeen`.
- Cabang token bersamaan (`updateMany` bersyarat dengan `count === 0`) di route `token` belum diuji.
- `npm test` kini wajib ada PostgreSQL dengan migrasi terbaru; belum dicatat di `CLAUDE.md` dan bagian "Cek kesiapan sistem" `README.md`.
- **Belum dicek di HP/browser:** ruang tunggu, Saya siap → soal terbuka sendiri ≤5 s, layar HP dikunci lalu dibuka setelah jam mulai, Wake Lock (butuh HTTPS), `BelumMulai`, jeda detak di tab Network.
- ~~Sisa butir List Problem 3 yang menyentuh Jo tetapi bersama orang lain.~~ Selesai 22 Des (lihat tabel di bawah).

**Sisa List Problem 3** (22 Des, branch `beta.11`; putaran 1 dikerjakan langsung oleh Claude, putaran 2 oleh subagen Haiku lalu ditinjau Claude). Status per butir juga diisi di `docs/List Problem 3.md`.

| Butir | Isi | Commit |
|---|---|---|
| P3-24, 26, 28, 33, 40, 41 | `terjawab()` memanggil `sudahDijawab()`; `GalatUjian` dilebur ke `GalatApi` (dengan `kode` opsional); modul baru `satuanWaktu.ts` (`MENIT_MS`/`JAM_MS`/`HARI_MS`, `menitTunggu()`) dan `gayaExcel.ts` (`bukuKerja()`, `gayaKepala()`); `parseIsi()` → `bacaIsi()` | `23be718` |
| P3-15 (guru) | `idDariUrl()` di 12 route guru, `idSah()` + `notFound()` di 8 halaman guru; `tests/idGuru.test.ts` | di-stage |
| P3-18 | `kirimJson()`/`kirimData()` di 7 komponen guru dan 4 form login/ganti password | di-stage |
| P3-35, P3-54 | `api/unggah` memakai `deteksiPngJpeg()`; semua impor galat dari `galatApi.ts`, re-export di `guruApi.ts` dihapus | di-stage |
| P3-53 (baru) | Satu cache soal paket: route `jawaban` membaca `soalRingkasPaket()` dari `ujianSiswa.ts`; 7 test baru di `tests/cacheSoal.test.ts` | di-stage |
| P3-08 | Koreksi dokumen: `PercobaanLogin` ternyata sudah dibersihkan penjadwal sejak `08ee346` | dokumen |

Hasil uji terakhir (22 Des, putaran 2): typecheck lolos, 960/960 test (684 tanpa DB + 276 integrasi di DB `ujian_raka`, WIB), build lolos. Belum ada yang dicoba di browser.

Perubahan yang terlihat pengguna: kepala templat soal Excel kini rata tengah (P3-33); pesan cadangan di komponen guru dan form login (P3-18) menjadi "Permintaan gagal. Coba lagi." bila balasan galat bukan JSON, dan komponen guru memakai pesan jaringan bersama saat koneksi putus (form login tetap "Periksa koneksi Wi-Fi").

**Catatan ketergantungan dari Jo (22 Des), mohon ditinjau sebelum PR:**
- Gusti: 12 route `api/guru/**`, 8 halaman `guru/(app)/**`, 7 komponen `components/guru/**`, `api/unggah`, `pengawas.ts`, `excel.ts`, `leger.ts`, `imporSoal.ts`, `rekap.ts`, halaman koreksi.
- Raka: `LoginForm`, `Captcha`, `GantiPassword`, `FormWajibGantiPassword`, `guruApi.ts`, `batasLogin.ts`, route login, `auth.ts`, `retensi.ts`, `ubahSesi.ts`, `kesehatan.ts`, `aturanKesehatan.ts`, `excelImpor.ts`, `excelKenaikan.ts`, `eksporNilai.ts`, `token.ts`, `captcha.ts`, `FormSusulan.tsx`, `LogTimeline.tsx`, tiga test admin.
- Semua: pemilik modul bersama baru (`galatApi.ts`, `idParam.ts`, `satuanWaktu.ts`, `gayaExcel.ts`, `kirimData.ts`) belum ditetapkan (Pertanyaan terbuka).

Sisa List Problem 3 (tidak wajib kode): P3-29 (opsional), P3-49 (konsep indeks unik, Raka), P3-52 (cek di HP).

**Permintaan tambahan Saran #3–#8** (22 Des, branch `beta.11`, di-commit Jo `1366ea2` dan di-push; subagen Haiku G1, S1, S2, S3 lalu ditinjau Claude). Keputusan lengkap di `docs/PERMASALAHAN-DAN-SARAN.md`.

| Saran | Isi |
|---|---|
| #3 | Sakelar paket "Kumpul foto lembar hitungan" (`PaketSoal.fotoHitungan`, konsep skema) di `EditorPaket.tsx`, aksi `FOTO_HITUNGAN`, log `PAKET_FOTO_HITUNGAN`. Dinyalakan server saat soal hitungan ditambah/diubah/diimpor (`perluNyalakanFoto()`), disalin saat salin paket. Panel foto siswa, beranda siswa, dan route lampiran membaca sakelar ini (`adaSoalHitungan()` diganti `wajibFotoHitungan()`) |
| #4 | Kumpulkan terkunci di perangkat sampai semua soal dijawab (daftar nomor yang kosong ditampilkan). Kumpul otomatis di `TOLERANSI_KUMPUL` setelah jeda 0–10 s (`src/lib/kumpulOtomatis.ts`), body `{ otomatis: true }` → `OTOMATIS`/`KUMPUL_OTOMATIS` di route `kumpul`. Kumpul lewat antrean `PengelolaSimpan` (`kumpul()`, dicoba ulang tiap 3 s, bertahan setelah reload); layar soal yang dibuka lagi di fase itu langsung ditutup. Halaman SELESAI menulis "akan dikirim" bila kumpul masih tertahan |
| #5 | `bolehKeluarTanpaFoto()` di `unggahFoto.ts`: selama jendela terbuka, paket meminta foto, dan belum ada file, tombol ke beranda ditahan dengan peringatan "Mohon upload lembar hitungan sebelum keluar ruangan" dan `beforeunload`. Peringatan yang sama di beranda siswa |
| #6 | `MAKS_FILE_LAMPIRAN` dihapus (server dan klien); 10 MB per file tetap |
| #7 | Baris format dipindah ke bawah tombol Ambil foto/Pilih file |
| #8 | `src/lib/geserKembali.ts`: jebakan riwayat, `overscroll-behavior-x: none`, dan tenggang 2 s **hanya** untuk sembunyi saat geser tepi/`popstate` (dipertahankan, keputusan Jo 22 Des) |

Hasil uji (22 Des): typecheck lolos, 1001/1001 test (83 file; integrasi di DB `ujian_raka`) di WIB dan UTC, build lolos. Belum ada yang dicoba di browser, HP, atau iPhone.

Temuan dan pilihan pelaksanaan yang perlu diketahui Jo:
- Kumpul yang ditolak server dengan 409 (di luar masa kumpul) dianggap tuntas: antrean kumpul dibuang dan halaman dimuat ulang. Kumpul dengan balasan 5xx dicoba ulang seperti offline.
- Fase `DITUTUP` tanpa kumpul tertunda tetap memakai lapisan lama "Waktu ujian telah berakhir" (penjadwal yang mengumpulkan).
- Jawaban yang masih di antrean saat `TOLERANSI_KUMPUL` ditolak server (409) lalu kumpul tetap jalan; ini sesuai aturan waktu.
- Peringatan wajib unggah di halaman SELESAI tampil terus selama belum ada file, bukan hanya setelah tombol ditekan. Bila data unggah gagal dimuat, siswa tidak ditahan.
- Helper test integrasi `buatPaket()` kini menyalakan `fotoHitungan` bila paket punya soal hitungan, meniru route guru.

File milik orang lain yang ikut berubah: **Gusti** `EditorPaket.tsx`, `FormSoal.tsx`, halaman `guru/(app)/paket/[id]`, route `api/guru/paket/[id]` (+ `salin`, `impor`), `api/guru/soal/[id]`, `aturanSoal.ts`; **Raka** `prisma/schema/soal.prisma` + migrasi baru, `labelAktivitas.ts`.

### Gusti: guru

Dicocokkan dengan kode di branch `2` pada 9 Des 2026. Semua pekerjaan di bawah sudah di-commit. Saran #1 dan #2 masuk lewat `aba342a` (PR #2 ke `main` fork `Falih16`, 12 Des). Perbaikan List Problem 3 (13–14 Des) ada di tabel kedua.

| # | Tugas | Status |
|---|---|---|
| 1 | Salin paket, impor soal | Selesai. Salin paket lewat `api/guru/paket/[id]/salin` dan `SalinPaket.tsx`, termasuk sakelar `acakSoal`/`acakOpsi`/`pgkParsial`. Impor dari Excel dengan templat lewat `src/lib/imporSoal.ts`, `ImporSoal.tsx`, `api/guru/paket/[id]/impor`, dan `api/guru/templat-soal`. Impor dari Word belum didukung |
| 2 | Bank soal | Belum. Rancangannya sudah disetujui Gusti (8 Des). Karena butuh tabel baru, dikerjakan di PostgreSQL dengan migrasi konsep tersendiri yang ditinjau Raka |
| 3 | Editor rumus, teks kaya | Selesai. KaTeX 0.19.1 dari npm (tanpa CDN), `src/lib/teksKaya.ts`, `src/lib/rumus.ts`, `<TeksKaya>`, dan `EditorTeksKaya.tsx`, tanpa perubahan skema. Juga tampil di layar ujian siswa (`TampilanSoal.tsx`, file Jo) |
| 4 | Pengaturan acak per paket | Sebagian. Sakelar acak soal sudah ada di editor paket (`PATCH api/guru/paket/[id]` aksi `ACAK_SOAL`). Yang belum: sakelar acak opsi, pengingat sebelum finalisasi, dan penyesuaian teks "Urutan opsi diacak otomatis" di `FormSoal.tsx` |
| 5 | Koreksi esai per nomor | Selesai. Halaman `koreksi/[sesiId]/nomor/[soalId]`, `KoreksiPerNomor.tsx`, dan `PUT api/guru/nilai/[pesertaId]/esai/[soalId]` (dalam transaksi). Bug yang menghapus poin esai soal lain di PostgreSQL diperbaiki 9 Des (`1c32629`) |
| 6 | Foto/PDF lembar hitungan di koreksi | Selesai. `LampiranHitungan.tsx` tampil di koreksi per siswa dan per nomor (soal hitungan), jumlah lampiran tampil di daftar koreksi, dan foto juga tampil di log admin. HEIC disediakan lewat tombol unduh. `/api/lampiran/[id]` ditambah izin guru pengampu (lihat catatan untuk Jo) |
| 7 | Skor sebagian PGK | Selesai. Kolom `PaketSoal.pgkParsial` (konsep skema), sakelar di editor paket, dan `skorSoal()` di `src/lib/penilaian.ts` |
| 8 | Analisis butir | Selesai. `src/lib/analisisButir.ts` dan halaman `koreksi/[sesiId]/analisis` |
| 9 | Kunci nilai | Selesai. Kolom `SesiKelas.nilaiDikunciAt`/`nilaiDikunciOleh` (konsep skema), `src/lib/kunciNilai.ts`, `api/guru/nilai/kunci`, dan `PanelKunciNilai.tsx`. Kunci juga berlaku untuk susulan. Membuka kunci wajib beralasan dan dicatat di log. Riwayat kunci yang crash di PostgreSQL diperbaiki 9 Des |
| 10 | Leger nilai | Selesai, di halaman admin: `admin/(app)/leger`, ekspor Excel di `api/admin/leger`, dan `src/lib/leger.ts`. Sejak Saran #10 disebut "Daftar nilai" di layar dan Excel. Belum ada akses khusus wali kelas, karena sistem belum punya peran wali kelas |
| 11 | Guru sebagai pengawas | Sudah ada di kode sejak sebelum pembagian tugas: menu Mengawas (`src/app/guru/(app)/mengawas/`), `api/guru/mengawas/[sesiId]/**`, dan `aksesSesiPengawas()`. Tidak diubah |
| 12 | Lapisan gelap tidak menutup layar | Selesai. `[data-masuk]` memakai `backwards`, dan lapisan layar penuh (Pratinjau, Modal, token besar di Pantau, pembesar gambar, lampiran) dirender lewat `<Portal>` |
| 13 | Hak akses gambar soal | Selesai. `bolehLihatGambar()` (`src/lib/aksesGambar.ts`) untuk `/api/gambar/[nama]` hanya meloloskan guru pemilik paket, guru pengampu (untuk koreksi), pengunggah, admin sesuai grup, dan siswa yang sedang mengerjakan. Selain itu dijawab 404. Filternya diperbaiki untuk kolom Json PostgreSQL pada 9 Des. Entri `.svg` sengaja dipertahankan karena gambar contoh di seed berformat SVG, dan CSP route itu memblokir skrip |
| 14 | Hapus "demo" di halaman guru | Selesai. Teks "demo" sudah tidak ada di `src/app/guru`, `src/components/guru`, dan `api/guru` (dicek dengan grep 9 Des) |
| 15 | Test hak akses guru dan penilaian | Sebagian. Test penilaian sudah ada: `tests/aturan.test.ts` (skor sebagian PGK, koreksi per nomor), `tests/aturanNilai.test.ts` (kunci nilai, leger, pemilihan baris susulan), `tests/analisisButir.test.ts`, `tests/imporSoal.test.ts`, dan `tests/nomorLayar.test.ts`. Sejak 14 Des (branch `gusti/guru-*`) ada juga `tests/penjagaGuru.test.ts`: 9 route guru menolak akun wajib ganti password (403) dan tanpa login (401) sebelum query data, plus pindaian `guruLogin(` di `api/guru/**`. Ada pula `tests/aturanPenugasan.test.ts`, `tests/nomorSoal.test.ts`, dan `tests/normalSoal.test.ts`. **Belum:** test hak akses yang butuh data di DB (guru pengampu vs bukan, paket milik guru lain), menunggu keputusan test ber-DB (Pertanyaan terbuka) |
| Saran #2 | Ekspor PDF soal | Selesai (12 Des), di-commit di `aba342a`. `src/lib/cetakSoal.ts` (+ `tests/cetakSoal.test.ts`), halaman `guru/(app)/paket/[id]/cetak`, `LembarSoalCetak.tsx`, tombol Ekspor PDF di `EditorPaket.tsx`. Diuji lewat server uji: paket 2 → 200 dan `?kunci=1` menambah kunci, paket Draf → "belum tersedia", paket guru lain dan id tidak sah → 404. PDF 3 halaman A4 dicetak lewat Edge. **Belum dicek:** rumus KaTeX dan gambar di PDF |
| Saran #1 | Halaman pilih peran + login admin tersembunyi | Selesai (12 Des), di-commit di `aba342a`. **Halaman pilih perannya diganti Saran #13 (25 Des)**; login admin lewat logo tetap, belum dicek di HP. Dikerjakan Gusti, tetapi file intinya milik Jo dan Raka (lihat catatan 12 Des di bawah). Diuji lewat server uji dan Edge headless (4 ketukan tidak membuka, 5 ketukan cepat membuka form admin) |
| Komentar UI | Alat komentar UI dan perbaikan tampilan komentar 1–29 | Selesai (17–22 Des) di folder ZIP `beta.8`, **belum di git dan belum dicek di HP**. Rinciannya di bawah tabel List Problem 3 |
| Komentar UI 30–56 | Perbaikan tampilan halaman guru dan admin | Selesai (24 Des), di-commit `102c554` di `beta.12`, **belum dicek di HP**. Rinciannya di bawah tabel komentar 1–29 |
| Saran #9–#13 | Scroll ringkasan paket, "Daftar nilai", teks pilihan paket, sebutan admin, satu halaman login | Selesai (25 Des) di `beta.12`, **belum di-commit dan belum dicek di HP**. Rinciannya di bawah komentar 30–56 |

**Perbaikan dari `docs/List Problem 3.md`, butir yang pemiliknya hanya Gusti** (13–14 Des, branch bertumpuk, lokal, **belum di-push**). Butir bersama (pemilik "Gusti, Raka", "Jo, Gusti", atau "Semua") tidak dikerjakan. Kolom Status di dokumen itu sudah diisi.

| No | Isi | Branch, hasil uji |
|---|---|---|
| P3-17 | `aksesGuru()` di `src/lib/guruApi.ts`, dipakai 7 route yang sebelumnya memanggil `guruLogin()` langsung, `aksesPaket()`, dan `aksesSesiPengawas()`. Route `soal/[id]` kini memeriksa login sebelum mencari soal (temuan tinjauan akhir; sebelumnya id yang tidak ada dijawab 404, bukan 401/403). Juga menutup bagian guru dari P3-03 | `gusti/guru-akses-guru`. Di server uji, guru yang wajib ganti password mendapat 403 di ketujuh route, dan datanya tidak berubah |
| P3-37 | `mengampuKelas()` dan `mengajarMapel()` di `src/lib/aturanPenugasan.ts` menggantikan 12 `penugasan.some(...)`. `api/lampiran/[id]` (Jo) dan `aksesGambar.ts` tidak diubah | `gusti/guru-akses-guru` |
| P3-49 | Tambah, impor, dan hapus soal berjalan dalam transaksi dengan `kunciBarisPaket()` (`SELECT … FOR UPDATE` pada baris paket, `src/lib/paket.ts`). Penomoran ulang lewat `rencanaNomorUlang()` (`src/lib/aturanSoal.ts`) | `gusti/guru-nomor-soal`. Uji paralel 10 tambah + 1 impor + 1 hapus, 5 putaran: nomor tetap 1..N; kode lama menghasilkan nomor kembar. DB lokal tidak punya nomor kembar |
| P3-48 | `riwayatKunci()` menyaring kelas di DB (filter Json `path: ['kelasId']`) | `gusti/guru-nomor-soal`. Pembanding: hasil identik; pada kasus 250 log kelas lain, kode lama 0 baris dan kode baru 10 baris |
| P3-47, P3-38 | `pesertaKelas()` (ringan, tanpa soal dan jawaban) dan `rekapKelas()` (query paralel, `idInduk()`, `Map`) di `src/lib/rekap.ts`. Leger, kunci nilai, dan navigasi koreksi memakai `pesertaKelas()`. Analisis dan koreksi kelas memakai data rekap | `gusti/guru-rekap-ringan`. Snapshot rekap, leger, dan analisis di DB lokal identik sebelum dan sesudah |
| T-1 (baru, SUS-04) | `pilihPesertaPerSiswa()` (`src/lib/aturanNilai.ts`) memakai baris susulan yang diikuti siswa; bila tidak ada, susulan terakhir menurut jam mulai sesi. Sebelumnya, siswa yang tidak hadir di reguler dan susulan-1 lalu ikut susulan-2 tampil "Tidak hadir" | `gusti/guru-rekap-ringan`, commit tersendiri `c06e742` (bisa di-revert). **Mengubah perilaku**: perlu konfirmasi Gusti dan tinjauan Raka (leger admin) |
| P3-30, P3-34 | `LABEL_TIPE_SOAL` di `EditorPaket.tsx`/`FormKoreksi.tsx` (lencana "PG kompleks" menjadi "Pilihan ganda kompleks"), dan `namaAman()` di `normalSoal()` | `gusti/guru-kerapian` |

Hasil uji terakhir (14 Des): `/cek` di `gusti/guru-kerapian` lolos (typecheck, 355/355 test di UTC dan WIB, build). Di ujung tiap tahap: typecheck lolos dengan 345, 349, dan 353 test. Tinjauan akhir seluruh branch oleh subagen: tidak ada temuan kritis, satu temuan penting (`soal/[id]`) sudah diperbaiki.

Temuan terbuka di bagian Gusti (minor dari tinjauan akhir, belum dikerjakan):
- Finalisasi paket (`PATCH` aksi `FINAL`) dan cek Draf di tambah soal belum berada di dalam `kunciBarisPaket()`. Bila "Finalkan" dan "Tambah soal" ditekan bersamaan dari dua tab, soal yang belum divalidasi bisa masuk ke paket Final.
- Hapus soal menomori ulang dengan satu `UPDATE` per baris dalam transaksi interaktif (batas waktu bawaan 5 detik). Aman untuk DB di VPS yang sama, tetapi bila DB di Supabase, paket 300 soal bisa melewati batas waktu itu. Bisa diganti dengan satu `UPDATE nomor = nomor - 1`.
- Pindaian di `tests/penjagaGuru.test.ts` hanya memastikan tidak ada `guruLogin(` di route. Route baru yang tanpa penjaga sama sekali tetap lolos.
- Konvensi baru belum dicatat di `CLAUDE.md`: setiap kode yang menambah atau menghapus soal wajib memanggil `kunciBarisPaket()` di transaksi yang sama (penting untuk bank soal #2), dan `pesertaKelas()` dipakai bila skor tidak dibutuhkan.
- `pesertaKelas()` memuat ulang sesi yang sudah dimuat pemanggilnya.
- `/api/gambar` (`aksesGambar.ts`) belum menolak akun yang wajib ganti password. `api/rekap` sudah menolaknya, tetapi mencari sesi dan kelas sebelum memeriksa login, sehingga balasan 404 atau 403 membocorkan ada-tidaknya id.

**Alat komentar UI dan perbaikan tampilan dari komentar pengguna** (17–22 Des, folder ZIP `beta.8` di laptop Gusti, **belum di git**). Batasan dari Gusti: hanya tampilan; aturan ujian, API, dan skema database tidak diubah, kecuali satu isian API yang disetujui untuk komentar 4.

**Alat komentar UI** (sementara, hanya `npm run dev` dengan `KOMENTAR_UI=1`): `src/app/api/komentar-ui/` (`KomentarUi.tsx`, `elemen.ts`, `berkas.ts`, `route.ts`), `tests/komentarUi.test.ts`, satu baris pemanggil di `src/app/layout.tsx`, dan `KOMENTAR_UI` di `.env.example`. Route-nya membalas 404 bila alat tidak aktif (selalu di produksi). Komentar ditulis ke `docs/komentar-ui.md` (nomor, halaman, elemen, teks, ukuran layar, komentar, status). Password di Data master dan kartu peserta dicatat sebagai `•••`, tetapi nama siswa yang diklik ikut tercatat, dan file itu tidak di-gitignore. Cara menghapus alat tertulis di `KomentarUi.tsx`.

**Perbaikan komentar 1–29** (semua berstatus `Selesai` di `docs/komentar-ui.md`):

| No | Perubahan | File |
|---|---|---|
| 1–5 | Nama yayasan di `/`; "Ujian Online Siswa" di login dan header; paragraf penjelas login dihapus; "Selamat Datang,"; judul besar login bisa diubah Admin Utama (Pengaturan → Halaman login, maks. 120 karakter) | `PilihPeran.tsx`, `LoginShell.tsx`, `StafShell.tsx`, `ujian/page.tsx`, `AlurUjian.tsx`; komentar 4: `src/lib/judulLogin.ts` (baru, + `tests/judulLogin.test.ts`), `settings.ts` (`judulLogin`), `api/admin/pengaturan/route.ts` (isian `judulLogin`, hanya Admin Utama), `FormPengaturan.tsx`, `admin/(app)/pengaturan/page.tsx` |
| 6–16 | Teks penjelas dihapus atau dipendekkan ("Hint password : YYYYMMDD" di `/guru`) | `guru/page.tsx`, `guru/(app)/{beranda,koreksi,mengawas}/page.tsx`, `admin/(app)/{beranda,sesi/baru,data,leger}/page.tsx`, `PilihPengawas.tsx` (komentar 13 ikut berlaku di Buat sesi susulan dan Atur pengawas) |
| 17 | Petunjuk login siswa menjadi "Hint : YYYYMMDD" | `siswa/page.tsx` |
| 18 | Corak batik kawung (`.corak-kawung`, SVG lokal) di header admin, guru, siswa, dan panel biru Pantau | `globals.css`, `StafShell.tsx`, `ujian/page.tsx`, `AlurUjian.tsx`, `PanelWaktuSesi.tsx` |
| 19 | Kartu dilebarkan: Buat sesi, Sesi susulan, Pengaturan (2 × 2), saringan Leger dan Data master; beranda siswa selebar halaman staf; langkah token, ruang tunggu, konfirmasi, dan selesai dua kolom di laptop | `FormSesi.tsx`, `FormSusulan.tsx`, `FormPengaturan.tsx`, `PilihPengawas.tsx`, halaman leger dan data, `ujian/page.tsx`, `AlurUjian.tsx`, `UnggahHitungan.tsx` |
| 20 | Pantau (admin dan guru pengawas): panel biru dengan hitung mundur, batang peserta per status, dan garis waktu sesi | `Pantau.tsx`, `PanelWaktuSesi.tsx` (baru), `src/lib/garisWaktu.ts` (baru, `susunGarisWaktu()`, + `tests/garisWaktu.test.ts`) |
| 21 | Kalimat "Nilai Akhir … referensi" dihapus dari koreksi kelas | `guru/(app)/koreksi/[sesiId]/page.tsx` |
| 22–25 | Koreksi kelas: jenis ujian dan tanggal sebagai lencana; panel kunci nilai dengan gembok, inisial guru, jam; riwayat kunci sebagai tombol berangka yang membuka garis waktu (kalimat "Nilai tidak bisa diubah sampai kunci dibuka" dihapus) | `koreksi/[sesiId]/page.tsx`, `PanelKunciNilai.tsx`, `src/components/Inisial.tsx` (baru), `inisial()` di `format.ts` (+ `tests/inisial.test.ts`) |
| 26 | Bagian "Paket guru lain yang bisa disalin" bisa disembunyikan; pilihan disimpan di cookie `paket-guru-lain` (path `/guru`, setahun) dan dibaca server, jadi halaman tidak berkedip | `guru/(app)/beranda/page.tsx`, `src/components/guru/BagianLipat.tsx` (baru) |
| 27–28 | Pantau: kartu "Waktu masuk & kumpul" menjadi pita (masuk awal, ujian, masih bisa ubah, kumpul; tidak berskala); info sesi menjadi baris berikon ("Batas terlambat N menit" tetap, karena siswa yang lewat batas tetap boleh masuk sebagai Terlambat). Catatan toleransi edit pindah ke dialog Edit admin; jam ruang tunggu dan paksa kumpul hanya di panel biru | `Pantau.tsx`, `src/components/admin/PitaWaktu.tsx` (baru) |
| 29 | Berita acara pengawas: siswa tidak hadir dikelompokkan per kelas, nomor urut dan nama sejajar | `FormBeritaAcara.tsx`, `kelompokPerKelas()` di `src/lib/beritaAcara.ts` (+ test di `tests/beritaAcara.test.ts`) |

Hasil uji terakhir (22 Des, di salinan dengan DB sementara): typecheck lolos, 454/454 test (38 file) di `TZ=UTC` dan WIB, build lolos. Alur dicoba lewat Edge headless pada 320–1920 px: kunci dan buka kunci nilai (riwayat bertambah), sembunyikan bagian + muat ulang + tombol Kembali, salin paket, edit waktu sesi oleh admin (masuk awal 0/3/60, toleransi edit 0 dan sama dengan toleransi kumpul), simpan dan finalkan berita acara dengan 30 siswa tidak hadir di tiga kelas, Pantau admin dan pengawas di kelima fase, dan alur siswa token → ruang tunggu → soal terbuka sendiri (batch 17–21).

**Perbaikan komentar 30–56** (24 Des, di-commit `102c554` di `beta.12`; semua berstatus `Selesai` di `docs/komentar-ui.md`). Hanya tampilan; API, aturan ujian, dan skema database tidak diubah:

| No | Perubahan | File |
|---|---|---|
| 30 | Kolom Sesi terjadwal di beranda guru menjadi garis titik (paling banyak 5 titik, sisanya `+N`; sesi terdekat ditonjolkan) | `src/lib/garisSesi.ts` (baru, `susunGarisSesi()`, + `tests/garisSesi.test.ts`), `src/components/guru/GarisSesi.tsx` (baru), `guru/(app)/beranda/page.tsx` |
| 31–32 | Baris mapel dan tingkat dihapus dari kedua tabel paket. Paket yang judulnya diganti guru hanya menampilkan mapel dan tingkat setelah dibuka | `guru/(app)/beranda/page.tsx` |
| 33–34 | Kolom Kelas menjadi daftar bertitik warna (biru IPA, emas IPS, abu-abu lainnya; lebih dari 4 kelas dua kolom) | `src/components/DaftarKelas.tsx` (baru, + `tests/daftarKelas.test.ts`), `guru/(app)/mengawas/page.tsx`, `admin/(app)/beranda/page.tsx` |
| 35 | "N siswa ≥3 pelanggaran" menjadi simbol peringatan dan jumlah, keterangan lengkap di tooltip | `admin/(app)/beranda/page.tsx` |
| 36–39, 44 | Pembersihan data: paragraf dan keterangan tiap baris dihapus dari daftar; keterangannya tetap tampil di dialog konfirmasi hapus | `KartuPembersihan.tsx` |
| 40–43 | Data master: font biasa berangka rata (kolom password tetap font mono agar 0/O dan l/1 terbedakan), "Sudah ikut ujian" dan subjudul dihapus. Peringatan password pindah ke tab Guru, **mengganti keputusan Jo 22 Des** yang mempertahankannya di subjudul | `admin/(app)/data/page.tsx` |
| 45 | Keterangan simbol leger menjadi daftar contoh sel dan artinya | `admin/(app)/leger/page.tsx` |
| 46–51 | Pengaturan: paragraf penjelas dihapus; empat kartu menjadi satu kartu dengan satu tombol Simpan yang hanya mengirim isian yang berubah | `FormPengaturan.tsx`, `KartuPeriode.tsx`, `admin/(app)/pengaturan/page.tsx`, `src/lib/pengaturanBerubah.ts` (baru, + `tests/pengaturanBerubah.test.ts`) |
| 52–53 | Jadwal massal: subjudul dan teks jumlah baris dihapus; "Maksimal 50 baris." hanya muncul saat penuh | `admin/(app)/sesi/massal/page.tsx`, `JadwalMassal.tsx` |
| 54–55 | Lencana status paket menjadi segel centang "Final" tanpa kata "siap"; Draf merah di halaman admin, kuning di halaman guru | `src/components/LencanaStatusPaket.tsx` (baru, dipindah dari `StafShell.tsx`, + `tests/lencanaStatusPaket.test.ts`), `EditorPaket.tsx`, beranda admin dan guru |
| 56 | "x/y dinilai" menjadi batang progres, hijau saat penuh | `guru/(app)/koreksi/page.tsx` |

Hasil uji (24 Des, di salinan dengan DB sementara): typecheck dan build lolos; 1014 dari 1019 test lolos di `TZ=UTC` dan WIB. Lima yang gagal semuanya di `tests/penyimpananBersih.test.ts` (Windows menolak membuat symlink, `EPERM`) dan gagal sama pada kode sebelum perubahan. Halaman yang berubah dibuka lewat Edge headless pada 320–1920 px tanpa luberan atau galat konsol.

**Saran #9–#13** (25 Des, branch `beta.12`, **belum di-commit**), dari PDF "Daftar hal yang mesti diperbaiki dan diperbaharui". Keputusan lengkap di `docs/PERMASALAHAN-DAN-SARAN.md`. Skema database dan aturan ujian tidak diubah:

| Saran | Perubahan | File |
|---|---|---|
| #9 | Editor paket: kartu ringkasan diam di samping dengan scroll sendiri (mulai 1024 px), soal ikut scroll halaman | `KolomRingkasan.tsx` dan `src/lib/sisaTinggi.ts` (baru), `EditorPaket.tsx` |
| #10 | "Leger nilai" menjadi "Daftar nilai" di menu, judul, dan Excel; alamat `/admin/leger` dan nama di kode tetap | `src/lib/leger.ts`, `admin/(app)/layout.tsx`, `admin/(app)/leger/page.tsx` |
| #11 | Pilihan paket "Judul - Nama guru"; pembeda "(Draf, 8 soal)" hanya untuk paket yang judul dan gurunya sama persis | `src/lib/labelPaket.ts` (baru), `FormSesi.tsx`, `JadwalMassal.tsx` |
| #12 | Kanan atas admin satu baris: "Admin Utama" atau "Admin Angkatan XI" | `sebutanAdmin()` di `dataMasterTampilan.ts`, `StafShell.tsx`, `prisma/seed.ts` (nama akun contoh) |
| #13 | Satu halaman login di `/` (ID, password, captcha) untuk siswa dan guru; admin tetap lewat 5 ketukan logo; `/siswa` dan `/guru` dialihkan ke `/` | `HalamanLogin.tsx` (baru), `LoginForm.tsx`, `LoginShell.tsx`, `app/page.tsx`, `api/auth/login`, `api/auth/logout`, `auth.ts` (`HALAMAN_LOGIN` menggantikan `LOGIN_PERAN`), `ganti-password/[peran]/page.tsx`, `AlurUjian.tsx`, `next.config.ts`. Dihapus: `PilihPeran.tsx`, `siswa/page.tsx`, `guru/page.tsx` |

Hasil uji (25 Des, di salinan dengan DB sementara yang sudah dihapus): typecheck dan build lolos; 1043 dari 1048 test lolos di `TZ=UTC` dan WIB. Lima yang gagal sama dengan sebelumnya (`tests/penyimpananBersih.test.ts`, symlink `EPERM` di Windows). Dicoba di Edge headless pada ukuran HP dan laptop: login siswa, guru, dan admin, password salah, keluar, "Login kembali" dari layar soal, halaman wajib ganti password (tampil dan keluar, tanpa menyimpan password baru), scroll editor paket, dan paket kembar.

Temuan terbuka di bagian Gusti (komentar UI dan Saran #9–#13, belum dikerjakan):
- Di Jadwal massal, nama guru di pilihan paket terpotong karena kolomnya sempit; teks lengkap muncul saat pilihan dibuka atau disorot mouse.
- Bila sesi login berakhir saat siswa masih di langkah token, yang muncul hanya pesan galat tanpa tombol "Login kembali" (perilaku lama, bagian Jo).
- Belum ada yang dicek di HP sungguhan.
- Titik ganda "S.Pd.." masih ada di pemberitahuan kunci `FormKoreksi.tsx:283` dan `KoreksiPerNomor.tsx:107` (nama bergelar diikuti titik kalimat). Panel kunci di koreksi kelas sudah tidak memakai kalimat itu.
- Kartu Token admin di Pantau meluber 15 px pada lebar 320 px (sudah ada sebelum sesi ini).
- Sejak Saran #13, form login tidak memuat petunjuk apa pun, termasuk "Masukkan NIS" untuk siswa tanpa NISN. ID dan password awal siswa ada di kartu peserta (Data master).
- Judul login dari admin hanya tampil di layar laptop, karena panel kiri login disembunyikan di HP.
- Sengaja tidak diubah: lembar cetak (berita acara, soal), dialog, layar soal, halaman Analisis butir dan Koreksi per nomor (masih teks di bawah judul).

**Catatan ketergantungan dari Gusti (9 Des), mohon ditinjau Jo:**
- `src/app/api/lampiran/[id]/route.ts`: ditambah izin untuk guru pengampu, yaitu guru yang mengajar mapel paket itu di kelas siswa. Aturannya sama dengan hak membuka halaman koreksi. Tanpa ini, guru pengampu yang bukan pembuat paket bisa membuka halaman koreksi, tetapi fotonya ditolak 403.
- `src/app/ujian/page.tsx`: tombol "Unggah foto hitungan" di beranda siswa dipertahankan dari versi Gusti, tetapi sekarang memakai aturan jendela Jo (`statusUnggah()`, `durasiUnggahEfektif()`). Dengan tombol ini, siswa yang sudah kumpul bisa kembali ke panel unggah.
- `src/lib/acak.ts`: ditambah `nomorLayarSiswa()` untuk menampilkan nomor layar siswa di halaman koreksi. `tests/nomorLayar.test.ts` memastikan hasilnya sama dengan urutan `soalUntukSiswa()`. `urutkanSoal` versi Gusti dibuang, diganti `acakPerTipe()`.
- `src/components/ujian/TampilanSoal.tsx`: teks soal dan opsi ditampilkan lewat `<TeksKaya>`, dan pembesar gambar dirender lewat `<Portal>`.

**Catatan ketergantungan dari Gusti (12 Des, Saran #1), mohon ditinjau Jo dan Raka:** (halaman pilih peran, `/siswa`, dan `LOGIN_PERAN` di bawah ini sudah diganti Saran #13, lihat catatan 25 Des)
- Jo: `src/app/page.tsx` kini halaman pilih peran (`src/components/PilihPeran.tsx`). Login siswa pindah ke file baru `src/app/siswa/page.tsx` (isi lama `page.tsx`), dan siswa yang masih login tetap diarahkan dari `/` ke `/ujian`. Tautan "Login kembali" di `AlurUjian.tsx` kini ke `/siswa`. Aturan ketukan ada di `src/lib/ketukRahasia.ts`. Baris kepemilikan Jo di `CLAUDE.md` ditambah `src/app/siswa/`.
- Raka: di `src/lib/auth.ts`, `LOGIN_PERAN` = `/siswa`, `/guru`, `/` (admin), dan `wajibAdmin()` memanggil `notFound()` (bukan redirect), jadi semua halaman admin menjawab 404 bagi yang belum login. `src/app/admin/page.tsx` dihapus. Logout admin dan `/ganti-password/admin` kini kembali ke `/`. `scripts/setup-produksi.ts` mencetak cara login admin. `api/auth/login` (captcha, batas percobaan) tidak diubah.
- Semua: bookmark `/admin` tidak berlaku lagi. Admin masuk dari `/` dengan mengetuk logo sekolah 5 kali dalam 3 detik.

**Catatan ketergantungan dari Gusti (14 Des, List Problem 3), mohon ditinjau Raka:**
- `src/lib/leger.ts`: query paralel, dan setiap mapel memakai `pesertaKelas()`. T-1 (`c06e742`) mengubah baris susulan yang dipakai leger admin.
- `api/admin/leger` belum menolak akun yang wajib ganti password. Ini bagian Raka dari P3-03, tidak diubah.
- Konsep skema opsional, **belum dibuat**: `@@unique([paketId, nomor])` di `Soal`, dengan migrasi yang lebih dulu menomori ulang nomor kembar (`ROW_NUMBER()`). Migrasi ini sekaligus menambah indeks di `paketId` (bagian P3-51).

**Catatan ketergantungan dari Gusti (22 Des, komentar UI), mohon ditinjau Jo dan Raka:**
- Jo: `siswa/page.tsx` (komentar 17), `ujian/page.tsx`, `AlurUjian.tsx`, dan `UnggahHitungan.tsx` (judul header, corak kawung, dua kolom di laptop; komentar 2, 18, 19).
- Raka: halaman admin (beranda, sesi baru, data, leger, pengaturan), `api/admin/pengaturan/route.ts` dan `settings.ts` (isian `judulLogin`, satu-satunya perubahan API), `judulLogin.ts`, `FormSesi.tsx`, `FormSusulan.tsx`, `FormPengaturan.tsx`, `PilihPengawas.tsx`, `Pantau.tsx`, `PanelWaktuSesi.tsx`, `PitaWaktu.tsx`, dan `garisWaktu.ts` (komentar 4, 11–16, 19, 20, 27, 28).
- Dipakai bersama: `StafShell.tsx`, `LoginShell.tsx`, `PilihPeran.tsx`, `globals.css` (`.corak-kawung`), `format.ts` (`inisial()`), `Inisial.tsx`, dan satu baris di `layout.tsx`.

**Catatan ketergantungan dari Gusti (25 Des, Saran #9–#13), mohon ditinjau Jo dan Raka:**
- Jo: `src/app/page.tsx` (siswa yang masih login ke `/ujian`, guru ke `/guru/beranda`, selain itu halaman login), penghapusan `src/app/siswa/` (baris kepemilikan Jo di `CLAUDE.md` ikut diubah), dan tautan "Login kembali" di `AlurUjian.tsx` yang kini ke `/`.
- Raka: `api/auth/login` (tanpa `peran: 'ADMIN'`, ID dicari di siswa dan guru sekaligus dan password yang cocok menentukan akunnya; ID yang dimiliki keduanya dihitung gagal di kedua akun; ID admin di form bersama dijawab "ID atau password salah."), `api/auth/logout`, `auth.ts`, `next.config.ts` (`redirects()`), `ganti-password`, `FormSesi.tsx`, `JadwalMassal.tsx`, `dataMasterTampilan.ts`, layout admin, dan `prisma/seed.ts`.
- Semua: `bersihkan()` di `tests/integrasi/bantu.ts` kini juga menghapus percobaan login guru.

## Keputusan & batasan

Keputusan pemilik proyek lengkapnya ada di `docs/PEMBAGIAN-TUGAS.md`. Ringkasnya:
- Server di **VPS**, diakses lewat internet. Database PostgreSQL, di VPS yang sama atau Supabase (belum diputuskan; rekomendasinya VPS).
- Satu database, dengan definisi akun di file skema tersendiri (`prisma/schema/akun.prisma`).
- Login tetap memakai sistem sendiri (bcrypt + `SesiLogin`).
- Pengawas adalah guru yang ditugaskan per sesi, bukan jenis akun baru.
- Versi full: hanya pindah tab yang dihitung pelanggaran. Log siswa dibuat minimal (login, mulai, kumpul, pindah tab). PrintScreen dan keluar layar penuh tidak dicatat.
- Sirine diganti **kunci layar** (8 Des): 1 menit untuk pelanggaran ke-1 dan ke-2, 5 menit untuk ke-3 dan seterusnya, ditegakkan di server, tanpa buka kunci manual, waktu ujian tetap berjalan. Suara sirine tetap bisa diatur admin, default mati.
- Jendela foto hitungan ditutup 15 menit setelah jam selesai sesi, terpisah dari toleransi edit dan kumpul (8 Des).
- Konsep skema boleh dibuat pemilik tugas, lalu ditinjau Raka (8 Des). Titik cabang branch tugas: `god-is-good`.
- Jo bekerja langsung di branch `beta.6` (keputusan Jo, 10 Des), bukan di branch `jo/murid-...` terpisah; sejak 15 Des di `beta.8`, dan sejak 18 Des malam di `beta.9`. Commit dan push hanya bila Jo memintanya.
- Keputusan Jo (15 Des): `KEMBALI_TAB` tetap dicatat ke log karena membawa durasi keluar untuk sheet Pelanggaran Excel. Test integrasi ikut `npm test` dan memakai DB dari `DATABASE_URL` (di laptop: DB dev `ujian`), jadi setiap test wajib membuat datanya sendiri dan menghapus hanya id yang dibuatnya. Perbaikan yang menyentuh file orang lain dicatat untuk pemiliknya, tidak dikerjakan Jo. Kehadiran ruang tunggu memakai kolom baru `masukRuangTungguAt` (bukan jeda waktu atau batas minimal). Soal di ruang tunggu hanya terbuka otomatis setelah siswa menekan Saya siap.
- Peta folder dan file proyek ada di `PETA-PROYEK.html` di root repo (keputusan Jo, 10 Des): format HTML yang bisa diedit (tombol Mode edit lalu Simpan, atau teks editor), berisi setiap folder dan file penting saja beserta pemiliknya, tanpa CDN. Peta diperbarui manual bila ada folder atau file penting baru. Pemilik file `src/lib` yang tidak tercantum di tabel `CLAUDE.md` (mis. `token.ts`, `unggahan.ts`, `format.ts`) ditentukan dari pemakainya dan belum dikonfirmasi tim.
- Saran dan masukan di luar analisis kode dicatat di `docs/PERMASALAHAN-DAN-SARAN.md` dengan nomor `Saran #N`, dan nomor itu dirujuk di komentar kode selama PRD belum ada (12 Des).
- Saran #1 (keputusan Gusti, 12 Des; halaman pilih perannya diganti Saran #13 pada 25 Des): Admin tidak punya halaman login; form-nya muncul setelah logo diketuk 5 kali dalam 3 detik. Cara ini hanya penyamar, keamanannya tetap dari password, captcha, dan batas percobaan.
- Saran #2 (keputusan Gusti, 12 Des): ekspor PDF soal hanya untuk pemilik paket, dan hanya bila paket Final dan semua sesi yang memakainya sudah ditutup. PDF dibuat lewat dialog cetak browser (tanpa pustaka PDF), kunci jawaban opsional, urutan mengikuti paket asli, dan tidak dicatat di log.
- Perbaikan List Problem 3 bagian Gusti (keputusan Gusti, 13 Des): hanya butir yang pemiliknya Gusti seorang, ditambah butir bagian C yang semua filenya milik Gusti (P3-30, 34, 37, 38). Pekerjaannya dibagi empat tahap, satu branch dan satu PR per tahap. Branch-nya bertumpuk karena Tahap 3 mengubah baris yang juga diubah Tahap 1. Push dan PR hanya setelah Gusti menyetujui (14 Des: "lanjutkan tanpa push").
- Merge `beta.7` (keputusan Raka, 14 Des): desain login tim tetap dipakai (`/` pilih peran, siswa di `/siswa`, admin lewat ketuk logo 5×, halaman admin 404 tanpa login); rute `/login` dan `/admin/loginPage` dari `beta.7` dibuang. Kelola akun memakai fitur tim; dari `beta.7` hanya diambil password terbaca (`passwordTeks`) di Data master. Toleransi kumpul dan masuk lebih awal kini per sesi (default 3 menit), toleransi edit tetap global.
- Keputusan Jo atas bagian Raka (17 Des; Raka menyerahkan pekerjaan admin ke Jo dan akan memeriksanya):
  - Kelas saat ujian disimpan di `PesertaSesi.kelasId`. Tidak ada perpanjangan waktu per siswa ("terlambat adalah konsekuensi siswa"). Ubah jam hanya per sesi.
  - Kenaikan kelas di Data master: unduh templat `.xlsx` (NISN, nama, kelas lama, kelas baru, status), isi oleh sekolah, impor + pratinjau, konfirmasi admin, baru DB diubah. Ada anjuran mengekspor nilai setahun lebih dulu.
  - Purge tahun ajaran: simpan nilai akhir dan data siswa (termasuk yang lulus), hapus sisanya (jawaban, log, foto, catatan dan poin esai, riwayat perubahan dan kunci nilai). Hanya setelah periode Genap diatur.
  - Periode semester diatur admin dengan kalender, berlabel Ganjil/Genap.
  - Sesi lintas grup dilarang. Hapus sesi hanya selama belum ada siswa yang masuk.
  - Pembersihan oleh admin di halaman jadwal sesi: gambar tak terpakai dan sesi login nonaktif setelah 14 hari, foto hitungan 14 hari setelah nilai dikunci. Log aktivitas siswa dihapus 7 hari setelah guru menekan Kunci nilai (waktunya mulai ulang setiap kali dikunci). Riwayat nilai dan kunci nilai tidak ikut dihapus oleh retensi ini.
  - Password siswa di Data master tersembunyi secara default (toggle). Backup ditunda ke paling akhir.
  - Folder kerja dan branch tidak diubah. Tanpa commit; Jo memilah sendiri.
- Ditetapkan Claude selama pekerjaan admin 17–18 Des (perlu ditinjau Raka):
  - Isi awal `kelasId` untuk data lama memakai kelas siswa sekarang, dan rekap lama menampilkan `noUrut` sekarang. `noUrut` di kelas yang berubah dinomori ulang menurut abjad.
  - Kenaikan kelas, purge, dan pembersihan global hanya untuk Admin Utama. Satu sesi bermasalah membuat seluruh keluarga sesinya dilewati purge.
  - Tanggal periode harus berada dalam dua tahun tahun ajarannya. Kode semester `GANJIL`/`GENAP`; tautan leger lama jatuh ke periode sekarang.
  - Susulan hanya bisa dibuat setelah sesi induk ditutup. Susulan tetap boleh dibuat walau nilai kelasnya sudah dikunci; retensi log dan foto hanya mencakup sesi yang ditutup sebelum kunci.
  - Hapus sesi yang sudah ditutup dan semua pesertanya Tidak hadir tetap diizinkan, dan catatan ketidakhadirannya ikut hilang.
  - Peringatan pengawas yang bertugas di grup lain tidak menyebut tanggal atau jam sesi grup itu. Jadwal yang sama persis ditolak di jadwal massal, tetapi di form satu sesi hanya menjadi peringatan.
- Claude tidak bisa mengunduh atau memasang binary sendiri, karena ditolak sistem izin. Pemasangan alat dan perintah yang butuh hak Administrator Windows dijalankan pengguna, misalnya lewat `! <perintah>`.
- Saran #3–#8 (keputusan Jo, 22 Des; rincian di `docs/PERMASALAHAN-DAN-SARAN.md`): sakelar foto per paket yang menyala otomatis tetapi boleh dimatikan guru; wajib jawab semua soal hanya di perangkat; kumpul otomatis di toleransi kumpul lewat antrean offline (foto tanpa antrean offline); tombol ke beranda ditahan hanya selama jendela unggah terbuka dan belum ada foto; 10 MB per file tanpa batas jumlah; gestur iPhone lewat jebakan riwayat dengan tenggang 2 detik **hanya** untuk sembunyi yang diawali geser tepi atau `popstate` (celah pindah aplikasi < 2 detik lewat geser tepi diterima).
- Saran #9–#13 (keputusan Gusti, 25 Des; rincian di `docs/PERMASALAHAN-DAN-SARAN.md`): soal ikut scroll halaman dan hanya ringkasan yang punya scroll sendiri; istilah "Daftar nilai" tanpa mengubah alamat `/admin/leger`; satu halaman login tanpa hint, contoh isian, dan sebutan peran. Akibatnya satu browser hanya untuk satu akun, karena `/` langsung membuka halaman akun yang masih login.
- Komentar UI (keputusan Gusti, 17–22 Des, folder ZIP `beta.8`): alat komentar hanya untuk pengembangan, kodenya terpisah di `src/app/api/komentar-ui/` dengan satu baris pemanggil di layout, tanpa pustaka baru, CDN, atau perubahan skema. Perbaikan dari komentar hanya mengubah tampilan, dan komentar yang kurang jelas ditanyakan dulu. Pilihan dialog: komentar 2 diterapkan di login dan header aplikasi; komentar 4 hanya judul besar login, sebagai satu-satunya pengecualian API (isian `judulLogin`, Admin Utama); corak batik **kawung**, **hanya di header** (kartu dan tabel tetap polos); panel Pantau berisi **waktu dan peserta**; komentar 22 lencana berikon; 23–25 ringkas dengan garis waktu; 27 pita waktu; 28 baris berikon.

## Pertanyaan terbuka

- **[TERJAWAB 8 Des]** Titik cabang untuk branch `raka/admin-...` dan kawan-kawan: tag `v0.9.1` belum ada. Jawaban: bercabang dari `god-is-good` (lokal dan `origin/god-is-good`). Branch tujuan PR untuk tugas kecil belum ditegaskan; asumsinya ke `god-is-good`, lalu `god-is-good` → `main` lewat PR.
- **[TERJAWAB 8 Des]** Apakah Jo sudah menyetujui daftar tugasnya? Jawaban: sudah. Keputusan tambahannya di `docs/PEMBAGIAN-TUGAS.md`, Keputusan nomor 8.
- **[TERJAWAB 8 Des]** Apakah Playwright (devDependency, ~150–300 MB browser) boleh dipakai untuk test end-to-end Jo #10? Jawaban Jo: jangan dipasang dulu. Gelombang 3 dimulai dengan test integrasi tanpa browser (route API langsung ke PostgreSQL).
- **[TERJAWAB 8 Des]** Kunci layar: (1) siswa bisa membuka aplikasi lain tanpa tambahan hukuman selama kunci berjalan; (2) siswa yang offline saat pindah tab bisa terkunci dua kali. Jawaban Jo: (1) diterima, diantisipasi lewat briefing guru agar siswa memakai kecerahan layar HP 70–80% sehingga lapisan merah mudah terlihat pengawas (bukan fitur, browser tidak bisa mengatur kecerahan, dan tidak ditambahkan ke aturan konfirmasi); (2) diperbaiki: kunci dihitung dari jam kejadian di perangkat (`waktuKejadian()` di `src/lib/kunciLayar.ts`).
- **[TERJAWAB 8 Des]** Foto HEIC dari iPhone ditolak (hanya PNG/JPG/PDF). Jawaban Jo: terima HEIC juga, untuk berjaga bila konversi otomatis ke JPEG gagal. Sudah diterapkan di `deteksiJenisLampiran()`. Chrome/Firefox di laptop belum bisa menampilkan HEIC, jadi tampilan lampiran di koreksi (Gusti #6) perlu menyediakan tombol unduh untuk file HEIC.
- Database di VPS atau Supabase, penyedia VPS, domain, dan siapa yang mengelola server.
- **[TERJAWAB 17 Des, Jo]** Apakah sesi lintas grup (temuan no. 6) boleh dibuat? Jawaban: dilarang.
- Jam ruang tunggu kini juga disinkronkan lebih dari 5 menit sebelum jam mulai (perubahan dari pekerjaan admin 18 Des). Dipertahankan, atau dikembalikan ke keputusan Jo 15 Des (hanya 5 menit terakhir)?
- Pekerjaan admin 17–18 Des: kapan tinjauan akhir menyeluruh, penerapan dua migrasi baru ke DB `ujian`, dan pembaruan dokumen dijalankan? Jo menunda keputusan ini (18 Des). Per 22 Des: `docs/PEMBAGIAN-TUGAS.md` #10 sudah disesuaikan (tanpa perpanjangan per siswa) dan `CLAUDE.md` sudah memuat modul dari List Problem 3; yang belum: tinjauan akhir, migrasi ke DB `ujian`, sisa butir `CLAUDE.md` dari pekerjaan admin (lihat Log sesi 18 Des), dan `PETA-PROYEK.html` (belum memuat `satuanWaktu.ts`, `gayaExcel.ts`, dan file admin baru).
- Pemilik modul bersama baru (`src/lib/galatApi.ts`, `idParam.ts`, `satuanWaktu.ts`, `gayaExcel.ts`, `src/components/kirimData.ts`): belum tercantum di tabel kepemilikan `CLAUDE.md` maupun `docs/PEMBAGIAN-TUGAS.md`. Usulan: Raka, dengan tinjauan ketiganya (22 Des).
- File PRD v1.0 belum ada di `docs/`, jadi kode kebutuhan baru belum bisa diberikan.
- Alur branch tim: `god-is-good` tertinggal 17 commit dari `main`, dan PR #6/#7 digabung langsung ke `main`. Apakah `god-is-good` disamakan dengan `main` dan tetap dipakai, atau `CLAUDE.md` bagian Git diubah ke alur branch → `main`? (perlu keputusan bersama Raka dan Gusti)
- Uji coba lewat laptop di LAN: perlukah alamat tetap? Jo menanyakan akses di `10.40.0.20`. Itu hanya bisa bila jaringannya memang 10.40.0.x: lewat DHCP reservation di router sekolah, atau router sendiri yang LAN-nya diubah ke 10.40.0.1/24 dengan reservation .20 untuk laptop. Belum diputuskan jaringan mana yang dipakai.
- **[TERJAWAB 15 Des, Jo]** Test yang butuh PostgreSQL: jadi bagian `npm test` (CI sudah punya DB). Akibatnya laptop tanpa PostgreSQL atau dengan migrasi tertinggal tidak bisa menjalankan `npm test` sampai lolos. Gusti #15 dan Raka #20 bisa memakai `tests/integrasi/bantu.ts`.
- Saran #1 dan #2 sudah masuk `main` fork `Falih16` lewat PR #2 (`aba342a`, 12 Des), digabung bersama perubahan lain dalam satu commit. Yang belum: apakah sudah sampai repo tim `NelHativa`, dan tinjauan Jo untuk Saran #2 (tinjauan Saran #1 kini mengikuti Saran #13).
- T-1 (`c06e742`): siswa yang tidak hadir di reguler dan susulan-1, lalu ikut susulan-2, kini memakai nilai susulan-2 di rekap, leger, dan kunci nilai. Dipertahankan atau di-revert? (Gusti memutuskan, Raka meninjau karena leger admin ikut berubah)
- Empat branch `gusti/guru-*`: kapan di-push, dan PR-nya ke mana (`main` fork `Falih16` atau repo tim)?
- Merge `beta.7`: migrasi `20261214120000_toleransi_sesi_password_teks` sudah diterapkan di PostgreSQL laptop Jo (15 Des) dan alur ruang tunggu lolos test integrasi. Ruang tunggu, kartu waktu di Pantau, dan kolom password di Data master belum dicoba di browser/HP.
- Password teks biasa (`passwordTeks`) berbenturan dengan semangat wajib ganti password (Tugas #16): password yang diganti pemiliknya tetap terlihat admin. Diterima Raka 14 Des; perlu ditinjau lagi sebelum produksi.
- Apakah ekspor PDF soal perlu dibuka juga untuk guru pengampu yang bukan pemilik paket, atau untuk admin? Sekarang hanya pemilik paket.
- **[TERJAWAB 22 Des]** Sudah masuk git sebagai `888e509` (`beta.10`) dan di-merge ke `beta.9`/`beta.11` bersama alat komentar UI (nonaktif kecuali `KOMENTAR_UI=1`, keputusan Jo). Pertanyaan semula: perubahan komentar UI di folder ZIP `beta.8` (17–22 Des): bagaimana dipindahkan ke git (branch dan PR apa, satu PR atau dipecah per pemilik file), dan apakah alat komentar UI ikut di-commit atau dihapus dulu? (Gusti memutuskan; Jo dan Raka meninjau file mereka) `docs/komentar-ui.md` perlu diperiksa sebelum commit karena bisa memuat nama siswa.
- DB `ujian` di laptop Gusti sudah menerima dua migrasi pada 17 Des, sedangkan clone `beta.6` dan branch `gusti/guru-*` belum punya migrasinya: diselaraskan dengan menarik migrasi dari `beta.8`, atau setiap folder memakai DB sendiri?

## Glosarium

| Istilah di kode | Arti |
|---|---|
| Paket soal (`PaketSoal`) | Kumpulan soal satu mapel/tingkat, dibuat guru. Status `DRAF` atau `FINAL` |
| Tipe soal `PG`/`PGK`/`BS`/`ESAI` | Pilihan ganda, pilihan ganda kompleks (lebih dari satu kunci), Benar/Salah, esai |
| Bobot, hitungan | Poin soal; `hitungan` menandai soal yang langkahnya dikerjakan siswa di kertas, sementara jawaban akhirnya ditulis di sistem |
| Sesi ujian (`SesiUjian`) | Jadwal pelaksanaan satu paket untuk satu atau beberapa kelas, dengan token 6 digit. Tipe `REGULER` atau `SUSULAN` |
| Susulan | Sesi ulang untuk siswa yang Tidak hadir, memakai paket yang sama (`sesiIndukId`) |
| Peserta (`PesertaSesi`) | Satu siswa dalam satu sesi |
| Kehadiran | `BELUM`, `HADIR`, `TERLAMBAT` (masuk lewat `batasTerlambatMenit`), `TIDAK_HADIR` |
| Kumpul, `caraKumpul` | Submit jawaban: `MANUAL` (siswa), `OTOMATIS` (penjadwal server), `PAKSA_ADMIN` |
| Toleransi edit / kumpul | Jeda setelah jam selesai: jawaban masih bisa diubah (edit), lalu hanya bisa dikumpulkan (kumpul) |
| Ragu | Tanda "ragu-ragu" pada jawaban. Tidak dicatat di log |
| Pelanggaran, sirine | Di kode saat ini: keluar tab, PrintScreen, keluar layar penuh. Pelanggaran ke-3 membunyikan sirine dan memberi notifikasi di dashboard. Versi full: hanya pindah tab, dan sirine diganti kunci layar |
| Kunci layar | Versi full (Jo #4/#7): setelah pelanggaran, layar siswa tertutup merah dan jawaban ditolak server selama 1 menit (pelanggaran ke-1–2) atau 5 menit (ke-3 dst.) |
| Grup kelas / angkatan | Pengelompokan kelas (mis. Angkatan XI) yang menjadi cakupan Admin Grup |
| Admin Utama / Admin Grup | `UTAMA` mengelola semua grup dan Pengaturan; `GRUP` hanya grupnya |
| Penugasan | Relasi guru, mapel, dan kelas yang diajarnya |
| Pantau | Dashboard pemantauan sesi untuk admin (polling 5 detik); dipakai juga guru pengawas dalam mode `PENGAWAS` |
| Pengawas (`PengawasSesi`) | Guru yang ditugaskan admin mengawasi sesi. Hanya pantau, lihat token, reset login, dan isi berita acara; tanpa akses soal |
| Berita acara (`BeritaAcara`) | Laporan pelaksanaan ujian, satu per sesi. `DRAF` → `FINAL` (hanya setelah sesi ditutup, lalu terkunci) |
| `Galat*`, `wajib*`, `akses*`, `sapu*` | Error, guard halaman (redirect), guard API, penyapuan terjadwal |

## Log sesi

Entri terbaru di atas. Isi setiap entri: apa yang dikerjakan, apa yang belum selesai, dan langkah berikutnya.

### 2026-12-25: Saran #9–#13, editor paket, teks admin, dan satu halaman login (Gusti, `beta.12`)

- **Dikerjakan:** lima butir PDF "Daftar hal yang mesti diperbaiki dan diperbaharui", dicatat sebagai Saran #9–#13. Rincian, file, dan hasil uji ada di bagian Gusti. Dokumen yang ikut disesuaikan: `docs/PERMASALAHAN-DAN-SARAN.md`, `README.md`, `CLAUDE.md`, `docs/PEMBAGIAN-TUGAS.md`, dan `PETA-PROYEK.html`.
- **Belum selesai:**
  - Semua perubahan belum di-commit (menunggu Gusti).
  - Belum dicek di HP sungguhan.
  - Nama akun admin di DB `ujian` laptop Gusti masih "Operator Sekolah (Admin Utama)", karena hanya `prisma/seed.ts` yang diubah. Nama ini masih muncul di log dan Excel, dan bisa diganti di Data master, tab Admin.
- **Berikutnya:**
  1. Coba di browser dan HP: login siswa dan guru di `/`, 5 ketukan logo, dan editor paket. Pakai jendela samaran untuk dua akun sekaligus.
  2. Commit di `beta.12`; bisa dipecah per saran, tetapi `admin/(app)/layout.tsx` (#10 dan #12) dan dokumen dipakai bersama.
  3. Beri tahu Jo dan Raka bahwa Saran #13 mengganti halaman pilih peran 12 Des, lalu minta mereka meninjau file di catatan 25 Des.

### 2026-12-24: Perbaikan tampilan komentar UI 30–56 (Gusti, `beta.12` `102c554`)

- **Dikerjakan:** alat komentar UI diaktifkan sementara, lalu 27 komentar (30–56) di halaman guru dan admin diselesaikan. Alatnya dimatikan lagi 25 Des (`KOMENTAR_UI=0` di `.env`), kodenya tetap ada. Rincian, file, dan hasil uji ada di bagian Gusti.
- **Belum selesai:**
  - Belum dicek di HP sungguhan.
  - `npm run dev` di port 3000 (laptop Gusti) dua kali macet (satu inti CPU penuh, tidak menjawab; 24 dan 25 Des). Normal lagi 25 Des setelah PostgreSQL di WSL dinyalakan **lebih dulu**, lalu server dijalankan ulang, tanpa menghapus `.next`. Penyebab pastinya belum terbukti: salinan di port 3917 tidak macet walau database mati.
- **Berikutnya:**
  1. Cek halaman yang berubah di browser dan HP. Nyalakan PostgreSQL di WSL sebelum `npm run dev`.
  2. Perubahan sudah di-commit `102c554` (25 Des, `beta.12`). Raka meninjau file admin, Gusti meninjau file guru, dan Jo diberi tahu soal komentar 43.

### 2026-12-22: Saran #3–#8, foto hitungan, kumpul, dan gestur iPhone di `beta.11`, commit `1366ea2` (Jo)

- **Cara kerja:** permintaan tambahan Jo dicatat sebagai Saran #3–#8 di `docs/PERMASALAHAN-DAN-SARAN.md`, keputusan ditanyakan lebih dulu, lalu subagen Haiku dua gelombang (G1 sakelar foto + S1 kumpul paralel; S2 foto siswa + S3 gestur iPhone paralel). Setiap diff ditinjau Claude; perbaikan kecil oleh Claude (beranda siswa mengikuti sakelar, route lampiran tanpa query tambahan, kelas mode gelap, helper test integrasi).
- **Dikerjakan:** semua butir di tabel Saran #3–#8 bagian Jo. Migrasi `20261222120000_konsep_jo_foto_hitungan` diterapkan ke DB `ujian_raka`. `CLAUDE.md` diperbarui (sakelar foto, aturan kumpul, gestur iPhone, batas file). Uji: typecheck, 1001/1001 test di WIB dan UTC, build lolos. Jo memutuskan tenggang 2 detik khusus gestur dipertahankan, lalu meng-commit dan mem-push semuanya sebagai `1366ea2`.
- **Belum selesai:**
  - Belum dicoba di browser dan HP; gestur geser kembali belum dicoba di iPhone sungguhan (langkah uji di bawah).
  - DB `ujian` lokal belum punya tiga migrasi terakhir (dua dari 17 Des dan yang baru).
  - Tinjauan Gusti (editor paket, route soal) dan Raka (konsep skema).
- **Berikutnya:**
  1. Minta Gusti dan Raka meninjau file mereka di `1366ea2`.
  2. `npm run db:deploy && npm run db:generate` di DB `ujian`.
  3. Coba di browser/HP: sakelar foto di editor paket (menyala sendiri saat soal hitungan disimpan); Kumpulkan terkunci sampai semua dijawab; kumpul otomatis saat waktu edit habis; offline lalu kumpul lalu online lagi; tombol ke beranda ditahan sampai ada foto; unggah lebih dari 5 file.
  4. Di iPhone: geser dari tepi kiri di layar soal (harus tetap di ujian, tanpa pelanggaran); pindah aplikasi > 2 detik (harus tercatat); setelah kumpul, gestur kembali bisa keluar. Di Android Chrome: overscroll tidak membuka halaman sebelumnya.

### 2026-12-22: Sisa List Problem 3 di `beta.11` (Jo)

- **Dikerjakan:**
  - Merge `origin/beta.10` ke `beta.9` diselesaikan ulang dari cadangan resolusi konflik (merge pertama di `beta.10` hilang karena `MERGE_HEAD` terhapus lalu `git reset --hard`). Jo meng-commit hasilnya sebagai `bd5d4a8` dan mem-push branch baru `beta.11`; dicek bahwa `beta.11` memuat seluruh `origin/beta.10`.
  - Putaran 1 (langsung oleh Claude, di-commit Jo `23be718`): butir C P3-24, 26, 28, 33, 40, 41. Ditemukan dan dicatat dua butir baru, P3-53 dan P3-54, serta koreksi P3-08.
  - Putaran 2 (subagen Haiku, gelombang 1 paralel lima task A–E, lalu task F; setiap diff ditinjau Claude, dua perapian kecil dikerjakan Claude): P3-15 bagian guru, P3-18, P3-35, P3-53, P3-54. Rinciannya di bagian Jo.
  - Dokumen: status dan ringkasan "Sisa per 22 Des 2026" di `docs/List Problem 3.md`, aturan baru di `CLAUDE.md` (galat dari `galatApi.ts`, `idDariUrl`/`idSah`, `kirimJson`, `satuanWaktu.ts`, `gayaExcel.ts`, `bacaIsi`, cache `soalRingkasPaket`), dan `docs/PEMBAGIAN-TUGAS.md` (tanggal, Raka #10 tanpa perpanjangan per siswa, rujukan List Problem 3, pertanyaan pemilik modul bersama).
  - Uji akhir: typecheck, 960/960 test (276 integrasi di DB `ujian_raka`), build lolos.
- **Belum selesai:**
  - Putaran 2 (45 file) sudah di-stage tetapi belum di-commit, menunggu Jo.
  - Belum dicoba di browser: login guru dan gagal login (captcha dimuat ulang), ganti password, editor paket (tambah/hapus soal, unggah gambar, impor Excel, Finalkan), salin paket, kunci nilai, berita acara, siswa menjawab soal, dan `/guru/paket/abc` → 404.
  - Tinjauan Gusti dan Raka untuk file mereka (daftar di bagian Jo).
  - DB `ujian` lokal belum punya dua migrasi 17 Des, jadi test integrasi hanya lolos di `ujian_raka`.
- **Berikutnya:**
  1. Commit putaran 2 di `beta.11` (satu commit atau dipecah, lihat Pertanyaan terbuka), lalu push.
  2. `npm run db:deploy && npm run db:generate` di DB `ujian`, lalu `npm test` tanpa `DATABASE_URL` khusus.
  3. Coba alur di atas di browser, lalu minta Gusti dan Raka meninjau dan pindah ke `beta.11`.
  4. Tetapkan pemilik modul bersama baru dan perbarui tabel kepemilikan di `CLAUDE.md` dan `PETA-PROYEK.html`.

### 2026-12-22: Merge `origin/beta.10` ke `beta.9` (Jo)

- **Dikerjakan:** `beta.9` (`f4f1215`, berisi pekerjaan admin `08ee346`) digabung dengan `origin/beta.10` (`888e509`: PR #11–#13 dan perbaikan tampilan komentar 1–29). Konflik di 12 file diselesaikan dengan memadukan keduanya:
  - Teks penjelas yang dihapus komentar UI tetap dihapus (beranda admin, catatan periode di leger, sesi baru, pengawas), kecuali peringatan password di subjudul Data master yang dipertahankan karena menyangkut keamanan (keputusan Jo).
  - Fitur admin tetap ada di tata letak baru: ruang dan pesan kunci jam di `FormSesi.tsx`, pesan susulan yang baru di `FormSusulan.tsx`, `bacaBodyJson`/peringatan toleransi + `judulLogin` di `api/admin/pengaturan`.
  - `Pantau.tsx` memakai `PanelWaktuSesi`/`PitaWaktu` dari `beta.10`, ditambah baris ruang dan tombol Ubah jam dari `beta.9`; catatan toleransi edit pindah ke dialog Edit waktu.
  - `AlurUjian.tsx` memuat penjaga urutan muat (Raka #10) dan `panelUnggah` (komentar UI).
  - `FormSusulan.tsx`: lencana "Sudah dijadwalkan susulan" dibuang, karena `beta.9` sudah tidak menampilkan siswa itu (kolom `dijadwalkan` tidak ada lagi).
  - Alat komentar UI ikut dibawa dan tetap nonaktif kecuali `KOMENTAR_UI=1` (keputusan Jo). Alasan memakai merge (bukan cherry-pick): `beta.10` nanti bisa maju ke `beta.9` tanpa konflik ulang.
- **Berikutnya:** `/cek`, lalu coba Pantau, form sesi, dan alur ujian siswa di browser, karena dua sisi mengubah file yang sama.

### 2026-12-22: Alat komentar UI dan perbaikan tampilan komentar 1–29 (Gusti, folder ZIP `beta.8`, 17–22 Des)

- **Cara kerja:** dikerjakan langsung oleh Claude di salinan ZIP `beta.8` tanpa `.git` di laptop Gusti. Setiap batch komentar: baca komentar, tanya Gusti untuk yang kurang jelas atau bersifat pilihan visual (dengan pratinjau), rencana disetujui, test lebih dulu untuk fungsi murni, lalu diuji di salinan proyek dengan DB sementara lewat Edge headless dan tangkapan layar yang dilihat langsung. Tanpa commit.
- **Dikerjakan:**
  - 17 Des: alat komentar UI sementara (rinciannya di bagian Gusti). Lalu `npm install`, `.env` dari `.env.example`, `npm run db:generate` (Prisma Client belum ada setelah install), dan dua migrasi tertinggal diterapkan ke DB `ujian` atas persetujuan Gusti.
  - 17 Des: komentar 1–16 (teks login, judul login yang bisa diubah Admin Utama, teks penjelas dihapus). Uji: 443 test, build, 169 cek browser.
  - 21 Des: komentar 17–21 (petunjuk login siswa, corak kawung di header, kartu dilebarkan, panel waktu di Pantau, teks koreksi). Uji: 449 test, build, alur siswa sampai soal terbuka sendiri.
  - 21–22 Des: komentar 22–29 (koreksi kelas, beranda guru, Pantau dan berita acara pengawas). Uji: 454 test di UTC dan WIB, build, semua alur di bagian Gusti.
  - Status komentar 1–29 di `docs/komentar-ui.md` diubah menjadi `Selesai`; tidak ada yang tersisa `Baru` (22 Des).
  - 22 Des: alat komentar disembunyikan (`KOMENTAR_UI=0` di `.env`), kodenya tetap ada.
- **Belum selesai:**
  - Semua perubahan belum masuk git, karena folder ini tidak punya `.git`. Daftar file lengkap di bagian Gusti.
  - Belum dicek di HP sungguhan.
  - Belum ditinjau Jo, Raka, dan Gusti, termasuk satu isian API baru (`judulLogin` di `api/admin/pengaturan`, milik Raka).
  - Temuan kecil yang tidak diubah: titik ganda "S.Pd.." di dua pemberitahuan kunci, dan kartu Token admin meluber pada lebar 320 px.
- **Berikutnya:**
  1. Pindahkan perubahan ke clone git (bandingkan file per file dengan `beta.8`; `package-lock.json` dan `next-env.d.ts` jangan ikut tanpa dicek), lalu buat PR yang ditinjau Jo dan Raka untuk file mereka. Periksa `docs/komentar-ui.md` sebelum ikut di-commit.
  2. Putuskan nasib alat komentar UI: tetap di repo (nonaktif kecuali `KOMENTAR_UI=1`) atau dihapus sebelum PR (langkahnya di `KomentarUi.tsx`).
  3. Cek di HP: halaman login, beranda dan alur ujian siswa (dua kolom di laptop, satu kolom di HP), Pantau dengan pita waktu, dan panel kunci nilai.
  4. Bila ingin komentar baru: isi `KOMENTAR_UI=1`, jalankan ulang `npm run dev`, dan biarkan satu terminal WSL terbuka supaya PostgreSQL tidak mati.

### 2026-12-18: Commit pekerjaan admin `08ee346` (Jo)

- **Dikerjakan:**
  - Claude menyiapkan teks perintah commit dengan dua `-m` (judul, lalu isi berbutir). Jo meng-commit seluruh pekerjaan admin 17–18 Des sebagai `08ee346`, sekaligus `CONTEXT.md` versi handoff sebelumnya (248 file).
  - `CONTEXT.md` disesuaikan dengan commit itu: status "belum di-commit" pekerjaan admin diganti `08ee346`, dan perubahan murid 15 Des ditandai `a2130f1`.
  - Status `docs/List Problem 3.md` dicocokkan ulang dengan kode di `beta.9`: 41 selesai, 1 tidak digabung (P3-27), 4 sebagian (P3-15 bagian guru, P3-18, P3-29, P3-35), 6 belum (P3-24, 26, 28, 33, 40, 41; semuanya perapian kode). Ringkasannya di bagian "Sisa per 18 Des 2026" di akhir dokumen itu.
  - Jo membuat branch `beta.9` di `08ee346` dan mem-push-nya (`origin/beta.9`). `origin/beta.8` tetap di `a2130f1`.
- **Belum selesai:**
  - Perubahan `CONTEXT.md` dari handoff ini belum di-commit.
  - Langkah penutup pekerjaan admin dari entri di bawah ini masih berlaku: tinjauan akhir, migrasi ke DB `ujian`, pembaruan dokumen, dan uji di browser.
- **Berikutnya:**
  1. Commit perubahan `CONTEXT.md` ini di `beta.9` bila Jo setuju.
  2. Lanjutkan butir "Berikutnya" pada entri 18 Des di bawah ini.

### 2026-12-18: Seluruh sisa bagian Raka (admin & server) lewat subagen, di laptop Jo (17–18 Des)

- **Cara kerja:** Raka menyerahkan pekerjaan admin ke Jo. Claude sebagai orkestrator membagi sisa tugas Raka menjadi empat subbagian dan delapan task (A1, A2, B1, B2, C1, C2, D1, D2). Setiap task dikerjakan satu subagen (opus atau sonnet), ditinjau subagen lain, lalu diperbaiki. Task berjalan berurutan; hanya perbaikan D2 yang dibagi ke dua subagen paralel dengan file terpisah (atas permintaan Jo).
  - Test dijalankan ke DB sementara `ujian_raka` dengan `UPLOAD_DIR` di scratchpad. Setelah setiap task, Claude memastikan isi DB `ujian` dan `data/uploads` tidak berubah.
  - Tanpa commit dan tanpa perubahan index. Batas pemakaian 5 jam sempat memutus subagen empat kali; setiap kali dilanjutkan dari titik terakhir.
- **Dikerjakan:** semua butir di tabel bagian Raka yang bertanda "18 Des". Keputusan Jo dan ketetapan Claude ada di Keputusan & batasan.
  - Dokumen: status di `docs/List Problem 3.md` dan `docs/PERMASALAHAN-DAN-SARAN.md` disesuaikan dengan commit yang ada, dan `docs/PEMBAGIAN-TUGAS.md` mendapat bagian "Backup: dikerjakan paling akhir".
  - Hasil uji akhir: typecheck lolos, 914/914 test (74 file) di WIB dan UTC, build lolos.
- **Insiden:**
  1. Satu gambar soal terhapus oleh `prisma/seed.ts` lama dan tidak bisa dipulihkan (lihat Lingkungan lokal).
  2. Satu subagen sekali tersambung ke DB `ujian` (hanya 5 `COUNT`); isinya terbukti sama dengan cadangan.
  3. Satu subagen menjalankan `git mv` sehingga index berubah; sudah dikembalikan (index kosong, working tree tidak berubah).
- **Belum selesai:**
  - Tinjauan akhir menyeluruh atas seluruh diff admin, lalu satu gelombang perbaikan, termasuk temuan kecil yang ditampung di bagian Raka.
  - Dua migrasi baru belum diterapkan ke DB `ujian`.
  - `CLAUDE.md` belum diperbarui. Yang perlu ditambahkan:
    - modul bersama baru: `galatApi.ts`/`bacaBodyJson`, `idDariUrl`, `kirimJson`, `aksesSesiInduk`, `sesiAdmin.ts`, `ubahSesi.ts`, `periode.ts`, `penyimpanan.ts` untuk gambar soal;
    - aturan `PesertaSesi.kelasId`;
    - kode log baru di `KODE_LOG` (`labelAktivitas.ts`), dan log hanya ditulis lewat `catatLog`/`tulisLog`;
    - urutan kunci SesiUjian → PesertaSesi → Siswa;
    - cache Pengaturan 15 detik;
    - retensi dan pembersihan;
    - `npm test` butuh PostgreSQL;
    - antrean jawaban pada 409;
    - uraian `tutupSesi()`.
  - Juga belum diperbarui: `docs/PEMBAGIAN-TUGAS.md` (#10 tanpa perpanjangan per siswa), `PETA-PROYEK.html`, dan catatan halaman kesehatan di `docs/DEPLOY-VPS.md`.
  - Belum ada yang dicoba di browser atau HP, dan templat kenaikan kelas belum dibuka di Excel.
  - Brief, laporan per task, ledger, dan diff per task ada di `/tmp/claude-1000/s/974872066383/scratchpad/raka/`. Folder itu sementara dan bisa hilang saat reboot. Salin ke tempat permanen di luar repo bila Raka membutuhkannya.
- **Berikutnya:**
  1. Jo memutuskan apakah langkah penutup dijalankan (lihat Pertanyaan terbuka): tinjauan akhir menyeluruh dan perbaikannya, `npm run db:deploy` + `npm run db:generate` ke DB `ujian`, lalu pembaruan dokumen.
  2. Coba di browser: Data master (akun admin, password, periode, kenaikan, purge), jadwal massal, ubah/hapus sesi, Pantau (Ubah jam, ruang tunggu), kartu pembersihan, `/admin/kesehatan`. Di HP: ruang tunggu dan pita jam diubah.
  3. Jo memilah working tree menjadi beberapa commit. Raka meninjau seluruh pekerjaan admin. Jo meninjau file murid yang berubah dan keputusan sinkron ruang tunggu, dan Gusti meninjau file `mengawas`, nilai, dan koreksi.
  4. Hapus DB `ujian_raka` dan `ujian_raka_bayangan` setelah semuanya selesai.

### 2026-12-15: Sisa tugas murid, test integrasi, dan perbaikan ruang tunggu di `beta.8` (Jo)

- **Cara kerja:** Claude sebagai orkestrator. Subagen paralel dengan file yang tidak beririsan (perbaikan kecil, test integrasi, tinjauan `beta.7` baca saja; lalu klien dan server untuk empat temuan), diff ditinjau Claude, lalu `/cek`. Tanpa commit.
- **Dikerjakan:**
  - Error dev server setelah pull (`Unknown field toleransiKumpulMenit`, Pantau 500 `Invalid time value`) ternyata karena Prisma Client lama dan migrasi belum diterapkan, bukan karena resolusi konflik merge `ab425b6` (tidak ada penanda konflik; typecheck dan test lolos). `db:generate` dan `db:deploy` dijalankan.
  - `README.md` (di-commit Jo `02d7469`, `5fd42eb`, di-push ke branch baru `beta.8`): `hostname -I` setelah `npm run dev`, "Cek kesiapan sistem", "Sebelum menjalankan web" (`db:deploy` + `db:generate`), dan "Melihat daftar akun lengkap" (rujukan `prisma/seed.ts`, aturan ID/password, Data master, Prisma Studio, `psql`).
  - Perbandingan `docs/PEMBAGIAN-TUGAS.md` dengan kode: sisa terbesar ada di Raka (#10, #11, #13, #14, #17, #20).
  - Bagian murid: temuan terbuka lama, P3-46/25/27/29/35, Jo #10 test integrasi, bug ruang tunggu macet dan Saya siap, lalu empat temuan dari tinjauan `beta.7` (lonjakan jam mulai, sinkron jam ruang tunggu, `BelumMulai` macet, kehadiran ruang tunggu dengan konsep skema `masukRuangTungguAt`). Rinciannya di bagian Jo.
  - Migrasi `20261214193031_konsep_jo_ruang_tunggu` dibuat dan diterapkan ke DB lokal (`npm run db:migrate`, hanya `ADD COLUMN`).
  - `/cek` akhir: typecheck lolos, 427/427 test di UTC dan WIB, build lolos.
- **Belum selesai:**
  - Semua perubahan bagian murid belum di-commit (menunggu tinjauan Jo): 19 file diubah (route `mulai`, `peristiwa`, `token`, GET sesi, `ujian/[sesiId]/page.tsx`, `AlurUjian.tsx`, `LayarUjian.tsx`, `pengelolaSimpan.ts`, `batasToken.ts`, `jamServer.ts`, `kunciLayar.ts`, `ujianSiswa.ts`, `unggahFoto.ts`, `waktu.ts`, `prisma/schema/ujian.prisma`, `docs/List Problem 3.md`, tiga test) dan file baru (`src/lib/jeda.ts`, migrasi baru, `tests/integrasi/`, `tests/jeda.test.ts`, `tests/cacheSoal.test.ts`), ditambah `CONTEXT.md` ini.
  - Belum ada yang dicek di HP atau browser (browser bawaan Claude tidak tersedia).
  - Temuan terbuka di bagian Jo (aturan HADIR, kedip offline di Pantau, cabang token bersamaan, catatan `npm test` butuh DB).
- **Berikutnya:**
  1. Jo mencoba di HP: ruang tunggu → Saya siap → soal terbuka sendiri, layar dikunci selama ruang tunggu, `BelumMulai`, jeda detak di tab Network. Wake Lock butuh `npm run dev:https` atau mkcert untuk `192.168.1.14`.
  2. Putuskan aturan HADIR ruang tunggu, lalu commit perubahan di `beta.8` (bisa dipecah: perbaikan kecil, test integrasi, ruang tunggu + jeda, konsep skema).
  3. Catat di `CLAUDE.md` dan `README.md` bahwa `npm test` butuh PostgreSQL dengan migrasi terbaru.
  4. Raka meninjau konsep skema `masukRuangTungguAt`, cache soal, dan temuan `beta.7` di bagiannya (lihat catatan Jo 15 Des di bagian Raka).

### 2026-12-14: Fitur admin `beta.7` dan merge ke `Anak-CFO-ini-lagi-brach` (Raka)

- **Cara kerja:** Claude sebagai orkestrator, subagen Haiku (effort xhigh) berurutan, dan setiap hasil ditinjau serta diuji ulang. Tidak ada commit oleh Claude.
- **Dikerjakan di `beta.7` (SQLite, di-commit Raka sebagai `5c83682`):** toleransi kumpul dan masuk lebih awal per sesi (kartu di Pantau di bawah Token, aksi `ATUR_WAKTU`), ruang tunggu (langkah `MENUNGGU`, soal terbuka otomatis tepat jam mulai), edit akun dengan password terbaca, dan rute login `/login` dan `/admin/loginPage`. Diuji runtime dengan curl pada DB SQLite sementara.
- **Merge ke `Anak-CFO-ini-lagi-brach`:** 23 file berkonflik, dan sebagian hasil merge otomatis ternyata rusak (toleransi kumpul global terhapus, kolom skema hilang karena skema sudah pindah ke `prisma/schema/`). Penyelesaiannya:
  - Login, auth, dan dokumen memakai versi tim. `src/app/login/`, `src/app/admin/loginPage/`, `EditAkun.tsx`, `api/admin/akun`, dan `prisma/schema.prisma` lama dibuang.
  - Kolom baru di `prisma/schema/ujian.prisma` dan `akun.prisma`, plus migrasi `20261214120000_toleransi_sesi_password_teks`. Migrasi ini juga menyalin toleransi kumpul global lama ke sesi yang masih terbuka, lalu menghapus kunci global itu.
  - Toleransi per sesi dipasang di `penutupan.ts`, `pantau.ts` (`responsPantau`), mengawas, berita acara, Pengaturan (kini hanya toleransi edit), seed, dan `scripts/setup-produksi.ts`.
  - `Pantau.tsx` dibangun ulang dari versi tim, ditambah kartu waktu (tombol Edit hanya untuk admin) dan modalnya. `/ujian` menggabungkan ruang tunggu dengan unggah foto.
  - `passwordTeks` diisi di ganti password, reset, buat siswa/guru, impor, dan seed. Kolom Username/Password ditambahkan di Data master (password guru hanya untuk Admin Utama).
- **Belum selesai:**
  - Merge belum di-commit.
  - Migrasi belum diterapkan ke DB mana pun, dan tidak ada uji runtime di PostgreSQL.
  - Ruang tunggu dan kartu waktu belum dicoba di browser.
- **Berikutnya:** Raka meninjau `git diff --cached`, lalu `git commit`. Di laptop yang punya PostgreSQL (mis. Jo): `npm run db:deploy`, lalu uji ruang tunggu → soal terbuka sendiri, edit waktu di Pantau (admin dan pengawas), dan kolom password di Data master.

### Ringkasan sebelumnya (26 Nov s.d. 14 Des 2026)

- **13–14 Des (Gusti):** perbaikan List Problem 3 bagian Gusti (P3-17, 37, 49, 48, 47, 38, 30, 34, dan temuan baru T-1) dalam 14 commit di empat branch bertumpuk `gusti/guru-*`, lokal dan belum di-push. `/cek` lolos (355 test). T-1, tujuan PR, dan temuan minor masih menunggu (lihat bagian Gusti dan Pertanyaan terbuka).
- **12 Des (Gusti):** Saran #1 (halaman pilih peran, login siswa di `/siswa`, form admin muncul setelah logo diketuk 5 kali, `wajibAdmin()` → 404) dan Saran #2 (ekspor PDF soal lewat dialog cetak) di salinan ZIP `beta.6`, lalu masuk `main` fork `Falih16` lewat PR #2 (`aba342a`). Rumus KaTeX dan gambar di PDF serta halaman pilih peran di HP belum dicek. Rinciannya di bagian Gusti.
- **11 Des (Jo):** uji coba bersama lewat `npm run dev` di laptop Jo (LAN, lihat Lingkungan lokal), koreksi port `dev:https` (3000), dan `PETA-PROYEK.html` di root repo (`bdeca06`). Tampilan peta di browser dan pemilik beberapa file `src/lib` belum dikonfirmasi.
- **26 Nov (persiapan demo):** orientasi proyek, dokumentasi agen (`CLAUDE.md`, `CONTEXT.md`, `/cek`, `/handoff`), HTTPS lokal dengan mkcert dan firewall WSL untuk akses dari HP. Rinciannya di `docs/arsip/demo-2026-11.md`.
- **7 Des (Raka):** analisis kode admin & server, `CLAUDE.md`/`CONTEXT.md` ditulis ulang untuk versi full + VPS, catatan demo diarsipkan. Lalu fondasi #1–#5 lewat subagen Haiku (PostgreSQL + skema banyak file, transaksi penutupan, penjadwal terpisah, WIB); subagen #6/#7/#8/#19 dihentikan pengguna dan ditinjau 9 Des.
- **8 Des (Jo):** PostgreSQL 18.6 lewat apt di laptop Jo. Gelombang 1 (#3, #5, #8, #9) dan gelombang 2 (#1, #2, #4, #6, #7, konsep skema `20261207193801_konsep_jo_gelombang2`, setelan `suaraSirine`/`durasiUnggahFotoMenit`), HEIC diterima, kunci dihitung dari jam kejadian. Di-commit `58a6fe0`.
- **9 Des (Raka):** fitur admin P0 lewat subagen Haiku di `like-a-dragon` (commit Raka `f4e4bc4`, lalu `upstream/main` berisi PR #6 digabung): perbaikan temuan admin 1, 2, 4, 5, log admin #18, `start:produksi`, keamanan login #16, data master #9, `PORT_DB` di `docker-compose.yml`. Keputusan Raka: password awal siswa = tanggal lahir, guru baru/reset wajib ganti. Impor 200 siswa ±23 detik (bcrypt), perlu diukur di VPS.
- **10 Des (Jo):** perbaikan List Problem 3 bagian murid di `beta.6` lewat subagen: Kelompok 1 (P3-10, P3-11, P3-15 bagian siswa, P3-20) di-commit `b470b99`, lalu P3-45, P3-52, P3-09 (`vitest.config.ts` dengan alias `@/`) di-commit `df2b0fb`. Rinciannya di tabel bagian Jo.
- **8–9 Des (Gusti):** PostgreSQL di WSL laptop Gusti, `like-a-dragon` digabung ke branch `2` fork `Falih16` (merge `9d8da6c`), konsep skema `20261208134447_konsep_gusti_gelombang1`, foto hitungan memakai backend Jo, acak soal memakai `acakPerTipe()`, dan tiga bug kolom Json PostgreSQL diperbaiki (`1c32629`).
