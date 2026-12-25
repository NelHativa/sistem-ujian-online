# Komentar UI

Dicatat oleh alat komentar UI (`KOMENTAR_UI=1`, hanya di mode pengembangan). Kolom Status boleh diubah langsung di file ini, mis. `Baru` menjadi `Selesai`.

| No | Halaman | Elemen | Teks | Layar | Komentar | Status |
|---|---|---|---|---|---|---|
| 1 | `/` | `div > div:nth-of-type(1) > div > div:nth-of-type(1)` | SMAS Bina Taruna | 1280 × 718 | Ini diubah menjadi Yayasan Pendidikan Bina Taruna Jaya Medan | Selesai |
| 2 | `/guru` | `section:nth-of-type(1) > div:nth-of-type(1) > div > div:nth-of-type(1)` | SMAS Bina Taruna | 1280 × 718 | Ini diubah menjadi Ujian Online Siswa untuk semua section untuk murid, guru, dan admin | Selesai |
| 3 | `/guru` | `section:nth-of-type(1) > div:nth-of-type(2) > p:nth-of-type(2)` | Dapat dikerjakan dari laptop maupun HP. Waktu mengikuti jam server, setiap aktivitas selama ujian dicatat. | 1280 × 718 | Ini dihapus saja | Selesai |
| 4 | `/guru` | `section:nth-of-type(1) > div:nth-of-type(2) > h1` | Ujian sekolah tanpa kertas, tertib waktu, dan tercatat. | 1280 × 718 | Saya ingin bagian section ini menjadi editable  oleh admin | Selesai |
| 5 | `/guru` | `section:nth-of-type(1) > div:nth-of-type(2) > p:nth-of-type(1)` | Sistem Ujian Online | 1280 × 718 | Ubah tulisan ini menjadi Selamat Datang, | Selesai |
| 6 | `/guru` | `form > div:nth-of-type(2) > p` | Gunakan salah satu nomor yang terdaftar di sekolah. Password adalah tanggal lahir (YYYYMMDD). | 1280 × 718 | Ubah menjadi "Hint password : YYYYMMDD" | Selesai |
| 7 | `/guru/beranda` | `main > div:nth-of-type(1) > div > div` | Susun paket soal, pastikan tampilannya benar, lalu finalkan. Jadwal dan token diurus admin. | 1280 × 718 | Hilangkan teks ini | Selesai |
| 8 | `/guru/beranda` | `section > div:nth-of-type(1) > p` | Paket berstatus Final dari guru lain untuk mapel yang Anda ajar. Salinannya menjadi Draf milik Anda; paket asal tidak b… | 1280 × 718 | Hilangkan teks ini | Selesai |
| 9 | `/guru/koreksi` | `main > div:nth-of-type(1) > div > div` | Pilih kelas untuk mengoreksi jawaban, mengisi Nilai Akhir, dan mengekspor rekap Excel. Koreksi dibuka setelah sesi ditu… | 1280 × 718 | Hilangkan teks | Selesai |
| 10 | `/guru/mengawas` | `main > div > div > div` | Sesi ujian yang ditugaskan admin kepada Anda. Pantau peserta, reset login siswa yang pindah perangkat, dan isi berita a… | 1280 × 718 | Hilangkan teks | Selesai |
| 11 | `/admin/beranda` | `main > div > div:nth-of-type(1) > div` | Toleransi edit 1 menit (semua sesi). Masuk lebih awal dan toleransi kumpul diatur per sesi di halaman Pantau. | 1280 × 718 | Hapus teks ini | Selesai |
| 12 | `/admin/sesi/baru` | `main > div:nth-of-type(1) > div > div` | Token 6 digit dibuat otomatis setelah sesi disimpan. | 1280 × 718 | Hilangkan teks ini | Selesai |
| 13 | `/admin/sesi/baru` | `div > div:nth-of-type(5) > p` | Pengawas dapat memantau peserta, melihat token, mereset login siswa, dan mengisi berita acara. Pengawas tidak dapat mel… | 1280 × 718 | Hilangkan teks ini | Selesai |
| 14 | `/admin/data` | `main > div:nth-of-type(1) > div > div` | Data siswa, guru, kelas, dan grup kelas. Username dan password ditampilkan apa adanya, jaga layar ini dari siswa. | 1280 × 718 | Hilangkan teks ini | Selesai |
| 15 | `/admin/leger` | `main > div:nth-of-type(1) > div:nth-of-type(1) > div` | Gabungan Nilai Akhir semua mapel dalam satu kelas. Untuk rapor, pakai mapel yang nilainya sudah dikunci guru. | 1280 × 718 | Hilangkan teks ini | Selesai |
| 16 | `/admin/leger` | `div:nth-of-type(2) > main > p:nth-of-type(2)` | TH = tidak hadir · belum = mengikuti ujian tetapi Nilai Akhir belum diisi · · = bukan peserta sesi mapel itu. Rata-rata… | 1280 × 718 | Pertahankan teks yang mengandung keterangan saja. Teks yang berisi "Perioded mengikuti tanggal...." itu dihapus saja | Selesai |
| 17 | `/siswa` | `form > div:nth-of-type(2) > p` | Belum punya NISN? Masukkan NIS. Password adalah tanggal lahir dengan format TahunBulanTanggal (YYYYMMDD). | 1280 × 718 | Ganti teks ini menjadi Hint : YYYYMMDD | Selesai |
| 18 | `/admin/pengaturan` | `div:nth-of-type(2) > header > div` | Ujian Online Siswa Panel Admin Operator Sekolah (Admin Utama) Admin Utama · semua grup Keluar | 1280 × 718 | Tambahkan corak batik yang sesuai, Isi juga untuk seluruh dasboard admin,guru,siswa | Selesai |
| 19 | `/admin/sesi/baru` | `body > div:nth-of-type(2) > main` | Buat sesi ujian Paket soal Paket masih Draf. Sesi tetap dapat dibuat, tetapi ditandai merah dan tidak dapat dimulai sam… | 1280 × 718 | Saya ingin card bagian ini mengisi tampilan yang masih kosong (memanjang kesamping) untuk seluruh card bagian yang memiliki karakteristik yang masih mempunyai tampilan kosong di sebelahnya termasuk dashboard guru, siswa, dan admin | Selesai |
| 20 | `/admin/sesi/17` | `div:nth-of-type(2) > main > div:nth-of-type(1)` | Biologi · XI IPA 1, XI IPS 2, XI IPS 1 PAS · 03:10–03:12 WIB · batas terlambat 10 menit · penyusun Rina Simanjuntak, S.… | 1280 × 718 | Manfaatkan ruang kosong untuk diisi dengan menekan kan pada visual yang modern enak dilihat. Terapkan ini juga untuk bagian guru pengawas / halaman yang memiliki kesamaan tampilan | Selesai |
| 21 | `/guru/koreksi/17?kelas=2` | `main > div:nth-of-type(1) > div:nth-of-type(1) > div` | PAS · Jumat, 18 Desember 2026 · Nilai Akhir adalah nilai resmi; Nilai Saran hanya referensi. | 1280 × 718 | Untuk teks "Nilai Akhir .... referensi" dihapus saja | Selesai |
| 22 | `/guru/koreksi/18?kelas=2` | `main > div:nth-of-type(1) > div:nth-of-type(1) > div` | PAS · Senin, 21 Desember 2026 | 1280 × 718 | saya kurang suka dengan tampilan ini, bisakah dibuat lebih modern atau lebih minimalis | Selesai |
| 23 | `/guru/koreksi/18?kelas=2` | `div > div > p` | Sejak 21 Des 2026 18:45 oleh Rina Simanjuntak, S.Pd.. Nilai tidak bisa diubah sampai kunci dibuka. | 1280 × 718 | buat lebih unik atau minimalis | Selesai |
| 24 | `/guru/koreksi/18?kelas=2` | `details > ul > li` | 21 Des 2026 18:45 · Dikunci oleh Rina Simanjuntak, S.Pd. | 1280 × 718 | buat lebih unik atau minimalis | Selesai |
| 25 | `/guru/koreksi/18?kelas=2` | `div:nth-of-type(2) > details > summary` | Riwayat kunci (1) | 1280 × 718 | Buat lebih unik atau minimalis | Selesai |
| 26 | `/guru/beranda` | `main > section > div:nth-of-type(1)` | Paket guru lain yang bisa disalin | 1280 × 718 | Buat bagian ini bisa disembunyikan | Selesai |
| 27 | `/guru/mengawas/18` | `div:nth-of-type(1) > div:nth-of-type(2) > div:nth-of-type(2)` | Waktu masuk & kumpul Masuk lebih awal: 3 menit (ruang tunggu dibuka 18:34) Toleransi kumpul: 3 menit (paksa kumpul 18:4… | 1280 × 718 | Buat informasi ini menjadi lebih unik atau minimalis dengan tidak hanya bertampilan teks saja | Selesai |
| 28 | `/guru/mengawas/18` | `div:nth-of-type(1) > div > p` | PAS · 18:37–18:39 WIB · batas terlambat 10 menit · penyusun Rina Simanjuntak, S.Pd. | 1280 × 718 | Buat tampilan informasi ini unik atau minimalis dengan tidak menampilkan teks saja | Selesai |
| 29 | `/guru/mengawas/18` | `main > section > p:nth-of-type(1)` | Tidak hadir: Siti Rahma (XI IPA 1), Bagas Saputra Nainggolan (XI IPA 1), Cindy Aurelia Tarigan (XI IPA 1), Daniel Sihom… | 1280 × 718 | buat lebih rapi teks ini | Selesai |
| 30 | `/guru/beranda` | `tbody > tr > td:nth-of-type(6)` | 08 Des 2026 20:59, 18 Des 2026 03:10, 21 Des 2026 18:37, 22 Des 2026 09:09 | 1280 × 718 | buat lebih minimalis dan unik | Selesai |
| 31 | `/guru/beranda` | `div:nth-of-type(2) > table > tbody > tr > td:nth-of-type(1) > div:nth-of-type(2)` | Biologi · Kelas XI | 1280 × 718 | hapus aja tidak perlu | Selesai |
| 32 | `/guru/beranda` | `div > div > table > tbody > tr > td:nth-of-type(1) > div:nth-of-type(2)` | Matematika · Kelas XI | 1280 × 718 | Hapus aja tidak perlu | Selesai |
| 33 | `/guru/mengawas` | `tbody > tr:nth-of-type(1) > td:nth-of-type(2)` | XI IPA 1, XI IPS 1, XI IPS 2 | 1280 × 718 | buat lebih tertata dan unik | Selesai |
| 34 | `/admin/beranda` | `section:nth-of-type(2) > div > table > tbody > tr > td:nth-of-type(4)` | XI IPA 1, XI IPS 1 | 1280 × 718 | Buat lebih tertata dan unik | Selesai |
| 35 | `/admin/beranda` | `tr > td:nth-of-type(8) > div` | 1 siswa ≥3 pelanggaran | 1280 × 718 | buat menjadi simbol saja | Selesai |
| 36 | `/admin/beranda` | `div > div > p` | Server memeriksa ulang syaratnya tepat sebelum menghapus. Data yang dihapus tidak dapat dikembalikan. | 1280 × 718 | hapus | Selesai |
| 37 | `/admin/beranda` | `li:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(2)` | Diunggah guru lebih dari 14 hari lalu dan tidak dipakai soal mana pun. | 1280 × 718 | hapus | Selesai |
| 38 | `/admin/beranda` | `li:nth-of-type(2) > div:nth-of-type(1) > div:nth-of-type(2)` | Tidak dipakai lebih dari 14 hari. | 1280 × 718 | hapus | Selesai |
| 39 | `/admin/beranda` | `li:nth-of-type(3) > div:nth-of-type(1) > div:nth-of-type(2)` | Sesi yang semua kelasnya sudah dikunci nilainya sedikitnya 14 hari (0 sesi), termasuk sisa file sesi yang sudah dihapus. | 1280 × 718 | hapus | Selesai |
| 40 | `/admin/data` | `tbody > tr:nth-of-type(1) > td:nth-of-type(7)` | 12-01-2011 | 1280 × 718 | ganti font lain yang lebih cocok | Selesai |
| 41 | `/admin/data` | `tbody > tr:nth-of-type(1) > td:nth-of-type(8)` | 0091240001 | 1280 × 718 | ganti font lain yang lebih cocok | Selesai |
| 42 | `/admin/data` | `tr:nth-of-type(1) > td:nth-of-type(11) > div > span` | Sudah ikut ujian | 1280 × 718 | hapus | Selesai |
| 43 | `/admin/data` | `main > div:nth-of-type(1) > div > div` | Data siswa, guru, kelas, dan grup kelas. Password siswa tersembunyi sampai Anda menekan Tampilkan password, dan passwor… | 1280 × 718 | hapus | Selesai |
| 44 | `/admin/beranda` | `div > div > p` | Server memeriksa ulang syaratnya tepat sebelum menghapus. Data yang dihapus tidak dapat dikembalikan. | 1280 × 718 | hapus | Selesai |
| 45 | `/admin/leger` | `div:nth-of-type(2) > main > p:nth-of-type(2)` | TH = tidak hadir · belum = mengikuti ujian tetapi Nilai Akhir belum diisi · · = bukan peserta sesi mapel itu. Rata-rata… | 1280 × 718 | buat lebih rapi | Selesai |
| 46 | `/admin/pengaturan` | `main > section > p` | Menentukan tahun ajaran dan semester di leger, rekap Excel, kartu peserta, PDF soal, dan beranda siswa. Tanggal mulai d… | 1280 × 718 | hapus | Selesai |
| 47 | `/admin/pengaturan` | `main > div:nth-of-type(2) > div:nth-of-type(1) > p` | Berlaku untuk semua sesi: setelah jam selesai, siswa masih dapat mengubah jawaban selama sekian menit. Toleransi kumpul… | 1280 × 718 | hapus | Selesai |
| 48 | `/admin/pengaturan` | `label > span > span:nth-of-type(2)` | Hukuman utama pelanggaran adalah kunci layar sementara. Bunyi sebaiknya dimatikan: mengganggu peserta lain di ruangan d… | 1280 × 718 | hapus | Selesai |
| 49 | `/admin/pengaturan` | `div:nth-of-type(2) > div:nth-of-type(2) > div > p` | Siswa yang sudah mengumpulkan dapat mengunggah foto/PDF lembar hitungan sampai batas ini. Terpisah dari toleransi edit … | 1280 × 718 | hapus | Selesai |
| 50 | `/admin/pengaturan` | `div:nth-of-type(2) > div:nth-of-type(3) > p` | Bila aktif, siswa, guru, dan admin dapat mengganti password sendiri (minimal 8 karakter), dan admin dapat mereset passw… | 1280 × 718 | hapus | Selesai |
| 51 | `/admin/pengaturan` | `main > div:nth-of-type(2) > div:nth-of-type(1)` | Toleransi edit setelah jam selesai Berlaku untuk semua sesi: setelah jam selesai, siswa masih dapat mengubah jawaban se… | 1280 × 718 | perbaiki lagi isi tata letak kartu ini | Selesai |
| 52 | `/admin/sesi/massal` | `main > div:nth-of-type(1) > div > div` | Buat banyak sesi Reguler sekaligus dalam satu tabel. Token 6 digit dibuat otomatis untuk setiap sesi. | 1280 × 718 | hapus | Selesai |
| 53 | `/admin/sesi/massal` | `div:nth-of-type(2) > div:nth-of-type(1) > span` | 1 dari maksimal 50 baris. Semua baris dibuat sekaligus; bila ada satu yang salah, tidak ada sesi yang dibuat. | 1280 × 718 | hapus | Selesai |
| 54 | `/admin/beranda` | `section:nth-of-type(2) > div > table > tbody > tr > td:nth-of-type(5) > span` | Final · siap | 1280 × 718 | ganti model nya lebih unik | Selesai |
| 55 | `/admin/beranda` | `section:nth-of-type(2) > div > table > tbody > tr > td:nth-of-type(5) > span` | Final · siap | 1280 × 718 | hilangkan kata siap | Selesai |
| 56 | `/guru/koreksi` | `tr:nth-of-type(1) > td:nth-of-type(5) > span` | 1/10 dinilai | 1280 × 718 | ganti modelnya lebih unik | Selesai |
