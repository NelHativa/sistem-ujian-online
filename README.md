# Sistem Ujian Online SMAS Bina Taruna

Aplikasi ujian berbasis web untuk SMAS Bina Taruna. Siswa mengerjakan ujian dari laptop atau HP, guru menyusun paket soal dan mengoreksi, serta admin memantau sesi dan mengekspor nilai ke Excel. Aturan waktu, token, satu sesi aktif per siswa, penguncian jawaban, dan paksa kumpul dijalankan di server.

Stack: Next.js 15 (App Router), Prisma dengan PostgreSQL 17, ExcelJS, dan Tailwind CSS. Font dipasang lokal, tanpa CDN.

Kode kebutuhan di komentar (AUTH-01, UJI-09, dan seterusnya) merujuk ke PRD Sistem Ujian Online v1.0. Dokumen itu belum ada di repo, lihat [docs/README.md](docs/README.md).

## Pengembangan lokal

Butuh Node.js 22 dan PostgreSQL lokal, lewat Docker (`npm run db:up`) atau dipasang langsung.

```bash
cp .env.example .env
npm install
npm run db:up          # PostgreSQL lokal di port 5432
npm run db:deploy      # terapkan migrasi
npm run db:generate    # buat Prisma Client
npm run dev:reset      # hapus seluruh data, lalu isi data contoh
npm run dev            # http://localhost:3000
```

Tanpa Docker (misalnya di WSL), pasang PostgreSQL langsung dan lewati `npm run db:up`:

```bash
sudo apt install -y postgresql
sudo service postgresql start          # bila belum menyala, mis. setelah WSL restart
sudo -u postgres psql -c "CREATE USER ujian WITH PASSWORD 'ujian' CREATEDB;"
sudo -u postgres psql -c "CREATE DATABASE ujian OWNER ujian;"
```

`CREATEDB` dibutuhkan karena `prisma migrate dev` membuat database bayangan.

### Cek kesiapan sistem

Jalankan perintah ini untuk memastikan semua yang dibutuhkan sudah terpasang dan tersambung. Bila ada yang gagal, perbaiki dulu sebelum `npm run dev`.

```bash
# 1. Alat dasar
node -v                  # v22 atau lebih baru (CI memakai v22)
npm -v                   # muncul nomor versi
git --version            # muncul nomor versi

# 2. PostgreSQL
psql --version           # muncul nomor versi (hanya bila dipasang langsung; Docker: docker ps, cari container db)
pg_isready -h localhost -p 5432   # harus "accepting connections"; bila "no response", nyalakan PostgreSQL dulu

# 3. Berkas proyek
test -f .env && echo ".env ada" || echo ".env belum ada, jalankan: cp .env.example .env"
test -d node_modules && echo "node_modules ada" || echo "node_modules belum ada, jalankan: npm install"

# 4. Prisma dan database
npx prisma -v | grep -E '^(prisma|@prisma/client) '   # kedua versi harus sama
npx prisma validate      # harus "The schemas at prisma/schema are valid"
npx prisma migrate status   # harus "Database schema is up to date!"; bila ada migrasi yang belum diterapkan, jalankan npm run db:deploy

# 5. Kode (opsional, lebih lama)
npm run typecheck        # tanpa error berarti Prisma Client sudah cocok dengan skema
npm test                 # semua test harus lolos
```

Bila `npx prisma migrate status` gagal tersambung ke database, periksa `DATABASE_URL` di `.env` (user, password, port, dan nama database harus sesuai dengan PostgreSQL lokal) dan pastikan PostgreSQL menyala. Bila `npm run typecheck` menampilkan galat tentang kolom atau properti Prisma yang tidak ada, jalankan `npm run db:generate`.

### Sebelum menjalankan web

Jalankan urutan ini setiap kali habis `git pull`, pindah branch, atau menggabungkan branch lain, sebelum `npm run dev`:

```bash
sudo service postgresql start   # hanya bila PostgreSQL dipasang langsung dan belum menyala (Docker: npm run db:up)
npm install                     # bila package.json atau package-lock.json berubah
npm run db:deploy               # terapkan migrasi baru ke database
npm run db:generate             # buat ulang Prisma Client agar mengenal kolom baru
npm run dev                     # http://localhost:3000
hostname -I                     # IP laptop untuk dibuka dari perangkat lain (lihat di bawah)
```

`npm run db:deploy` dan `npm run db:generate` wajib dijalankan berdua. `db:deploy` hanya mengubah database, sedangkan `db:generate` memperbarui kode client di `node_modules`. Keduanya tidak dijalankan otomatis oleh `npm run dev` maupun `npm install`. Bila salah satunya terlewat setelah ada migrasi baru, server dev menampilkan galat seperti `Unknown field ... for select statement` dari penjadwal, atau `Invalid time value` di halaman Pantau. Bila tidak ada migrasi baru, kedua perintah itu aman dijalankan dan tidak mengubah apa pun.

Untuk mengecek apakah pull terakhir mengubah skema database:

```bash
git diff --stat HEAD@{1} HEAD -- prisma/schema/
```

Hentikan `npm run dev` lebih dulu (Ctrl+C) sebelum menjalankan `npm run db:generate`, lalu jalankan lagi setelahnya.

**Akses dari perangkat lain di LAN.** `npm run dev` mendengarkan di `0.0.0.0:3000`, jadi HP atau laptop lain di jaringan yang sama bisa membukanya. Setiap kali selesai menjalankan `npm run dev`, cek dulu IP laptop:

```bash
hostname -I            # mis. 192.168.1.14, lalu buka http://192.168.1.14:3000 dari perangkat lain
```

IP ini diberikan router lewat DHCP, jadi bisa berubah setelah router di-restart, setelah pindah antara Wi-Fi dan Ethernet, atau setelah laptop lama mati. Jangan mengandalkan IP lama, dan kabari tim alamat terbaru sebelum uji coba bersama. Supaya IP tetap, buat DHCP reservation untuk alamat MAC laptop di pengaturan router.

`npm run dev:reset` (dan `npm run seed:dev`) menolak berjalan bila `NODE_ENV=production` atau host di `DATABASE_URL` bukan `localhost`, `127.0.0.1`, atau `db`. Argumen `--paksa` melewati penjagaan ini, jadi jangan dipakai sembarangan. Argumen `--mulai HH:MM` mengatur jadwal contoh relatif ke jam tersebut (WIB, hari ini).

Opsional: `npm run penjadwal` menjalankan penjadwal sebagai proses terpisah. Pakai bersama `PENJADWAL_TERPISAH=1` di `.env`. Tanpa itu, penjadwal berjalan di dalam aplikasi.

Akun contoh, **hanya untuk pengembangan**. Daftar lengkapnya ada di `prisma/seed.ts`.

| Peran | Halaman | ID | Password |
|---|---|---|---|
| Admin Utama | `/`, ketuk logo sekolah 5 kali | `admin.utama` | `BinaTaruna2026` |
| Admin Angkatan XI | `/`, ketuk logo sekolah 5 kali | `admin.xi` | `BinaTaruna2026` |
| Guru Biologi | `/` | `3456789012345678` | `19850412` |
| Siswa Andi Pratama (XI IPA 1) | `/` | `0081230001` | `20100315` |

Siswa dan guru login lewat form yang sama di halaman utama `/`; sistem mengenali perannya dari ID. Alamat lama `/siswa` dan `/guru` dialihkan ke sana. Admin tidak punya halaman login sendiri: form-nya muncul setelah logo sekolah di halaman utama diketuk 5 kali dalam 3 detik.

Satu browser hanya untuk satu akun, karena `/` langsung membuka halaman akun yang masih login. Untuk mencoba akun guru dan siswa bersamaan di satu laptop, pakai jendela samaran.

### Melihat daftar akun lengkap (username dan password)

Silakan merujuk ke file **`prisma/seed.ts`** untuk melihat semua akun contoh, atau ke **database PostgreSQL lokal** (tabel `Admin`, `Guru`, `Siswa`) untuk akun yang sedang berlaku, termasuk akun yang ditambahkan atau diubah lewat aplikasi.

Aturan ID dan password akun contoh:

| Peran | ID untuk login | Password awal | Letak di `prisma/seed.ts` |
|---|---|---|---|
| Admin (3 akun: `admin.utama`, `admin.x`, `admin.xi`) | `username` | `BinaTaruna2026` | konstanta `PASSWORD_ADMIN_CONTOH` dan bagian `// Admin` |
| Guru (3 akun) | `nomorInduk` (NUPTK/NRG/NPK) | tanggal lahir `YYYYMMDD` (`tglLahir`) | bagian `// Guru` |
| Siswa (40 akun, 4 kelas) | NISN, atau NIS bila NISN kosong | tanggal lahir `YYYYMMDD` (`tglLahir`) | objek `daftar` di bagian `// Siswa (fiktif)` |

Contoh: siswa `['Andi Pratama', 'L', '20100315', '0081230001']` login dengan ID `0081230001` dan password `20100315`. NIS dibuat berurutan dari `nisAwal` kelasnya (mis. siswa pertama XI IPA 1 = `2324001`).

Cara melihat akun yang ada di database, pilih salah satu:

1. **Lewat aplikasi (paling mudah).** Login sebagai Admin Utama, lalu buka menu **Data master**. Tab Siswa dan Guru menampilkan ID dan password (kolom password guru hanya tampil untuk Admin Utama). Password admin tidak ditampilkan di mana pun.

2. **Lewat Prisma Studio** (bisa di Linux, WSL, maupun Windows, tanpa `psql`):

   ```bash
   npx prisma studio      # lalu buka http://localhost:5555 dan pilih tabel Admin, Guru, atau Siswa
   ```

3. **Lewat `psql`** (data dari `DATABASE_URL` di `.env`; default user, password, dan database `ujian`):

   ```bash
   # Admin: password hanya tersimpan sebagai hash; akun contoh memakai BinaTaruna2026
   PGPASSWORD=ujian psql -h localhost -U ujian -d ujian -c 'SELECT username, nama, peran, aktif FROM "Admin" ORDER BY id;'

   # Guru: ID = nomorInduk
   PGPASSWORD=ujian psql -h localhost -U ujian -d ujian -c 'SELECT "nomorInduk", nama, "tglLahir", "passwordTeks" FROM "Guru" ORDER BY id;'

   # Siswa: ID = NISN atau NIS
   PGPASSWORD=ujian psql -h localhost -U ujian -d ujian -c 'SELECT s.nisn, s.nis, s.nama, k.nama AS kelas, s."tglLahir", s."passwordTeks" FROM "Siswa" s JOIN "Kelas" k ON k.id = s."kelasId" ORDER BY k.nama, s."noUrut";'
   ```

Catatan:

- `passwordTeks` adalah password yang sedang berlaku dalam bentuk terbaca. Kolom ini baru ada setelah migrasi `20261214120000_toleransi_sesi_password_teks` diterapkan (`npm run db:deploy`). Untuk data yang diisi sebelum migrasi itu, nilainya kosong; selama password belum di-reset, password-nya tetap tanggal lahir (`tglLahir`).
- Bila password sudah diubah lewat Reset password atau Ganti password, yang berlaku adalah `passwordTeks`, bukan tanggal lahir.
- Setelah `npm run dev:reset`, semua akun kembali seperti di `prisma/seed.ts`, dan akun yang ditambahkan lewat aplikasi ikut terhapus.
- Semua akun ini fiktif dan **hanya untuk pengembangan**. Di produksi, Admin Utama dibuat dengan `npm run setup` dan akun lain diisi lewat Data master; jangan menyalin password produksi ke dokumen.

## Produksi

Panduan pemasangan di VPS (Ubuntu 24.04, PostgreSQL 17 lokal, Caddy sebagai reverse proxy, dan dua unit systemd) ada di [docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md). Produksi tidak memakai data contoh. Admin Utama pertama dibuat dengan `npm run setup`.

## Pemeriksaan

```bash
npm run typecheck
npm test
npm run build
```

Ketiganya juga dijalankan otomatis di GitHub Actions (`.github/workflows/cek.yml`) untuk setiap push dan pull request.

## Struktur

```
prisma/schema/      skema Prisma per topik (multi-file) dan migrasi di prisma/schema/migrations/
prisma/seed.ts      data contoh untuk pengembangan
scripts/            dev:reset, setup produksi, penjadwal, dan penjagaan data pengembangan
deploy/             Caddyfile dan unit systemd untuk VPS
src/app/            halaman (Next.js App Router) dan route handler di api/
src/components/     komponen klien, termasuk layar ujian
src/lib/            aturan inti: waktu, penilaian, penutupan sesi, log, captcha, Excel
tests/              unit test aturan inti
docs/               dokumen rujukan, rencana, dan arsip
```

Penjelasan lengkap fungsi setiap folder dan file penting, beserta pemiliknya (Jo/Gusti/Raka), ada di
[PETA-PROYEK.html](PETA-PROYEK.html). Buka di browser (dari WSL: `explorer.exe PETA-PROYEK.html`). Isinya bisa diubah
lewat tombol **Mode edit** lalu **Simpan**, atau langsung di teks editor. Perbarui peta ini bila menambah folder atau file penting.

## Dokumen

- [docs/ROADMAP-VERSI-FULL.md](docs/ROADMAP-VERSI-FULL.md): fitur yang perlu ditambah, dioptimalkan, dan dikurangi untuk versi full.
- [docs/PEMBAGIAN-TUGAS.md](docs/PEMBAGIAN-TUGAS.md): pembagian tugas dan keputusan yang masih terbuka.
- [docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md): pemasangan dan pembaruan di VPS.
- [docs/arsip/demo-2026-11.md](docs/arsip/demo-2026-11.md): catatan demo 28 November 2026 (skenario, jadwal contoh, dan HTTPS lokal).

## Cakupan

Sudah ada: login siswa, guru, dan admin dengan captcha; satu sesi aktif per siswa; penyusunan soal (PG, PGK, BS, esai) dengan gambar, draf, dan final; sesi dan token; halaman ujian dengan simpan otomatis dan antrean offline; aturan waktu dan paksa kumpul; absensi; susulan; anti-kecurangan; log dan lini masa; pemantauan; koreksi dan nilai akhir; ekspor Excel; serta berita acara. Toleransi edit dan fitur ganti password diatur Admin Utama di menu Pengaturan. Toleransi kumpul dan "masuk lebih awal" (ruang tunggu: siswa memasukkan token sebelum jam mulai, lalu soal terbuka otomatis tepat jam mulai) diatur per sesi di halaman Pantau, di bawah token. Data master menampilkan username dan password siswa dan guru apa adanya (password guru hanya untuk Admin Utama); karena itu password juga disimpan sebagai teks (`passwordTeks`), jadi jaga akses ke database dan layar admin.

Fitur guru versi full: teks kaya dan rumus (KaTeX, dipasang lokal) di soal; salin paket dan impor soal dari Excel; skor sebagian untuk PG kompleks; koreksi esai per nomor soal; foto lembar hitungan siswa di halaman koreksi; kunci nilai per kelas; analisis butir soal; daftar nilai semua mapel per kelas dengan ekspor Excel (di halaman admin); dan ekspor soal ke PDF untuk dibahas bersama siswa setelah semua sesi ujian paket itu selesai.

Guru pengawas: admin menunjuk guru sebagai pengawas sesi. Pengawas memantau peserta, melihat token, mereset login siswa yang pindah perangkat, dan mengisi berita acara. Pengawas tidak punya akses ke soal.

Belum ada: kelola data master (saat ini hanya lihat), import Excel atau Dapodik, bank soal, backup otomatis, dan halaman kesehatan sistem. Rinciannya ada di `docs/ROADMAP-VERSI-FULL.md`.
