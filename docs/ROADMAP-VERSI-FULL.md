# Roadmap Versi Full: Sistem Ujian Online SMAS Bina Taruna

_Disusun: 5 Desember 2026, setelah demo MVP 28 November 2026._

Dokumen ini membahas apa yang perlu **ditambah**, **dioptimalkan**, dan **dikurangi** agar demo MVP menjadi aplikasi yang dipakai sungguhan di sekolah. Isinya disusun dari pembacaan kode saat ini (`src/`, `prisma/`, `scripts/`) dan bagian "Disederhanakan atau ditunda" di `README.md`.

Kode kebutuhan PRD (AUTH-xx, SOAL-xx, dst.) dicantumkan hanya bila sudah dipakai di kode. File PRD v1.0 belum ada di `docs/`, jadi item baru di sini belum diberi kode. Beri kode setelah PRD dicocokkan.

## Asumsi

- Versi full dipakai **satu sekolah** (SMAS Bina Taruna) untuk PTS/PAS/PAT/US, dengan target sekitar **1.000 pengguna** dan beberapa ratus siswa ujian serentak (sesuai catatan "Fase Pilot" di README).
- Server tetap bisa dijalankan di jaringan lokal sekolah (ujian tanpa internet), tetapi juga siap di-deploy ke server/VPS.
- Inti aturan yang sudah ada tetap dipertahankan: waktu ditentukan server, token per sesi, satu sesi aktif untuk siswa, kunci jawaban tidak dikirim ke perangkat, log aktivitas lengkap.

Kalau asumsi ini salah (misalnya ternyata multi-sekolah atau wajib cloud), prioritas di bawah perlu disusun ulang. Lihat bagian [Keputusan yang perlu diambil](#keputusan-yang-perlu-diambil).

## Ringkasan prioritas

| Prioritas | Arti | Contoh |
|---|---|---|
| **P0** | Wajib sebelum dipakai ujian sungguhan | Kelola data master + import Excel, PostgreSQL, backup, rate limit login, cookie `secure`, hapus jalur demo dari produksi |
| **P1** | Sangat dibutuhkan pada semester pertama | Bank soal & salin paket, edit/hapus sesi, peran pengawas, rekap semua mapel, analisis butir soal, ekspor log |
| **P2** | Peningkatan setelah stabil | Import Dapodik, SSE pengganti polling, PWA, tema gelap/aksesibilitas, statistik lintas semester |

---

## 1. Fitur yang perlu ditambah

### 1.1 Data master & administrasi (P0)

Saat ini data master **hanya bisa dilihat** dan diisi lewat `prisma/seed.ts` (`src/app/admin/(app)/data/page.tsx`). Untuk produksi, admin harus bisa mengelolanya sendiri.

- **CRUD siswa, guru, kelas, grup, mapel, dan penugasan** (guru ↔ mapel ↔ kelas). Admin Grup hanya untuk siswa/kelas di grupnya, sedangkan guru, mapel, dan grup hanya oleh Admin Utama.
- **Import Excel** dengan templat unduhan, pratinjau, dan laporan baris yang gagal (NIS ganda, kelas tidak dikenal, tanggal lahir tidak valid). Ekspor data master ke Excel juga.
- **Kenaikan kelas & pergantian tahun ajaran:** pindahkan siswa X → XI → XII secara massal, luluskan/arsipkan kelas XII, lalu ganti `tahunAjaran`/`semester` di Pengaturan. Data lama tetap bisa dibuka sebagai arsip.
- **Status siswa** (aktif, pindah, keluar, lulus) sebagai pengganti hapus permanen, supaya riwayat nilai tidak hilang.
- **Kelola akun admin** (tambah/nonaktifkan Admin Grup, atur grupnya). Sekarang semua admin dibuat seed dengan satu password bersama dari `ADMIN_PASSWORD`.
- **Cetak kartu peserta** (nama, kelas, ID login, password awal) per kelas, siap print.

### 1.2 Paket & bank soal (P1)

- **Salin paket** (dari semester lalu atau dari guru lain di mapel yang sama) dan **impor soal dari Excel/Word** dengan templat. Keduanya disebut ditunda di README.
- **Bank soal per mapel** dengan tag (KD/materi, tingkat kesulitan) dan pemilihan soal dari bank ke dalam paket.
- **Pengacakan urutan soal** per siswa, bukan hanya urutan opsi. Polanya bisa memakai `acakDeterministik` yang sudah ada.
- **Editor teks kaya** untuk soal: tebal/miring, tabel, dan rumus (matematika/kimia). Pilih pustaka yang bisa dipasang lokal tanpa CDN.
- **Hapus/arsipkan paket** dan **duplikasi soal** di dalam paket.
- **Kolaborasi guru**: lebih dari satu guru bisa menyusun paket untuk mapel yang sama, dengan alur tinjau (reviewer) sebelum Final.

### 1.3 Sesi ujian (P1)

Saat ini `src/app/api/admin/sesi/route.ts` hanya punya `POST`, dan aksi di `aksi/route.ts` terbatas pada reset login, paksa kumpul, dan token.

- **Edit dan hapus sesi** sebelum dimulai (jam, kelas, paket, batas terlambat). Setelah dimulai, hanya perubahan tertentu yang diizinkan dan semuanya tercatat di log.
- **Perpanjang waktu** per sesi atau per siswa (misalnya listrik padam, siswa berkebutuhan khusus).
- **Jadwal ujian massal**: buat banyak sesi sekaligus dari satu tabel jadwal (mapel × kelas × hari × jam), dan cek bentrok jadwal kelas atau ruang.
- **Ruang & pengawas**: tetapkan ruang dan pengawas per sesi, lalu cetak **daftar hadir** dan **berita acara** (jumlah hadir, tidak hadir, kejadian khusus) yang bisa diisi pengawas.
- **Pengecualian peserta**: keluarkan atau tambahkan siswa tertentu dari sesi (misalnya siswa pindahan).

### 1.4 Peran Pengawas (P1)

Di MVP, reset login dan paksa kumpul hanya bisa dilakukan admin. Di lapangan, tugas itu dilakukan **pengawas ruang**.

- Peran baru `PENGAWAS` (atau guru yang ditugaskan sebagai pengawas) dengan akses terbatas ke sesi yang diawasinya: lihat token, pantau ruangnya, reset login siswa, isi berita acara.
- Butuh guard baru di `src/lib/auth.ts` dan pola akses seperti `aksesSesiAdmin()`.

### 1.5 Pengalaman siswa (P1–P2)

- **Riwayat ujian siswa**: daftar ujian yang sudah dikerjakan. Nilai ditampilkan hanya bila sekolah mengizinkan (opsi di Pengaturan).
- **Navigasi soal yang lebih baik di HP**: ringkasan sebelum kumpul (belum dijawab / ragu) sudah ada, tambahkan lompat ke soal ragu berikutnya.
- **Ukuran huruf & kontras** yang bisa diatur siswa (aksesibilitas).
- **Mode PWA** (P2) agar aplikasi bisa dipasang di layar utama HP dan aset statis tersimpan untuk koneksi lemah.

### 1.6 Penilaian, rekap & laporan (P1)

- **Rekap semua mapel per kelas** (leger nilai) untuk wali kelas, termasuk ekspor Excel. Ini ditunda di README.
- **Analisis butir soal**: tingkat kesukaran, daya beda, efektivitas pengecoh per opsi. Data jawaban yang dibutuhkan sudah tersimpan di `Jawaban`.
- **Statistik sesi**: rata-rata, sebaran nilai, ketuntasan terhadap KKM per mapel.
- **Koreksi esai per soal** (semua siswa untuk satu nomor), bukan hanya per siswa. Cara ini lebih cepat dan konsisten.
- **Skor parsial PGK** sebagai opsi per paket. Saat ini `cekBenar()` di `src/lib/penilaian.ts` hanya memberi skor bila semua pilihan tepat.
- **Kunci nilai / publikasi nilai**: setelah guru menyatakan selesai, nilai dikunci dan perubahan berikutnya butuh alasan.
- **Ekspor log aktivitas** per sesi/siswa ke Excel atau CSV. Ini ditunda di README.

### 1.7 Operasional & keandalan (P0)

- **Backup otomatis** database (harian + sebelum setiap hari ujian) dan file `data/uploads/`, dengan **prosedur restore** yang sudah diuji.
- **Halaman kesehatan sistem** untuk Admin Utama: status penjadwal, jumlah siswa online, ukuran DB, sisa disk, versi aplikasi.
- **Pemulihan sesi saat server mati**: setelah server menyala lagi, penjadwal langsung menyapu sesi yang terlewat. Ini sudah terjadi di `sapuSesi()`, tetapi perlu kebijakan apakah waktu siswa diperpanjang sebesar lama server mati.
- **Lupa password mandiri** tidak disarankan untuk siswa. Cukup reset oleh admin/wali kelas, yang sudah ada.

---

## 2. Yang perlu dioptimalkan

### 2.1 Basis data & skala (P0)

- **Pindah dari SQLite ke PostgreSQL.** Komentar di `prisma/schema.prisma` sudah menyiapkan ini. Dengan PostgreSQL, kolom status bisa menjadi `enum` dan kolom JSON (`Soal.gambar`, `Jawaban.isi`, `Nilai.poinEsai`, `LogAktivitas.data`) bisa menjadi `Json`. Gunakan **migrasi Prisma** (`prisma migrate`) sebagai pengganti `db push`, supaya perubahan skema di produksi tercatat dan bisa dibalik.
- **Transaksi** untuk operasi yang terdiri dari beberapa tulisan: `tutupSesi()` di `src/lib/penutupan.ts` (update peserta satu per satu, lalu menutup sesi), kumpul, dan paksa kumpul semua. Sekarang kegagalan di tengah bisa meninggalkan data setengah jadi.
- **Indeks tambahan**: `LogAktivitas(sesiId, pesertaId, id)`, `SesiLogin(akunTipe, akunId, aktif)`, `PesertaSesi(sesiId, jamKumpul)`, `SesiUjian(ditutupAt)`.
- **Batasi pertumbuhan log**: `JAWABAN_DISIMPAN` mencatat isi jawaban di setiap perubahan, termasuk teks esai sampai 10.000 karakter (`src/app/api/ujian/[sesiId]/jawaban/route.ts`). Untuk ratusan siswa, tabel log akan membengkak. Pilihan: catat esai sebagai panjang/hash saja, atau gabungkan perubahan esai per jeda waktu. Tambahkan juga kebijakan arsip log per semester.

### 2.2 Penjadwal & proses server (P0)

- `mulaiPenjadwal()` memakai `setInterval` di dalam proses Next.js dan **mengasumsikan satu proses server**. Untuk produksi:
  - jadikan penjadwal sebagai **proses worker terpisah**, atau pakai *advisory lock* PostgreSQL agar hanya satu instance yang menyapu;
  - query `sapuSesi()` sebaiknya hanya mengambil sesi yang `selesai` sudah lewat (bukan semua sesi terbuka setiap 5 detik).
- Ganti `scripts/https-server.ts` dengan **reverse proxy** (Caddy atau Nginx) yang menangani TLS, kompresi, dan header keamanan. Aplikasi cukup `next start`.

### 2.3 Performa endpoint panas (P1)

- **Simpan jawaban**: route `jawaban` menjalankan `findUnique` + `upsert` + `catatLog` per item (pola N+1) dan selalu memuat semua soal paket. Optimasi: cache daftar soal per paket di memori, gabungkan tulisan dalam satu transaksi, dan lewati log bila isi tidak berubah (sebagian sudah dilakukan).
- **Dashboard pantau**: `dataPantau()` di `src/lib/pantau.ts` memuat **seluruh jawaban** semua peserta setiap 5 detik untuk setiap admin yang membuka dashboard, plus 600 log terakhir. Optimasi: simpan `jumlahDijawab` dan `aktivitasTerakhir` langsung di `PesertaSesi` (diperbarui saat simpan), sehingga pantau cukup membaca satu tabel.
- **Polling → Server-Sent Events** (P2) untuk dashboard pantau, agar notifikasi pelanggaran ke-3 muncul seketika dan beban server turun.
- **`konteksUjian()`** dipanggil di setiap request siswa (detak tiap 10 detik, simpan, peristiwa) dan selalu membaca Pengaturan + peserta + sesi + paket. Cache `getPengaturan()` di memori dengan invalidasi saat Pengaturan diubah.
- Lakukan **uji beban** (misalnya k6) dengan skenario 500 siswa serentak: login, token, simpan jawaban tiap beberapa detik, detak, kumpul. Catat waktu respons p95 sebagai acuan.

### 2.4 Keamanan (P0)

- **Rate limit & penguncian login**: login dan token sekarang hanya dilindungi captcha (`src/app/api/auth/login/route.ts`, `token/route.ts`). Tambahkan batas percobaan per akun dan per IP, lalu kunci sementara setelah beberapa kali gagal.
- **Password awal = tanggal lahir** mudah ditebak oleh teman sekelas. Untuk produksi: wajib ganti password saat login pertama (fitur ganti password sudah ada, tinggal dijadikan wajib), atau password awal acak yang dicetak di kartu peserta. Naikkan juga aturan minimal password untuk guru dan admin.
- **Cookie** sesi belum memakai flag `secure`. Tambahkan saat berjalan di HTTPS, dan pertimbangkan `sameSite: 'strict'` untuk staf.
- **Header keamanan global** (CSP, `X-Frame-Options`, `Referrer-Policy`) lewat `next.config.ts` atau reverse proxy. Saat ini CSP hanya ada di route gambar.
- **Akses gambar soal**: `/api/gambar/[nama]` bisa dibuka tanpa login. Nama file acak, jadi risikonya rendah, tetapi sebaiknya gambar hanya disajikan ke guru pemilik paket, admin, atau siswa yang sedang mengerjakan sesi itu, supaya soal tidak bocor sebelum ujian.
- **Rahasia di `.env`**: jangan ada password admin bersama. Admin Utama pertama dibuat lewat perintah setup sekali jalan, lalu admin lain dibuat dari aplikasi.
- **Audit dependensi**: jalankan upgrade yang ditunda sebelum demo (lihat bagian "Kondisi npm" di `CONTEXT.md`), satu per satu, dengan typecheck/test/build di setiap langkah.

### 2.5 Kualitas kode & pengujian (P1)

- Test saat ini hanya 7 unit test aturan inti (`tests/aturan.test.ts`). Tambahkan:
  - **test integrasi API** untuk alur siswa (login → token → mulai → simpan → kumpul), penolakan setelah toleransi edit, dan satu sesi aktif;
  - **test otorisasi**: Admin Grup tidak bisa mengakses sesi/siswa grup lain, guru tidak bisa mengekspor kelas yang bukan ajarannya;
  - **test end-to-end** (Playwright) untuk layar ujian, termasuk antrean offline.
- **Validasi input** dengan skema (misalnya zod) di semua route handler. Sekarang validasi ditulis manual per route.
- **CI** (GitHub Actions) yang menjalankan typecheck, test, dan build di setiap PR.
- **Logging server terstruktur** (level, request id) sebagai pengganti `console.error`, agar galat saat ujian bisa dilacak.

### 2.6 Antarmuka (P1–P2)

- Data master dan tabel besar butuh **pencarian, filter, dan paginasi** (sekarang semua siswa dimuat sekaligus).
- **Responsif** untuk halaman guru/admin di tablet, karena pengawas kemungkinan memakai HP/tablet di ruang ujian.
- Pesan galat yang lebih jelas dan seragam di semua form.

---

## 3. Yang perlu dikurangi atau dihapus

| Item | Lokasi | Alasan | Tindakan |
|---|---|---|---|
| Seed data dummy & jadwal relatif | `prisma/seed.ts` (678 baris), `scripts/reset-demo.ts` | Tidak boleh berjalan di produksi, karena `demo:reset` menghapus seluruh DB | Pisahkan jadi `seed:dev` untuk pengembangan saja. Produksi memakai perintah setup (buat Admin Utama + Pengaturan awal) |
| Teks "demo" di UI | `LoginShell.tsx` ("Demo fungsional · data dummy"), `layout.tsx` (meta description), `FormPengaturan.tsx`, halaman Data master | Membingungkan pengguna sungguhan | Ganti dengan teks produksi |
| `TOLERANSI_*_MENIT` di `.env` | `.env.example`, seed | Dua sumber nilai (env dan tabel Pengaturan) membingungkan | Hapus dari env, cukup lewat menu Pengaturan |
| `ADMIN_PASSWORD` bersama | `.env.example`, seed | Satu password untuk semua admin | Ganti dengan akun admin per orang (lihat 1.1) |
| Server HTTPS buatan sendiri & mkcert | `scripts/https-server.ts`, `start:https`, folder `certs/` | Cocok untuk demo laptop, tidak untuk server | Ganti dengan reverse proxy (lihat 2.2). Untuk server di LAN sekolah, CA internal tetap bisa dipakai lewat proxy |
| `allowedDevOrigins` | `next.config.ts` | Hanya relevan untuk `next dev` di LAN | Boleh tetap, tetapi pastikan produksi tidak memakai `next dev` |
| Captcha di halaman token | `token/route.ts` | Siswa sudah melewati captcha saat login, dan token sudah dibatasi sesi login. Captcha kedua menambah gesekan saat ratusan siswa masuk bersamaan | Ganti dengan rate limit percobaan token per peserta (lihat 2.4) |
| Guru/admin: login baru menendang sesi lama | `auth/login/route.ts` | Dibuat agar presenter mudah pindah perangkat | Pertimbangkan izinkan beberapa sesi staf, atau tampilkan daftar perangkat aktif yang bisa dicabut |
| Sirine suara di HP | `src/lib/sirine.ts`, `LayarUjian.tsx` | Browser HP sering menahan suara tab di latar, dan sirine di kelas bisa mengganggu ruang lain | Jadikan opsi di Pengaturan (aktif/nonaktif). Notifikasi di dashboard pengawas tetap jalan |
| Log isi esai penuh | `jawaban/route.ts` | Memperbesar DB (lihat 2.1) | Catat ringkasan saja |
| Tipe `.svg` di route gambar | `src/app/api/gambar/[nama]/route.ts` | Unggahan hanya menerima PNG/JPG, jadi entri SVG tidak terpakai | Hapus |
| Folder `contoh-gambar/` | root repo | Aset demo segmen 2 | Pindahkan ke fixture test atau hapus |
| Bagian demo di dokumen | `README.md` (akun demo, skenario segmen), `CONTEXT.md` (checklist demo) | Sudah lewat | Pindahkan ke `docs/arsip/demo-2026-11.md`, lalu tulis ulang README untuk instalasi produksi |

---

## 4. Urutan pengerjaan yang disarankan

1. **Fondasi (P0, sebelum fitur baru)**
   PostgreSQL + migrasi, perintah setup produksi, pisahkan seed dev, hapus teks demo, rate limit login/token, cookie `secure`, header keamanan, backup otomatis, CI. Tutup dengan uji beban dasar.
2. **Administrasi mandiri (P0)**
   CRUD data master, import Excel, kelola akun admin, kartu peserta, password awal yang aman.
3. **Operasional ujian (P1)**
   Edit/hapus sesi, perpanjang waktu, jadwal massal, peran pengawas, berita acara, optimasi pantau dan simpan jawaban.
4. **Soal & nilai (P1)**
   Salin/impor paket, bank soal, acak urutan soal, rekap semua mapel, analisis butir, ekspor log, kunci nilai.
5. **Penyempurnaan (P2)**
   SSE, PWA, editor teks kaya + rumus, import Dapodik, aksesibilitas, statistik lintas semester.

Setiap tahap ditutup dengan `/cek` (typecheck, test, build) dan uji coba di satu kelas sebelum dipakai satu angkatan.

## Keputusan yang perlu diambil

- **Lokasi server**: tetap di LAN sekolah (ujian tanpa internet), di cloud/VPS, atau keduanya? Ini menentukan pilihan TLS, backup, dan apakah aturan "tanpa internet" tetap mengikat.
- **Skala**: jumlah maksimum siswa ujian serentak, dan apakah aplikasi akan dipakai sekolah lain di yayasan (multi-tenant).
- **Peran pengawas**: akun baru, atau guru yang ditugaskan per sesi?
- **Nilai untuk siswa**: apakah siswa boleh melihat nilai di aplikasi, dan kapan?
- **Skor parsial PGK**: dipakai atau tetap semua-atau-tidak-sama-sekali?
- **Integrasi**: apakah perlu sinkron dengan Dapodik, e-Rapor, atau aplikasi SIMKEU yayasan?
- **PRD v1.0**: simpan di `docs/` agar item baru di dokumen ini bisa diberi kode kebutuhan.
