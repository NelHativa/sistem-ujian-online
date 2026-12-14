# List Problem 3

Hasil analisis kode lokal pada 10 Des 2026, di branch `like-a-dragon` commit `5f756c2` (sama dengan `main`). Analisis ini hanya mencatat masalah dan belum memperbaiki apa pun.

Yang dibaca utuh: semua file di `src/lib`, semua route di `src/app/api`, dan skema `prisma/schema/`. Komponen dan halaman hanya dibaca sebagian, lewat `grep` dan potongan file. Yang belum dibaca mendalam: `teksKaya.ts`, `imporSoal.ts`, `imporDataMaster.ts`, `dataMaster.ts`, `analisisButir.ts`, serta sebagian besar `LayarUjian.tsx`, `Pantau.tsx`, `AlurUjian.tsx`, dan `UnggahHitungan.tsx`.

Pemilik mengikuti tabel kepemilikan kode di `CLAUDE.md`. Nomor `P3-xx` dipakai sebagai rujukan di PR atau commit. Kolom Status diisi oleh orang yang mengerjakan.

## Prioritas tinggi (berdampak ke data atau hak akses)

| No | Masalah | Lokasi | Pemilik | Status |
|---|---|---|---|---|
| P3-01 | **Sesi Reguler ikut memasukkan siswa yang tidak aktif.** Siswa dipilih tanpa filter `status: 'AKTIF'`. Siswa yang pindah, keluar, atau lulus jadi peserta, lalu ditandai Tidak hadir oleh penjadwal, sehingga rekap dan berita acara salah hitung. Halaman kartu peserta (`admin/(app)/data/kartu/page.tsx:22`) sudah memfilter, tetapi pembuatan sesi belum. | `src/app/api/admin/sesi/route.ts:57` | Raka | Belum |
| P3-02 | **Pengecekan susulan (SUS-03) tidak dibatasi periode.** Siswa ditolak bila pernah mengumpulkan ujian dengan mapel dan jenis yang sama di sesi mana pun, termasuk tahun lalu atau tingkat lain. Contoh: siswa yang pernah ikut PTS Matematika kelas X akan ditolak dari susulan PTS Matematika kelas XI. Sebaiknya dibatasi ke sesi induk itu, atau ke periode dan tingkat yang sama. | `src/app/api/admin/sesi/route.ts:35-42` | Raka | Belum |
| P3-03 | **Wajib ganti password (Raka #16) belum ditegakkan di 5 route:** `guru/nilai/[pesertaId]/esai/[soalId]`, `guru/nilai/kunci`, `guru/paket/[id]/salin`, `guru/templat-soal`, dan `admin/leger`. `CONTEXT.md` baru mencatat route guru, padahal `admin/leger` juga terlewat. | route yang disebut | Gusti, Raka | Sebagian: 4 route guru selesai lewat `aksesGuru()` (P3-17, Gusti, branch `gusti/guru-akses-guru`); `admin/leger` belum (Raka) |
| P3-04 | **Ada dua sumber periode yang berbeda.** Excel rekap mengambil tahun ajaran dan semester dari Pengaturan, padahal keduanya tidak punya isian di UI (`FormPengaturan.tsx`), jadi selamanya "2026/2027 Ganjil". Leger menghitung periode dari tanggal sesi. Data yang sama bisa tercetak dengan periode berbeda. | `src/lib/excel.ts:20,25`, `src/lib/aturanNilai.ts:9` | Gusti, Raka | Belum |
| P3-05 | **Rekap, leger, koreksi, dan hak guru pengampu bergantung pada `Siswa.kelasId` saat ini.** Kelas siswa pada saat ujian tidak disimpan di `PesertaSesi`. Begitu fitur kenaikan kelas dibuat, nilai lama hilang dari rekap kelas lama dan guru lama kehilangan akses. Perlu diputuskan sebelum fitur itu dikerjakan. | `src/lib/rekap.ts:18-21` dan semua pengecekan penugasan | Raka (skema), Gusti | Belum |
| P3-06 | **Galat bisa membuat tombol macet.** Sekitar 10 route memanggil `req.json()` tanpa `try` atau `.catch`, misalnya `guru/paket` POST, `guru/nilai/[pesertaId]`, `admin/sesi/[id]/aksi`, dan `admin/pengaturan`. Body rusak atau galat Prisma menghasilkan 500 berupa HTML, bukan `{ pesan }`. Klien seperti `FormSusulan.tsx:24-31` dan `BuatPaket.tsx:16-22` memanggil `r.json()` tanpa penanganan galat dan tidak menangkap galat jaringan, sehingga tombol bisa tertahan di status "memproses". | route dan komponen yang disebut | Semua | Belum |

## A. Kurang lengkap

| No | Masalah | Lokasi | Pemilik | Status |
|---|---|---|---|---|
| P3-07 | **Kolom skema yang belum dipakai di mana pun:** `PesertaSesi.tambahanMenit`, `jumlahDijawab`, `aktivitasKode`, `aktivitasWaktu`, dan `SesiUjian.ruang`. Tidak ada penandanya, jadi pembaca bisa mengira fitur perpanjangan waktu (#10), Pantau ringan (#17), atau ruang (#12) sudah ada. | `prisma/schema/ujian.prisma` | Raka | Belum |
| P3-08 | **Tidak ada pembersihan data:** gambar yang diunggah tetapi tidak jadi disimpan ke soal, baris `SesiLogin` nonaktif, `PercobaanLogin` (hanya dihapus untuk kunci yang login lagi), dan `LogAktivitas`. Penjadwal adalah tempat yang wajar untuk ini. | `src/app/api/unggah/route.ts`, `src/app/api/auth/login/route.ts:75` | Raka | Belum |
| P3-09 | **Route belum bisa dites.** Belum ada `vitest.config`, jadi alias `@/` tidak dikenali. Ke-17 file test hanya menguji fungsi murni. Inilah satu-satunya penghalang test hak akses (Gusti #15, Raka #20) dan test integrasi (Jo #10). | root repo | Raka (CI), Jo | Selesai (Jo, branch `beta.6`): `vitest.config.ts` + contoh `tests/ruteTanpaLogin.test.ts`; test hak akses dan integrasi belum |
| P3-10 | **Jam kumpul di respons bisa salah.** Bila penjadwal atau admin sudah mengumpulkan lebih dulu, respons tetap mengirim `jamKumpul` = sekarang, bukan jam yang tersimpan. | `src/app/api/ujian/[sesiId]/kumpul/route.ts:28` | Jo | Selesai (Jo, branch `beta.6`) |
| P3-11 | **`SIRINE_DIBUNYIKAN` masih dicatat**, padahal log minimal (Jo #5) hanya login, mulai, kumpul, dan pindah tab. | `src/app/api/ujian/[sesiId]/peristiwa/route.ts:94-96` | Jo | Selesai (Jo, branch `beta.6`) |
| P3-12 | **Susulan mengabaikan Pengaturan.** Form susulan mengirim `batasTerlambat: 10` langsung, jadi `Pengaturan.batasTerlambatDefault` hanya berlaku untuk sesi Reguler. | `src/components/admin/FormSusulan.tsx:27` | Raka | Belum |
| P3-13 | **Komentar di skema sudah usang.** Tulisan "Konsep Jo 8 Des 2026, menunggu tinjauan Raka" masih ada, padahal Raka sudah menerima konsep itu pada 9 Des. | `prisma/schema/soal.prisma`, `ujian.prisma` | Raka | Belum |
| P3-14 | **Captcha bisa dipakai dua kali.** `periksaCaptcha()` membaca dulu, baru menghapus, sehingga dua request bersamaan dengan captcha yang sama bisa sama-sama lolos. Sebaiknya hapus dulu dan pakai hasil hapusnya. | `src/lib/captcha.ts:18-20` | Raka | Belum |
| P3-15 | **Id di URL tidak divalidasi.** `Number(params.id)` yang hasilnya NaN diteruskan ke Prisma dan menjadi 500, bukan 400 atau 404. | hampir semua route dengan parameter | Semua | Sebagian: route siswa dan lampiran selesai (Jo, `src/lib/idParam.ts`); route guru/admin belum |

## B. Kode yang tidak saling tersambung

| No | Masalah | Lokasi | Pemilik | Status |
|---|---|---|---|---|
| P3-16 | **Folder unggahan disentuh dari banyak tempat.** `penyimpanan.ts` mengaku "satu-satunya modul yang menyentuh folder unggahan", tetapi gambar soal ditulis dan dibaca langsung lewat `fs`. `unggahan.ts` hanya alias `FOLDER_UNGGAHAN = FOLDER_DASAR`. Bila nanti pindah ke object storage, ada 4 tempat yang harus diubah. | `src/lib/penyimpanan.ts:6`, `src/app/api/unggah/route.ts:24-27`, `src/app/api/gambar/[nama]/route.ts:16`, `src/lib/paket.ts:26` | Jo, Gusti | Belum |
| P3-17 | **Ada tiga pola otorisasi guru:** `aksesPaket()`; pengecekan manual `guruLogin()` + `penugasan.some(...)` di 6 route; dan `aksesSesiPengawas()`. Tidak ada `aksesGuru()` yang setara dengan `aksesAdmin()`, dan karena itulah P3-03 terjadi. | `src/lib/guruApi.ts`, route di `src/app/api/guru/` | Gusti | Selesai (Gusti, branch `gusti/guru-akses-guru`): `aksesGuru()` dipakai semua route `api/guru/**`, `aksesPaket()`, dan `aksesSesiPengawas()`; dijaga `tests/penjagaGuru.test.ts` |
| P3-18 | **Penanganan `fetch` di klien tidak seragam.** `kirimData()` hanya dipakai di admin/data, sedangkan sekitar 25 pemanggil `fetch` lain menulis ulang polanya dengan variasi masing-masing, termasuk `alert()` di `TombolResetPassword.tsx`. | `src/components/admin/data/kirimData.ts` dan komponen lain | Semua | Belum |
| P3-19 | **Letak kelas galat menyesatkan.** `GalatApi` didefinisikan di `guruApi.ts`, padahal dipakai juga di admin, pengawas, dan `validasiSesi.ts`. | `src/lib/guruApi.ts:6` | Gusti, Raka | Belum |
| P3-20 | **Route server mengimpor tipe dari folder komponen.** | `src/app/api/ujian/[sesiId]/jawaban/route.ts:3` (impor dari `@/components/ujian/tipe`) | Jo | Selesai (Jo, branch `beta.6`) |
| P3-21 | **Ambang pelanggaran berat tersebar.** Konstantanya `AMBANG_PELANGGARAN_BERAT = 3` di `kunciLayar.ts`, tetapi sekitar 15 tempat menulis `>= 3` langsung (Pantau, LogTimeline, `excel.ts` ×3, `pantau.ts`, FormKoreksi, halaman koreksi, beranda admin), dan `beritaAcara.ts:20` punya konstanta sendiri (`AMBANG_PELANGGAR`). Bila aturannya diubah, kunci layar ikut berubah tetapi tampilannya tidak. | lihat keterangan | Semua | Belum |
| P3-22 | **Default Pengaturan ada di 3 tempat dengan nilai berbeda:** `settings.ts:18` (`gantiPasswordAktif` false), `setup-produksi.ts:21` (true, tanpa `suaraSirine` dan `durasiUnggahFotoMenit`), dan `seed.ts:137` (`'0'`). | `src/lib/settings.ts`, `scripts/setup-produksi.ts`, `prisma/seed.ts` | Raka | Belum |
| P3-23 | **Format Excel tidak seragam.** Excel rekap menulis kode jenis ujian mentah (`US`), sedangkan leger dan berita acara memakai `LABEL_JENIS_UJIAN` ("Ujian Sekolah"). Unduhan rekap dan leger memakai `filename="..."` tanpa encoding, sementara lampiran memakai `filename*=UTF-8''...`. | `src/lib/excel.ts`, `src/app/api/rekap/route.ts:27`, `src/app/api/admin/leger/route.ts:22` | Gusti, Raka | Belum |

## C. Nama berbeda, prosesnya sama

| No | Sama persis atau hampir sama | Lokasi | Status |
|---|---|---|---|
| P3-24 | `sudahDijawab` ↔ `terjawab` | `src/lib/penilaian.ts:18`, `src/components/ujian/tipe.ts:17` | Belum |
| P3-25 | `tokenTerkunci` ↔ `sedangTerkunci` | `src/lib/batasToken.ts:18`, `src/lib/kunciLayar.ts:35` | Belum |
| P3-26 | `GalatApi`/`jawabGalatApi` ↔ `GalatUjian`/`jawabGalat` (bedanya hanya `kode`) | `src/lib/guruApi.ts`, `src/lib/ujianSiswa.ts` | Belum |
| P3-27 | `formatSisa` ↔ `durasi` (format MM:SS) | `src/lib/jamServer.ts:19`, `src/lib/format.ts:77` | Belum |
| P3-28 | `pesanTokenTerkunci` ↔ `menitTunggu` (pembulatan sisa waktu) | `src/lib/batasToken.ts:23`, `src/lib/batasLogin.ts:57` | Belum |
| P3-29 | Format jam WIB ditulis ulang, padahal ada `jam()` di `format.ts` | `AlurUjian.tsx:33`, `Pantau.tsx:61`, `FormSusulan.tsx:14`, `Watermark.tsx:12` | Belum |
| P3-30 | Label tipe soal lokal yang menduplikasi `LABEL_TIPE_SOAL` (teksnya pun berbeda, "PG kompleks") | `EditorPaket.tsx:17`, `FormKoreksi.tsx:54` | Selesai (Gusti, branch `gusti/guru-kerapian`): kedua komponen memakai `LABEL_TIPE_SOAL` |
| P3-31 | Dua kamus label untuk kode log yang sama, sehingga kode baru harus ditambah di dua tempat (`CLAUDE.md` hanya menyebut `LABEL_LOG`) | `LABEL_SINGKAT` di `src/lib/labelAktivitas.ts`, `LABEL_LOG` di `src/lib/log.ts` | Belum |
| P3-32 | Jendela bentrok token ±60 menit ditulis dua kali | `src/lib/token.ts:8-9` dan `:27-28` | Belum |
| P3-33 | Warna `NAVY`, gaya kepala tabel Excel, dan nama sekolah hardcode di `wb.creator` (padahal ada `Pengaturan.namaSekolah`) | `src/lib/excel.ts`, `src/lib/leger.ts`, `src/lib/excelImpor.ts` | Belum |
| P3-34 | Validasi nama file gambar: `namaAman()` ↔ regex di `normalSoal()` | `src/lib/unggahan.ts:9`, `src/lib/guruApi.ts:52` | Selesai (Gusti, branch `gusti/guru-kerapian`): `normalSoal()` memakai `namaAman(g) === g`, dijaga `tests/normalSoal.test.ts` |
| P3-35 | Signature PNG/JPEG ditulis dua kali | `src/lib/unggahFoto.ts:34`, `src/app/api/unggah/route.ts:21` | Belum |
| P3-36 | Aksi `RESET_LOGIN` dan `ATUR_DURASI_UNGGAH` disalin utuh. Log admin memakai `admin.username`, tempat lain `admin.nama`. | `src/app/api/admin/sesi/[id]/aksi/route.ts`, `src/app/api/guru/mengawas/[sesiId]/aksi/route.ts` | Belum |
| P3-37 | Pengecekan guru pengampu (`penugasan.some(t => t.kelasId === ... && t.mapelId === ...)`) ditulis ulang di 10 tempat (5 route dan 5 halaman), ditambah `aksesGambar.ts` | `grep -rn "penugasan.some(" src` | Selesai (Gusti, branch `gusti/guru-akses-guru`): `mengampuKelas()` dan `mengajarMapel()` di `src/lib/aturanPenugasan.ts` menggantikan 12 tempat. `api/lampiran/[id]` (Jo) dan `aksesGambar.ts` (query DB) tidak diubah |
| P3-38 | `sesi.sesiIndukId ?? sesi.id` ditulis ulang, padahal ada `idInduk()` | `src/lib/rekap.ts:11` | Selesai (Gusti, branch `gusti/guru-rekap-ringan`) |
| P3-39 | Konversi WIB manual (`SELISIH_WIB_MS`, `7 * 3600_000`), padahal `format.ts` memakai `Intl` | `src/lib/validasiSesi.ts:5`, `src/lib/aturanNilai.ts:10` | Belum |
| P3-40 | Konstanta milidetik per menit dengan banyak nama: `MENIT`, `MENIT_MS`, `MS_PER_MENIT`, dan literal `60_000` | lebih dari 15 tempat | Belum |
| P3-41 | Nama menyesatkan: `parseIsi()` sekarang hanya `isi ?? null`, sisa dari masa SQLite | `src/lib/penilaian.ts:14` | Belum |
| P3-42 | `wajibSiswa/wajibGuru/wajibAdmin()` menulis path login langsung (`'/'`, `'/guru'`, `'/admin'`), padahal ada `LOGIN_PERAN` | `src/lib/auth.ts:108-127` | Belum |

## D. Tidak efisien

| No | Masalah | Lokasi | Pemilik | Status |
|---|---|---|---|---|
| P3-43 | **`getPengaturan()` membaca seluruh tabel Pengaturan di setiap request siswa dan Pantau.** Dengan 300 siswa yang mengirim detak tiap 10 detik, ada sekitar 30 request per detik, masing-masing 4–5 query (sesi login, siswa + kelas, peserta + sesi + paket + mapel, pengaturan, update). Cache Pengaturan di memori selama 10–30 detik memangkas satu query per request. | `src/lib/settings.ts:30`, `src/lib/ujianSiswa.ts:37` | Raka, Jo | Belum |
| P3-44 | **Pantau berat** (tiap 5 detik per orang yang membuka). Isi jawaban semua peserta dimuat hanya untuk menghitung jumlah terjawab, ada 4 query berurutan yang sebenarnya bisa paralel, ditambah hitung soal hitungan dan `getPengaturan()`. Polling tetap jalan saat tab tidak dilihat. Kolom ringkasan untuk #17 sudah ada di skema tetapi belum dipakai (P3-07). | `src/lib/pantau.ts:10-67`, `src/components/admin/Pantau.tsx:137` | Raka | Belum |
| P3-45 | **Langkah KONFIRMASI memuat semua soal dan opsi** hanya untuk menghitung jumlahnya dan `adaHitungan`. | `src/app/api/ujian/[sesiId]/route.ts:37-39` | Jo | Selesai (Jo, branch `beta.6`) |
| P3-46 | **Route token membaca ulang token dari DB**, padahal `konteksUjian()` baru memuatnya di request yang sama. | `src/app/api/ujian/[sesiId]/token/route.ts:36` | Jo | Belum |
| P3-47 | **Rekap dimuat berulang.** Halaman analisis memanggil `rekapKelas()`, lalu memuat lagi jawaban dan nilai yang sama. Leger memanggil `rekapKelas()` sekali per mapel, dan setiap panggilan memuat ulang semua soal dan jawaban. Halaman koreksi kelas menjalankan 6 query berurutan yang tidak saling bergantung. Di dalam `rekapKelas()` sendiri, pencarian peserta per siswa memakai `filter`/`find` bersarang. | `src/app/guru/(app)/koreksi/[sesiId]/analisis/page.tsx:49-53`, `src/lib/leger.ts:48`, `src/app/guru/(app)/koreksi/[sesiId]/page.tsx:18-28`, `src/lib/rekap.ts:25-31` | Gusti | Selesai (Gusti, branch `gusti/guru-rekap-ringan`): `pesertaKelas()` (tanpa soal dan jawaban) untuk leger, kunci nilai, navigasi koreksi, dan koreksi per nomor; `rekapKelas()` = `pesertaKelas()` + soal dan jawaban, query paralel, `pilihPesertaPerSiswa()` dengan Map; analisis dan koreksi kelas memakai ulang data rekap. Keluaran di DB lokal identik. Temuan tambahan T-1 (siswa yang ikut susulan-2 tampil "Tidak hadir") diperbaiki di commit tersendiri |
| P3-48 | **`riwayatKunci()` mengambil 200 log lalu memfilter kelas di JS.** Bila log banyak, riwayat kelas yang ditanya bisa terpotong. Bisa difilter di DB lewat path Json. | `src/lib/kunciNilai.ts:19-27` | Gusti | Selesai (Gusti, branch `gusti/guru-nomor-soal`): disaring lewat path Json `kelasId` dengan `take: batas`; dibandingkan dengan keluaran lama di PostgreSQL lokal |
| P3-49 | **Penomoran soal.** DELETE soal menomori ulang satu per satu, di luar transaksi. POST soal memakai nomor maks + 1 tanpa unique `(paketId, nomor)`, jadi dua klik cepat bisa menghasilkan nomor kembar. | `src/app/api/guru/soal/[id]/route.ts:44-46`, `src/app/api/guru/paket/[id]/route.ts:15-19` | Gusti | Selesai (Gusti, branch `gusti/guru-nomor-soal`): tambah, impor, dan hapus soal dalam transaksi dengan `kunciBarisPaket()` (`FOR UPDATE`), penomoran ulang lewat `rencanaNomorUlang()`. Uji paralel di PostgreSQL lokal: kode lama menghasilkan nomor kembar, kode baru tidak. Indeks unik `(paketId, nomor)` belum (konsep skema, perlu tinjauan Raka) |
| P3-50 | **`kumpulkanPeserta()` menjalankan satu `updateMany` per peserta.** Untuk 300 peserta itu 300 round-trip di dalam transaksi. Bisa diringkas, asalkan tetap hanya mencatat log untuk peserta yang benar-benar berubah. | `src/lib/penutupan.ts:88` | Raka | Belum |
| P3-51 | **Belum ada index foreign key.** PostgreSQL tidak membuatnya otomatis, dan saat ini tidak ada index di `Soal.paketId`, `Opsi.soalId`, `PesertaSesi.siswaId`, `Siswa.kelasId`, `SesiUjian.paketId`/`sesiIndukId`, maupun `Jawaban.soalId`. Dengan data satu sekolah belum terasa, tetapi `PesertaSesi.siswaId` dipakai pengecekan susulan dan beranda siswa. | `prisma/schema/*.prisma` | Raka | Belum |
| P3-52 | **Layar ujian dirender ulang terlalu sering.** `LayarUjian` (718 baris) dirender ulang setiap 250 ms, padahal yang perlu berubah hanya jam. Ini berat untuk HP murah. Saat fase DITUTUP, semua siswa juga mengirim detak tiap 2 detik. | `src/components/ujian/LayarUjian.tsx:150,162` | Jo | Selesai, belum dicek di HP (Jo, branch `beta.6`) |

## Urutan perbaikan yang disarankan

1. Prioritas tinggi P3-01, P3-02, P3-03, dan P3-06. Semuanya kecil dan langsung menutup bug.
2. Helper bersama: `aksesGuru()` dan pengecekan guru pengampu (P3-17, P3-37), lalu satu helper `fetch` untuk klien (P3-18).
3. `vitest.config` dengan alias `@/` (P3-09), supaya perbaikan di atas bisa dijaga dengan test route.
4. Cache Pengaturan (P3-43) dan Pantau ringan (P3-44) sebelum uji beban di VPS.
5. Keputusan P3-04 (sumber periode) dan P3-05 (kelas saat ujian) dibahas bersama, karena menyentuh skema.
6. Sisanya dicicil per pemilik bagian, satu PR untuk satu kelompok kecil.
