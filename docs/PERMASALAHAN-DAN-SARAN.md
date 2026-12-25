# Permasalahan dan saran

Saran dan masukan di luar hasil analisis kode (`List Problem 3.md`). Setiap butir diberi nomor `Saran #N`, dan nomor itu dirujuk di komentar kode. Kolom Status diperbarui oleh yang mengerjakan.

## Saran fitur tambahan (12 Des 2026)

Sumber: file `saran perbaikan.pdf` (12 Des 2026).

| No | Saran | Status |
|---|---|---|
| Saran #1 | Halaman login utama hanya berisi dua pilihan, siswa dan guru, seperti screenshot di file saran. Tidak ada tampilan login admin; admin masuk lewat cara tersembunyi yang tidak terlihat dan tidak mudah dikenali | Selesai (12 Des, `aba342a`). Halaman pilih perannya diganti Saran #13 (25 Des); login admin lewat logo tetap |
| Saran #2 | Guru bisa mengekspor soal ke PDF, dengan syarat soal sudah dikunci. Tujuannya: setelah ujian, soal dibagikan ke siswa untuk dibahas dan dipelajari | Selesai (12 Des, `aba342a`). PDF paket 2 sudah dicetak lewat Edge; rumus KaTeX dan gambar di PDF belum dicek (data lokal tidak punya paket yang bisa dicetak dan berisi keduanya) |

### Saran #1: halaman pilih peran dan login admin tersembunyi

> Sejak 25 Des 2026, halaman pilih peran dan alamat `/siswa` serta `/guru` diganti satu halaman login (Saran #13). Yang masih berlaku dari bagian ini hanya login admin lewat ketukan logo dan halaman admin yang menjawab 404.

Keputusan (12 Des 2026):
- `/` menjadi halaman pilih peran: kartu "Selamat Datang / Pilih login sebagai apa" dengan tombol **Murid** (tombol utama, di atas) dan **Guru** (bergaris, di bawah), di atas latar pola samar. Urutan mengikuti teks saran ("opsi pertama untuk login siswa"), bukan screenshot.
- Login siswa pindah ke `/siswa`, login guru tetap di `/guru`. Siswa yang masih login tetap langsung diarahkan dari `/` ke `/ujian`.
- **Login admin:** logo sekolah di halaman utama diketuk 5 kali dalam 3 detik, lalu form login admin muncul di kartu yang sama. Halaman `/admin` dihapus, dan semua halaman admin menjawab 404 bagi yang belum login (`wajibAdmin()` memanggil `notFound()`). Logout admin kembali ke `/`.
- Cara ini hanya penyamar. Keamanannya tetap dari password admin (minimal 12 karakter), captcha, dan batas percobaan login per akun dan per IP. Keterbatasannya, ketukan logo tidak bisa dilakukan lewat keyboard saja.

Kode: `src/app/page.tsx`, `src/app/siswa/page.tsx`, `src/components/PilihPeran.tsx`, `src/lib/ketukRahasia.ts` (aturan ketukan, `tests/ketukRahasia.test.ts`), `src/lib/auth.ts` (`LOGIN_PERAN`, `wajibAdmin()`), kelas `.latar-pola` di `src/app/globals.css`.

### Saran #2: ekspor soal ke PDF

Keputusan (12 Des 2026):
- **Syarat:** paket Final **dan** semua sesi ujian yang memakainya sudah ditutup (`SesiUjian.ditutupAt` terisi, minimal satu sesi). Status Final saja belum cukup, karena PDF bisa terbagi sebelum atau selama ujian. Bila admin membuat sesi susulan dengan paket itu, ekspor tertutup lagi sampai susulan selesai.
- PDF dibuat lewat halaman cetak dan dialog cetak browser ("Simpan sebagai PDF"), sama seperti berita acara, jadi rumus KaTeX, tabel, dan gambar tercetak seperti di layar tanpa pustaka baru.
- Kunci jawaban opsional (default tidak ikut). Bila disertakan, kunci PG/PGK/BS dan pedoman esai dicetak di halaman baru di akhir.
- Urutan soal dan opsi mengikuti paket asli, bukan urutan acak di layar siswa.
- Hanya guru pemilik paket. Tidak dicatat di log aktivitas, sama seperti ekspor Excel dan cetak berita acara.

Kode: `src/lib/cetakSoal.ts` (aturan, kunci, URL gambar; `tests/cetakSoal.test.ts`), `src/app/guru/(app)/paket/[id]/cetak/page.tsx`, `src/components/guru/LembarSoalCetak.tsx`, tombol Ekspor PDF di `src/components/guru/EditorPaket.tsx`.

## Permintaan tambahan guru dan siswa (22 Des 2026)

Sumber: permintaan Jo di sesi Claude 22 Des 2026. Dikerjakan lewat subagen di branch `beta.11`.

| No | Saran | Status |
|---|---|---|
| Saran #3 | Guru: sakelar "Kumpul foto lembar hitungan" per paket di editor soal, default mati, langsung menyala bila guru menandai soal hitungan | Dikerjakan (22 Des) |
| Saran #4 | Siswa: wajib menjawab semua soal sebelum bisa mengumpulkan | Dikerjakan (22 Des) |
| Saran #5 | Siswa: wajib mengunggah foto lembar hitungan sebelum kembali ke beranda, dengan peringatan "Mohon upload lembar hitungan sebelum keluar ruangan" | Dikerjakan (22 Des) |
| Saran #6 | Siswa: jumlah file foto tidak dibatasi, hanya ukurannya (maks. 10 MB) | Dikerjakan (22 Des) |
| Saran #7 | Siswa: keterangan format file diletakkan di bawah tombol ambil foto | Dikerjakan (22 Des) |
| Saran #8 | Siswa: cegah pelanggaran palsu akibat gestur geser untuk kembali di iPhone (iOS) | Dikerjakan (22 Des), belum dicek di iPhone; tenggang 2 detik khusus gestur tepi dipertahankan (lihat catatan) |

Keputusan (22 Des 2026, Jo):
- **Saran #3:** sakelar per paket (`PaketSoal.fotoHitungan`, konsep skema yang ditinjau Raka), default mati. Menyala otomatis di server saat soal ditandai hitungan (tambah, ubah, atau impor), tetapi guru tetap boleh mematikannya. Panel foto siswa hanya mengikuti sakelar ini. Paket lama yang sudah punya soal hitungan dinyalakan oleh migrasi.
- **Saran #4:** hanya di perangkat siswa; server tidak menolak kumpul. Tombol Kumpulkan terkunci selama masih ada soal yang belum dijawab. Saat waktu edit habis (fase toleransi kumpul), perangkat mengumpulkan sendiri (`OTOMATIS`, dengan jeda acak kecil) walau ada soal kosong, lalu pindah ke halaman berikutnya. Bila siswa kembali ke halaman soal di luar jam ujian (menurut jam server yang disinkronkan), perangkat langsung memindahkannya lagi. Jawaban dan kumpul ikut antrean offline yang sudah ada; foto tidak memakai antrean offline.
- **Saran #5:** tombol kembali ke beranda ditahan hanya selama jendela unggah masih terbuka, paket meminta foto, dan belum ada file. Setelah jendela tertutup siswa boleh keluar (unggahan memang ditolak server). Menutup browser tidak bisa dicegah.
- **Saran #6:** batas 10 MB per file, tanpa batas jumlah file.
- **Saran #8:** gestur kembali dicegah dengan jebakan riwayat (`pushState` + `popstate`) dan `overscroll-behavior-x: none`, dan sembunyi halaman akibat navigasi kembali tidak dihitung. Tidak ada masa tenggang berbasis waktu untuk sembunyi biasa, supaya pindah tab sungguhan tetap tertangkap.
  - Catatan pelaksanaan (22 Des): karena halaman web tidak bisa memastikan sebuah sembunyi berasal dari gestur kembali, sembunyi yang terjadi **saat jari menyentuh tepi layar (≤24 px) atau ≤1 detik setelah `popstate`** ditahan 2 detik (`TENGGANG_GESER_MS`). Kembali dalam 2 detik tidak dihitung; lebih lama dihitung pelanggaran dengan jam saat ia pergi. Sembunyi tanpa gestur tetap langsung dihitung. Celahnya: pindah aplikasi yang diawali geser tepi dan kembali < 2 detik tidak tercatat. Jo memutuskan tenggang khusus gestur ini dipertahankan (22 Des).

## Perbaikan tampilan dan login (25 Des 2026)

Sumber: file `Daftar hal yang mesti diperbaiki dan diperbaharui.pdf` dari Gusti. Belum dicek di HP sungguhan.

| No | Saran | Status |
|---|---|---|
| Saran #9 | Guru, editor paket: daftar soal dan ringkasan paket punya scroll sendiri-sendiri | Dikerjakan (25 Des) |
| Saran #10 | Admin: istilah "Leger nilai" diganti | Dikerjakan (25 Des) |
| Saran #11 | Admin: teks pilihan paket soal dipersingkat | Dikerjakan (25 Des) |
| Saran #12 | Admin: nama dan peran di kanan atas cukup "Admin Utama" | Dikerjakan (25 Des) |
| Saran #13 | Satu halaman login untuk siswa dan guru, tanpa hint dan contoh isian; admin tetap lewat logo sekolah | Dikerjakan (25 Des) |

Keputusan (25 Des 2026, Gusti):
- **Saran #9:** soal tetap ikut scroll halaman, sedangkan kartu ringkasan diam di samping dan punya scroll sendiri bila isinya melebihi layar. Hanya di layar mulai 1024 px; di HP ringkasan tetap di bawah soal.
- **Saran #10:** menjadi "Daftar nilai" di menu, judul, dan Excel (`Daftar-Nilai_PAS_XI-IPA-1_2026-2027_Ganjil.xlsx`). Alamat `/admin/leger` dan nama di kode tetap, supaya bookmark tidak rusak.
- **Saran #11:** menjadi "PAS Biologi Kelas XI - Rina Simanjuntak, S.Pd." di Buat sesi, Ubah sesi, dan Jadwal massal. Hanya paket yang judul dan gurunya sama persis yang ditambah pembeda, mis. "(Draf, 8 soal)".
- **Saran #12:** satu baris, "Admin Utama" atau "Admin Angkatan XI". Nama akun tetap tercatat di log dan Excel.
- **Saran #13:** form di `/` hanya berisi ID, password, dan captcha.
  - ID dicari di siswa (NISN atau NIS) dan guru sekaligus, lalu password yang cocok menentukan akunnya. Bila satu ID dimiliki siswa dan guru, percobaan gagal dihitung di kedua akun.
  - ID admin di form ini dijawab "ID atau password salah.", sama seperti ID yang tidak ada.
  - Alamat lama `/siswa` dan `/guru` dialihkan ke `/`.
  - Siswa atau guru yang masih login langsung masuk ke halamannya saat membuka `/`, jadi satu browser hanya untuk satu akun.

Kode: `src/components/guru/KolomRingkasan.tsx` dan `src/lib/sisaTinggi.ts` (#9), `src/lib/leger.ts` (#10), `src/lib/labelPaket.ts` (#11), `sebutanAdmin()` di `src/lib/dataMasterTampilan.ts` (#12), `src/components/HalamanLogin.tsx`, `src/app/api/auth/login/route.ts`, `HALAMAN_LOGIN` di `src/lib/auth.ts`, dan `redirects()` di `next.config.ts` (#13). Test: `tests/sisaTinggi.test.ts`, `tests/labelPaket.test.ts`, `tests/sebutanAdmin.test.ts`, `tests/halamanLogin.test.ts`, `tests/integrasi/loginBersama.test.ts`.
