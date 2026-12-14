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
| Guru Biologi | `/guru` | `3456789012345678` | `19850412` |
| Siswa Andi Pratama (XI IPA 1) | `/siswa` | `0081230001` | `20100315` |

Halaman utama `/` hanya berisi pilihan Murid dan Guru. Admin tidak punya halaman login sendiri: form-nya muncul setelah logo sekolah di halaman utama diketuk 5 kali dalam 3 detik.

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

Fitur guru versi full: teks kaya dan rumus (KaTeX, dipasang lokal) di soal; salin paket dan impor soal dari Excel; skor sebagian untuk PG kompleks; koreksi esai per nomor soal; foto lembar hitungan siswa di halaman koreksi; kunci nilai per kelas; analisis butir soal; leger nilai per kelas dengan ekspor Excel (di halaman admin); dan ekspor soal ke PDF untuk dibahas bersama siswa setelah semua sesi ujian paket itu selesai.

Guru pengawas: admin menunjuk guru sebagai pengawas sesi. Pengawas memantau peserta, melihat token, mereset login siswa yang pindah perangkat, dan mengisi berita acara. Pengawas tidak punya akses ke soal.

Belum ada: kelola data master (saat ini hanya lihat), import Excel atau Dapodik, bank soal, backup otomatis, dan halaman kesehatan sistem. Rinciannya ada di `docs/ROADMAP-VERSI-FULL.md`.
