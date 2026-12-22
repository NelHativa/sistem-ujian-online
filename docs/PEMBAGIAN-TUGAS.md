# Pembagian Tugas Versi Full

_Disusun: 5 Desember 2026, diperbarui 7 Desember 2026 (server memakai VPS) 8 Desember 2026 (keputusan bagian Jo), 17 Desember 2026 (keputusan bagian Raka yang diserahkan ke Jo), dan 22 Desember 2026 (status perbaikan List Problem 3). Sumber: `docs/ROADMAP-VERSI-FULL.md`, catatan tambahan pemilik proyek, dan jawaban pemilik proyek atas pertanyaan klarifikasi (bagian [Keputusan](#keputusan-pemilik-proyek))._

Pekerjaan dibagi per sudut pandang pengguna. Setiap orang memegang satu bagian.

| Orang | Bagian | Cakupan di kode |
|---|---|---|
| **Jo** | Murid | `src/app/page.tsx` (halaman pilih peran), `src/app/siswa/**` (login siswa), `src/app/ujian/**`, `src/app/api/ujian/**`, `src/components/ujian/**`, `src/lib/ujianSiswa.ts`, `src/lib/acak.ts` |
| **Gusti** | Guru (termasuk guru sebagai pengawas) | `src/app/guru/**`, `src/app/api/guru/**`, `src/app/api/unggah`, `src/app/api/gambar`, `src/app/api/rekap`, `src/components/guru/**`, `src/components/StafShell.tsx`, `src/lib/paket.ts`, `src/lib/penilaian.ts`, `src/lib/rekap.ts`, `src/lib/excel.ts` |
| **Raka** | Admin & server | `src/app/admin/**`, `src/app/api/admin/**`, `src/app/api/auth/**`, `src/lib/auth.ts`, `src/lib/penutupan.ts`, `src/lib/pantau.ts`, `src/lib/settings.ts`, `src/lib/log.ts`, `prisma/**`, `scripts/**`, `next.config.ts`, deploy, CI |

Kalau sebuah tugas menyentuh bagian orang lain, pemilik tugas tetap mengerjakannya. Pemilik bagian yang tersentuh ikut meninjau PR-nya.

---

## Jo: Murid

Fokus: semua yang dilihat dan dialami siswa, dari login sampai selesai ujian.

_Daftar tugas ini sudah dibaca dan disetujui Jo (8 Desember 2026). Keputusan tambahan tanggal itu ada di [Keputusan](#keputusan-pemilik-proyek) nomor 8._

### Fitur baru

1. **Acak urutan soal per jenis.** Soal diacak per siswa, tetapi hanya di dalam kelompok tipe yang sama: PG dengan PG, PGK dengan PGK, BS dengan BS, Esai dengan Esai. Urutan kelompok tidak berubah, dan tidak ada soal yang pindah ke kelompok lain. Ada dua sakelar per paket: **acak soal** (default **nonaktif**) dan **acak opsi jawaban** PG/PGK (default **aktif**, seperti perilaku sekarang). Urutannya harus deterministik per siswa (pakai `acakDeterministik` dengan `peserta.seed`) supaya tetap sama setelah reload. Nomor soal di layar mengikuti urutan baru, sedangkan log dan koreksi tetap memakai nomor asli. Sakelar aktif/nonaktif per paket dibuat Gusti.
2. **Unggah foto lembar hitungan.**
   - Muncul **setelah siswa selesai ujian** (kumpul manual, otomatis, atau paksa admin).
   - Jendela unggah ditutup **15 menit setelah jam selesai sesi** (diputuskan 8 Des). Lewat dari itu, unggahan ditolak server. Durasi ini setelan tersendiri, terpisah dari toleransi edit (global, default 1 menit) dan toleransi kumpul (per sesi sejak 14 Des, default 3 menit, maksimal 60). Bila toleransi kumpul sebuah sesi diatur lebih lama dari jendela unggah, siswa yang dikumpulkan di akhir toleransi tidak sempat mengunggah dan harus menghubungi pengawas di ruangan.
   - Durasinya bisa diubah: nilai default global diatur admin di Pengaturan, lalu admin dan pengawas bisa mengubahnya per sesi. Jangan ditulis langsung di kode.
   - Format **PNG, JPG, JPEG, PDF**, ditambah **HEIC** dari iPhone (8 Des, berjaga bila konversi otomatis ke JPEG gagal; di laptop staf filenya diunduh karena Chrome belum bisa menampilkannya). Periksa isi file (signature), bukan hanya ekstensinya, seperti di `src/app/api/unggah/route.ts`. Tentukan batas ukuran dan jumlah file.
   - Bisa dikerjakan dari HP (ambil foto langsung dari kamera).
   - Perlu tabel lampiran baru (konsepnya dibuat Jo, ditinjau Raka) dan tempat penyimpanan file. Untuk sekarang: folder tersendiri `data/uploads/lampiran/<sesiId>/` lewat satu modul penyimpanan, dengan folder dasar yang bisa diatur lewat `.env` (`UPLOAD_DIR`), supaya mudah diarahkan ke folder lain atau penyimpanan objek setelah VPS ada. File disajikan lewat route yang memeriksa hak akses (siswa pemilik, guru, pengawas, admin), tidak sebagai file publik. Gusti menampilkannya di halaman koreksi.
3. **Zoom dan mode gelap di layar ujian.** Di sudut atas layar ujian (kiri atau kanan), tambahkan tombol **perbesar**, **perkecil**, dan sakelar **mode gelap/terang**. Pilihan siswa tersimpan di perangkat. Watermark, lapisan peringatan, dan gambar soal harus tetap terbaca di mode gelap.
4. **Aturan pelanggaran baru.** Lihat [Aturan anti-kecurangan baru](#aturan-anti-kecurangan-baru) di bawah.

### Perbaikan

5. **Log minimal dari sisi siswa.** Catat hanya **login, mulai ujian, kumpul jawaban**, serta **pindah tab beserta jumlahnya**. Hentikan log `JAWABAN_DISIMPAN`, `JAWABAN_DITOLAK_WAKTU`, `TOKEN_BENAR/SALAH`, `KONEKSI_*`, dan `WAKE_LOCK_TIDAK_TERSEDIA`. PrintScreen dan keluar layar penuh juga **tidak dicatat** di log (8 Des); bila nanti perlu, pemilik proyek akan memintanya lagi. Ini sekaligus menyelesaikan masalah log isi esai yang membengkak. Raka menyesuaikan tampilan log dan Excel di sisi admin.
6. **Hapus captcha kedua di halaman token.** Gantinya, batasi jumlah percobaan token per peserta (misalnya kunci 5 menit setelah 5 kali salah). Karena log `TOKEN_SALAH` dihentikan (#5), hitungannya disimpan di kolom baru `PesertaSesi.percobaanToken` dan `PesertaSesi.tokenTerkunciSampai` (konsep Jo, ditinjau Raka).
7. **Sirine diganti kunci layar** (8 Des). Bunyi sirine mengganggu ruangan dan bisa dimatikan siswa lewat volume HP, jadi hukuman utamanya menjadi kunci layar (lihat [Aturan anti-kecurangan baru](#aturan-anti-kecurangan-baru)). Sakelar suara sirine tetap ada di Pengaturan (dibuat Raka, #15) dengan default **mati**, dan layar ujian membacanya.
8. **Percepat simpan jawaban.** Route `jawaban` sekarang menjalankan beberapa query per item. Gabungkan dalam satu transaksi dan cache daftar soal paket.
9. **Hapus tulisan "demo"** di halaman login siswa dan layar ujian, serta sisa konteks yang khusus demo (komentar seed, aset `contoh-gambar/`). Informasinya dipindah ke `docs/arsip/`.

### Pengujian

10. Test integrasi alur siswa (login, token, mulai, simpan, kumpul, unggah foto dalam dan di luar 15 menit, penolakan setelah toleransi edit, satu sesi aktif) dan test end-to-end layar ujian, termasuk mode offline.

### Aturan anti-kecurangan baru

| Kejadian | Sekarang | Versi full |
|---|---|---|
| Pindah tab / pindah aplikasi (`visibilitychange`, `blur`) | Pelanggaran. Ke-3 membunyikan sirine | **Tetap pelanggaran**, dihitung dan dicatat. Setiap pelanggaran **mengunci layar** (lihat di bawah) |
| PrintScreen | Pelanggaran | **Bukan pelanggaran** dan tidak dicatat. Layar tetap ditutup sesaat seperti sekarang |
| Keluar layar penuh | Pelanggaran | **Bukan pelanggaran** dan tidak dicatat. Siswa diminta masuk layar penuh lagi |

**Kunci layar** (diputuskan 8 Des, menggantikan sirine sebagai hukuman utama):
- Pelanggaran ke-1 dan ke-2: layar terkunci **1 menit**. Pelanggaran ke-3 dan seterusnya: **5 menit**. Tidak ada buka kunci manual oleh pengawas atau admin, karena di lapangan itu justru membuat kacau.
- Selama terkunci, seluruh layar ditutup lapisan merah penuh dan siswa sama sekali tidak bisa menjawab. Pengawas di ruangan langsung bisa melihatnya.
- Kunci ditegakkan di server (kolom baru `PesertaSesi.terkunciSampai`, konsep Jo, ditinjau Raka): reload, keluar-masuk halaman, atau kembali lewat tab sebelumnya tetap menampilkan layar terkunci, dan jawaban yang dikirim selama terkunci ditolak.
- Waktu ujian **tetap berjalan** selama terkunci.
- Pindah tab selama layar terkunci **tidak** dihitung sebagai pelanggaran tambahan.

Deteksi layar terbagi (split screen) **ditunda**. Lihat [Ditunda](#ditunda).

---

## Gusti: Guru

Fokus: menyusun soal, mengoreksi, mengolah nilai, dan tugas guru sebagai pengawas.

### Fitur baru

1. **Salin paket dan impor soal** dari Excel/Word dengan templat.
2. **Bank soal** per mapel dengan tag materi dan tingkat kesulitan, lalu pilih soal dari bank ke paket.
3. **Editor rumus** dan teks kaya (tebal, miring, tabel) untuk soal. Pustakanya harus bisa dipasang lokal, tanpa CDN.
4. **Pengaturan acak per paket.** Dua sakelar di editor paket: acak soal per jenis (default nonaktif) dan acak opsi jawaban (default aktif). Pengacakannya sendiri dikerjakan Jo (sudah ada: kolom `PaketSoal.acakSoal`/`acakOpsi`, dibaca `soalUntukSiswa()`), jadi tinggal sakelar dan validasi API-nya. Sebelum guru memfinalkan paket yang soalnya tidak diacak, tampilkan pengingat: "Urutan soal saat ini tidak diacak, disarankan untuk menyalakan. Mau menyalakannya sekarang?" (8 Des).
5. **Koreksi esai per nomor soal**: satu nomor untuk semua siswa sekaligus, selain koreksi per siswa yang sudah ada.
6. **Tampilkan foto/PDF lembar hitungan siswa** di halaman koreksi. Unggahannya dikerjakan Jo (sudah ada: tabel `LampiranHitungan`, file bisa dibuka guru pemilik paket lewat `GET /api/lampiran/[id]`).
7. **Skor sebagian untuk PGK** sebagai opsi per paket (`cekBenar()` di `src/lib/penilaian.ts`).
8. **Analisis butir soal**: tingkat kesukaran, daya beda, dan efektivitas pengecoh.
9. **Kunci nilai**: setelah guru menyatakan selesai, nilai dikunci, dan perubahan berikutnya butuh alasan.
10. **Rekap semua mapel per kelas** (leger nilai) untuk wali kelas, dengan ekspor Excel.
11. **Guru sebagai pengawas.** Pengawas adalah guru yang ditugaskan admin ke sesi tertentu. Di aplikasi guru, tambahkan menu "Mengawas" untuk sesi yang ditugaskan kepadanya: lihat token, pantau ruangnya, reset login siswa, dan isi **berita acara**. Tidak ada jenis akun baru. Penugasan pengawas ke sesi dibuat Raka di sisi admin. Guard API-nya mengikuti pola `aksesSesiAdmin()`.

### Perbaikan

12. **Lapisan gelap tidak menutup seluruh layar** (laporan pemilik proyek: Pratinjau tampilan siswa di editor paket, ada pita putih di kiri dan kanan).
    - Dugaan penyebab: `<main data-masuk>` di `StafShell.tsx` memakai animasi `masuk` dari `globals.css` (`animation: ... both`, dengan `transform` di keyframe). Di Chrome, elemen dengan animasi `transform` yang masih "berlaku" karena `fill-mode: both` menjadi *containing block* bagi anak yang `position: fixed`. Akibatnya `fixed inset-0` di `Pratinjau.tsx` hanya selebar `main` (`max-w-7xl`), bukan selebar layar.
    - Dampaknya kemungkinan juga mengenai lapisan lain di halaman guru dan admin: `Modal.tsx` (dipakai Ganti password) dan token besar di `Pantau.tsx`.
    - Perbaikan yang disarankan: ubah `both` menjadi `backwards` pada `[data-masuk]` (animasi tetap sama, tetapi `transform` tidak tertinggal setelah selesai), atau render lapisan lewat `createPortal` ke `document.body`. Cek ulang di layar lebar (> 1280 px) setelah diperbaiki.
13. **Gambar soal hanya bisa dibuka oleh yang berhak**: guru pemilik paket, admin, dan siswa yang sedang mengerjakan sesi itu (`/api/gambar/[nama]`). Hapus juga entri `.svg` yang tidak terpakai di route itu.
14. **Hapus tulisan "demo"** di halaman guru.

### Pengujian

15. Test hak akses guru (tidak bisa membuka paket/kelas yang bukan ajarannya, tidak bisa mengekspor kelas lain, hanya bisa mengawas sesi yang ditugaskan) dan test penilaian (PGK sebagian, kunci nilai).

---

## Raka: Admin & server

Fokus: data master, sesi ujian, pemantauan, dan semua yang berjalan di server.

### Fondasi (kerjakan pertama, karena yang lain bergantung padanya)

1. **Pindah ke PostgreSQL** dan mulai memakai migrasi Prisma (`prisma migrate`). Status menjadi `enum` dan kolom JSON menjadi `Json`. Aplikasi berjalan di **VPS** (lihat [Server: VPS](#server-vps)). PostgreSQL dipasang di VPS yang sama atau memakai Supabase; ini belum diputuskan, tetapi migrasi Prisma, `enum`/`Json`, skema banyak file (#2), dan transaksi (#3) sama di kedua pilihan dan bisa langsung dikerjakan. Uji di PostgreSQL lokal (misalnya Docker) dulu.
   - Login tetap memakai sistem sendiri (bcrypt + tabel `SesiLogin`), apa pun pilihannya, supaya aturan satu sesi aktif, captcha, dan login pakai NISN/NIS/NUPTK tidak perlu ditulis ulang.
   - Penyimpanan file unggahan (gambar soal, foto hitungan) dibuat lewat satu modul, supaya bisa memakai folder di VPS atau Supabase Storage tanpa mengubah kode Jo dan Gusti.
2. **Pisahkan definisi akun login guru dan murid ke file skema sendiri**, di database yang sama. Prisma 6 (versi yang dipakai sekarang) mendukung skema banyak file: pindahkan `prisma/schema.prisma` menjadi folder `prisma/schema/`, misalnya `akun.prisma` (Siswa, Guru, Admin, SesiLogin, Captcha), `master.prisma` (Kelas, Grup, Mapel, Penugasan), `soal.prisma`, `ujian.prisma`, `log.prisma`. Relasi antarmodel tetap jalan karena databasenya satu. Alasan tidak dipisah ke database lain ada di [Keputusan](#keputusan-pemilik-proyek) nomor 4.
3. **Penutupan sesi dibungkus transaksi** (`tutupSesi()` di `src/lib/penutupan.ts`).
4. **Penjadwal jadi proses terpisah** atau diberi penguncian (misalnya *advisory lock* PostgreSQL), supaya aman bila server lebih dari satu. Dengan satu VPS dan satu proses aplikasi, tugas ini tidak mendesak; kerjakan sebelum menambah instance kedua.
5. **Zona waktu WIB (UTC+7)** di seluruh sistem. Tampilan sudah memakai `Asia/Jakarta`. Yang perlu dipastikan: proses server dijalankan dengan `TZ=Asia/Jakarta`, input jam di form sesi dan susulan ditafsirkan sebagai WIB, kolom waktu di database memakai `timestamptz`, dan ekspor Excel menampilkan WIB.
6. **Hapus jalur demo dari produksi**: data contoh dan `demo:reset` jadi khusus pengembangan; perintah setup produksi (buat Admin Utama pertama + Pengaturan awal); hapus `ADMIN_PASSWORD` bersama dan `TOLERANSI_*` dari `.env`.
7. **Ganti server HTTPS buatan sendiri** (`scripts/https-server.ts`) dengan reverse proxy di VPS (Caddy atau Nginx) dan sertifikat Let's Encrypt untuk domain ujian. HP siswa tidak perlu dipasangi root CA, dan Wake Lock langsung jalan.
8. **CI** (GitHub Actions: typecheck, test, build) dan kerangka test integrasi yang dipakai Jo dan Gusti.

### Fitur baru

9. **Data master**: tambah/ubah siswa, guru, kelas, dan penugasan; import Excel; kenaikan kelas dan pergantian tahun ajaran; akun admin per orang; cetak kartu peserta.
10. **Atur waktu ujian secara manual**: admin bisa mengubah jam mulai dan jam selesai sesi, termasuk saat sedang berlangsung, dan memperpanjang waktu **per sesi**. Jam mulai terkunci setelah ujian dimulai; jam selesai bisa diubah sampai sesi ditutup. Setiap perubahan tercatat di log. **Tanpa perpanjangan per siswa** (diputuskan 17 Des 2026: terlambat adalah konsekuensi siswa); kolom `tambahanMenit` dibiarkan tidak dipakai.
11. **Edit dan hapus sesi**, serta **jadwal massal** (banyak sesi sekaligus dari satu tabel).
12. **Ruang dan penugasan pengawas**: admin menetapkan ruang dan guru pengawas untuk setiap sesi, lalu membaca berita acara yang diisi pengawas. Tampilan pengawas di aplikasi guru dikerjakan Gusti.
13. **Backup** database dan file unggahan setiap hari, disimpan di luar VPS, dengan prosedur pemulihan yang sudah diuji. Bila database memakai Supabase, cek juga backup bawaan paketnya. **Dikerjakan paling akhir** (diputuskan 17 Des 2026), lihat [Backup: dikerjakan paling akhir](#backup-dikerjakan-paling-akhir).
14. **Halaman kesehatan sistem**: status penjadwal, siswa online, ukuran database, penyimpanan.
15. **Pengaturan baru**: sakelar suara sirine (default mati, karena sirine diganti kunci layar), durasi jendela unggah foto hitungan (default 15 menit, bisa diubah per sesi oleh admin dan pengawas), dan sakelar lain yang dibutuhkan Jo/Gusti. `Pengaturan` berbentuk kunci-nilai, jadi setelan global tidak butuh migrasi.

### Perbaikan

16. **Keamanan login**: batas percobaan login per akun dan per IP, cookie `secure`, header keamanan, dan password awal yang tidak bisa ditebak (wajib ganti saat login pertama, atau password acak di kartu peserta).
17. **Dashboard pantau lebih ringan**: simpan jumlah soal dijawab dan aktivitas terakhir langsung di `PesertaSesi`, supaya pantau tidak memuat semua jawaban setiap 5 detik.
18. **Sesuaikan log di sisi admin** dengan log minimal dari Jo: lini masa siswa, sheet Pelanggaran di Excel, `LABEL_LOG`, dan `KODE_PELANGGARAN` (PrintScreen dan keluar layar penuh dikeluarkan dari daftar pelanggaran). Log lama di database tetap harus bisa ditampilkan, jadi label kode lama jangan dihapus. Notifikasi sirine di Pantau disesuaikan dengan kunci layar.
19. **Hapus tulisan "demo"** di halaman admin, dan pindahkan bagian demo di `README.md`/`CONTEXT.md` ke `docs/arsip/`.

### Pengujian

20. Test hak akses admin (Admin Grup tidak bisa mengakses grup lain), dan test penutupan sesi. Bila memakai Supabase: test bahwa tabel tidak bisa dibaca lewat API REST Supabase dengan kunci anon.

---

## Catatan beban kerja

Dengan pengawas pindah ke Gusti, bagian Raka masih paling berat karena semua pekerjaan server masuk ke admin. Opsi bila Raka tertinggal: **kerangka test dan CI (Raka #8) dipindah ke Jo**.

## Aturan kerja bersama

- **Urutan:** Raka menyelesaikan fondasi #1 dan #2 (PostgreSQL + skema banyak file) lebih dulu. Sambil menunggu, Jo dan Gusti mengerjakan tugas yang tidak mengubah skema: Gusti #12 (lapisan gelap), Jo #3 (zoom dan mode gelap), editor rumus, analisis butir.
- **Skema database dipegang Raka.** Siapa pun yang butuh tabel atau kolom baru (lampiran foto, bank soal, kunci nilai, pengaturan acak, penugasan pengawas) boleh membuat **konsepnya langsung** (perubahan `prisma/schema/*.prisma` beserta migrasinya) di tugasnya sendiri, lalu Raka meninjau dan menyesuaikannya lewat GitHub (diputuskan 8 Des). Catat setiap konsep di bagian Raka di `CONTEXT.md` supaya tidak ada migrasi yang bentrok.
- **Branch:** titik cabangnya branch `god-is-good` (lokal dan `origin/god-is-good`), bukan tag `v0.9.1` yang tidak pernah dibuat (8 Des). Nama branch misalnya `jo/murid-...`, `gusti/guru-...`, `raka/admin-...`. Satu PR untuk satu tugas kecil, ditinjau minimal satu orang lain.
- **Konvensi kode tetap** seperti di `CLAUDE.md`: Bahasa Indonesia, kode kebutuhan PRD di komentar, kode log baru masuk `LABEL_LOG`.
- Sebelum PR, jalankan `npm run typecheck`, `npm test`, dan `npm run build`. `npm test` ikut menjalankan test integrasi, jadi butuh PostgreSQL dengan migrasi terbaru di `DATABASE_URL`.
- **Perbaikan dari analisis kode** dicatat di `docs/List Problem 3.md` (nomor `P3-xx`, pemilik, status). Per 22 Des 2026 semua butir kode di sana sudah selesai; sisanya P3-29 (opsional), P3-49 (konsep skema, tinjauan Raka), dan P3-52 (cek di HP). Butir yang dikerjakan orang lain di file Anda tetap perlu Anda tinjau sebelum PR.

## Perubahan terhadap roadmap

Catatan dan keputusan pemilik proyek mengubah beberapa poin di `ROADMAP-VERSI-FULL.md`:

- **Server:** VPS yang diakses lewat internet, bukan server di jaringan lokal sekolah. Database PostgreSQL (di VPS yang sama atau Supabase, belum diputuskan).
- **Log:** dibuat minimal (login, mulai, kumpul, pindah tab).
- **Pelanggaran:** hanya pindah tab. PrintScreen dan keluar layar penuh bukan pelanggaran.
- **Acak soal:** hanya di dalam kelompok tipe soal yang sama.
- **Pengawas:** guru yang ditugaskan, bukan jenis akun baru.
- **Tugas baru:** atur waktu manual, unggah foto hitungan, zoom dan mode gelap di layar ujian.

## Keputusan pemilik proyek

Dijawab 5 Desember 2026.

1. **Lapisan gelap:** terjadi di Pratinjau tampilan siswa (editor paket guru), ada pita putih di kiri dan kanan yang tidak tertutup. Dipegang Gusti (#12).
2. **Foto hitungan:** dikumpulkan setelah ujian selesai, jendela unggah sekitar 15 menit, format PNG/PDF/JPG/JPEG.
3. **Pelanggaran:** PrintScreen dan keluar layar penuh tidak dihitung sebagai pelanggaran. Pindah tab tetap pelanggaran. Deteksi layar terbagi sempat diusulkan, lalu ditunda karena potensi alarm palsu masih tinggi (lihat [Ditunda](#ditunda)).
4. **Pemisahan akun:** rekomendasi **satu database, file skema terpisah.** Alasannya:
   - Siswa dan guru berelasi langsung dengan peserta sesi, jawaban, paket soal, dan penugasan. Database terpisah memutus *foreign key* itu, sehingga integritas data (misalnya siswa yang dihapus padahal masih punya nilai) harus dijaga manual di kode.
   - Query yang menggabungkan akun dan data ujian (pantau, rekap, Excel) tidak bisa lagi memakai satu query.
   - Satu database berarti satu backup dan satu tempat mengatur akses, baik di Supabase maupun di PostgreSQL di VPS.
   - Kebutuhan "mudah dimodifikasi" sudah terpenuhi dengan file `prisma/schema/akun.prisma` tersendiri. Bila nanti perlu pemisahan lebih tegas di dalam database, model akun bisa dipindah ke schema PostgreSQL `akun` di database yang sama.
5. **Zoom:** tombol perbesar/perkecil di sudut atas layar ujian, ditambah sakelar mode gelap/terang. Dipegang Jo (#3).
6. **Pengawas:** guru yang ditugaskan. Dipegang Gusti (#11), dengan penugasan dari admin oleh Raka (#12).
7. **Server (7 Desember 2026):** tim sepakat memakai **VPS** yang diakses lewat internet, bukan jaringan lokal sekolah. Rinciannya di [Server: VPS](#server-vps).
8. **Bagian Jo (8 Desember 2026):**
   - Jo sudah membaca dan menyetujui daftar tugasnya.
   - Sirine diganti kunci layar: 1 menit untuk pelanggaran ke-1 dan ke-2, 5 menit untuk ke-3 dan seterusnya, tanpa buka kunci manual, waktu ujian tetap berjalan, dan pindah tab selama terkunci tidak dihitung. Sakelar suara sirine tetap ada dengan default mati.
   - PrintScreen dan keluar layar penuh tidak dicatat di log.
   - Jendela foto hitungan ditutup 15 menit setelah jam selesai sesi, terpisah dari toleransi edit dan kumpul. Default global di Pengaturan, bisa diubah per sesi oleh admin dan pengawas. Siswa yang terlambat menghubungi pengawas.
   - File unggahan disimpan di folder tersendiri lewat satu modul dengan folder dasar dari `.env`, sampai VPS tersedia.
   - Acak soal default nonaktif, acak opsi default aktif, dengan pengingat ke guru sebelum finalisasi.
   - Konsep skema boleh dibuat langsung oleh pemilik tugas, lalu ditinjau Raka. Titik cabang: `god-is-good`.

## Server: VPS

Diputuskan 7 Desember 2026: aplikasi berjalan di **VPS** dan diakses siswa, guru, dan admin lewat internet. Opsi server di jaringan lokal sekolah (LAN) tidak dipakai.

**Yang menjadi lebih mudah**
- **HTTPS:** domain ujian (misalnya `ujian.<domain-sekolah>`) dengan sertifikat Let's Encrypt otomatis lewat reverse proxy. HP siswa tidak perlu dipasangi root CA, dan Wake Lock langsung jalan (Raka #7).
- **Akses dari mana saja:** guru bisa menyusun soal dan mengoreksi dari rumah.
- **Penjadwal:** satu VPS berarti satu proses aplikasi, jadi asumsi "satu proses server" tetap terpenuhi (Raka #4 tidak mendesak).
- **Penyimpanan file:** folder di VPS sudah cukup, lewat modul penyimpanan di Raka #1.

**Yang menjadi tanggung jawab tim**
1. **Internet sekolah.** Semua siswa yang ujian serentak butuh koneksi stabil. Ukur kecepatan internet sekolah di jam ujian, dan siapkan rencana bila internet putus: antrean offline di HP menahan jawaban untuk gangguan singkat, sedangkan untuk putus lama admin memperpanjang waktu (Raka #10) atau menjadwalkan susulan.
2. **Ukuran VPS dan uji beban.** Simulasikan jumlah maksimum siswa ujian serentak sebelum dipakai, lalu tentukan CPU/RAM. Pilih lokasi server terdekat (Jakarta atau Singapura).
3. **Keamanan server.** Firewall hanya membuka port 80/443 (dan SSH), login SSH memakai kunci, pembaruan sistem rutin, dan port PostgreSQL tidak dibuka ke internet. Keamanan login aplikasi (Raka #16) menjadi lebih penting karena aplikasi terbuka ke publik.
4. **Backup ke luar VPS** (Raka #13). Backup yang hanya ada di VPS yang sama ikut hilang bila VPS bermasalah.
5. **Aturan "tanpa CDN" di `CLAUDE.md`** tidak lagi wajib secara teknis, tetapi tetap disarankan: aset yang dipasang lokal (font, editor rumus Gusti #3) membuat halaman ujian tidak bergantung pada layanan pihak ketiga.

**Bila database memakai Supabase** (bukan PostgreSQL di VPS), hal yang wajib dikerjakan Raka:
- Pakai URL **pooler** (Supavisor) untuk aplikasi dan URL **langsung** (`directUrl`) untuk migrasi. Pilih region Singapura.
- Semua tabel di schema `public` otomatis terbuka lewat API REST Supabase. Aplikasi ini mengakses database lewat Prisma di server, jadi **aktifkan RLS tanpa policy** (atau cabut akses `anon`/`authenticated`) di semua tabel. Kalau tidak, data siswa dan kunci jawaban bisa dibaca dari luar.
- File unggahan boleh tetap di folder VPS, atau di **Supabase Storage** dengan bucket privat.

**Rekomendasi:** PostgreSQL di VPS yang sama. Lebih sederhana, satu tempat backup, dan tidak perlu mengurus RLS Supabase.

## Backup: dikerjakan paling akhir

Diputuskan 17 Desember 2026: tugas Raka #13 dikerjakan setelah semua tugas admin lain selesai, karena tujuan penyimpanannya belum ditentukan. Backup tetap **wajib selesai sebelum sistem dipakai ujian sungguhan**, dan sebelum purge tahun ajaran pertama dijalankan, karena purge tidak bisa dibatalkan.

**Yang harus diputuskan dulu**
1. Tujuan di luar VPS: Google Drive sekolah, penyimpanan objek (S3/R2/B2), atau server lain. Siapa pemilik akunnya?
2. Lama simpan. Usulan: 14 salinan harian dan 6 salinan bulanan.
3. Enkripsi. Isi backup memuat data pribadi dan password siswa yang terbaca (`passwordTeks`), jadi file backup sebaiknya dienkripsi sebelum keluar dari VPS.
4. Siapa yang menerima pemberitahuan bila backup gagal.

**Yang harus dikerjakan**
1. Skrip backup: `pg_dump -Fc` untuk database, ditambah folder `UPLOAD_DIR` (gambar soal dan `lampiran/`). Keduanya diambil berdekatan supaya isi database dan file cocok.
2. Pengiriman ke luar VPS, misalnya dengan `rclone`, lalu penghapusan salinan lama.
3. Jadwal lewat systemd timer di `deploy/systemd/`: setiap malam, ditambah sekali sebelum hari ujian.
4. Skrip dan langkah pemulihan di `docs/DEPLOY-VPS.md`, **diuji** dengan memulihkan ke database kosong dan membuka aplikasinya.
5. Catat waktu backup terakhir di tabel `StatusLayanan` dengan nama `backup`, lalu ganti baris "Backup: belum diatur" di halaman kesehatan sistem (#14).

Sampai itu siap, pakai langkah backup manual di `docs/DEPLOY-VPS.md`.

## Ditunda

- **Deteksi layar terbagi (split screen).** Ditunda 5 Desember 2026 karena potensi alarm palsu masih tinggi. Usulan awalnya: catat ukuran jendela sebelum ujian, beri peringatan dan paksa layar penuh bila ukuran atau rasio berubah drastis, maksimal 2 peringatan, terpisah dari hitungan pindah tab. Hal yang perlu dipecahkan sebelum dibahas lagi:
  - keyboard HP yang muncul saat mengetik esai mengecilkan tinggi jendela;
  - memutar HP (potret ↔ lanskap) mengubah rasio;
  - iPhone (Safari) tidak mendukung layar penuh untuk halaman biasa;
  - browser tidak mengizinkan layar penuh tanpa sentuhan siswa;
  - apa yang terjadi setelah peringatan ke-2.

## Pertanyaan tersisa

1. **Database di VPS atau Supabase?** Lihat [Server: VPS](#server-vps). Perlu juga ditentukan penyedia VPS, domain, dan siapa yang mengelola server.
2. **[TERJAWAB 8 Des]** Jendela 15 menit foto hitungan dihitung sejak siswa menekan Kumpulkan, atau sejak jam selesai sesi? Jawaban: **ditutup 15 menit setelah jam selesai sesi**, terpisah dari toleransi edit dan kumpul. Siswa yang selesai terlambat menghubungi pengawas. Rinciannya di Jo #2.
3. **Pemilik modul bersama baru (22 Des 2026).** `src/lib/galatApi.ts`, `src/lib/idParam.ts`, `src/lib/satuanWaktu.ts`, `src/lib/gayaExcel.ts`, dan `src/components/kirimData.ts` dipakai ketiga bagian, tetapi belum tercantum di tabel kepemilikan di atas maupun di `CLAUDE.md`. Usulan: dipegang Raka (bagian server) dan setiap perubahannya ditinjau ketiganya. Perlu keputusan tim.
