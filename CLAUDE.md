# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sistem Ujian Online SMAS Bina Taruna. Demo MVP selesai 28 November 2026, dan tim sekarang mengerjakan **versi full** yang akan berjalan di VPS. Rencananya ada di `docs/ROADMAP-VERSI-FULL.md` (apa yang ditambah, dioptimalkan, dan dikurangi) dan `docs/PEMBAGIAN-TUGAS.md` (siapa mengerjakan apa, keputusan pemilik proyek). Status kerja terkini dan log antar sesi ada di `CONTEXT.md` (dimuat otomatis lewat baris di bawah). Perbarui `CONTEXT.md` di akhir sesi dengan `/handoff`.

@CONTEXT.md

## Kepemilikan kode

Pekerjaan dibagi per sudut pandang pengguna (rinciannya di `docs/PEMBAGIAN-TUGAS.md`):

| Orang | Bagian | Direktori utama |
|---|---|---|
| Jo | Murid | `src/app/page.tsx`, `src/app/ujian/`, `src/app/api/ujian/`, `src/components/ujian/`, `src/lib/ujianSiswa.ts`, `src/lib/acak.ts` |
| Gusti | Guru, termasuk guru pengawas | `src/app/guru/`, `src/app/api/guru/`, `src/app/api/{unggah,gambar,rekap}`, `src/components/guru/`, `src/lib/{paket,penilaian,rekap,excel}.ts` |
| Raka | Admin & server | `src/app/admin/`, `src/app/api/admin/`, `src/app/api/auth/`, `src/lib/{auth,penutupan,pantau,settings,log}.ts`, `prisma/`, `scripts/`, `next.config.ts`, deploy, CI |

Saat mengerjakan satu bagian, jangan membaca utuh direktori bagian lain. Cari dengan `grep`, lalu baca hanya file yang relevan. Kalau tugas menyentuh bagian orang lain, pemilik tugas tetap mengerjakannya, dan pemilik bagian yang tersentuh ikut meninjau PR-nya.

## Perintah

```bash
npm install
cp .env.example .env                      # wajib sekali; .env tidak di-commit
npm run dev:reset                         # khusus pengembangan: hapus seluruh data, migrasi ulang, lalu isi data contoh (ditolak di produksi)
npm run dev:reset -- --mulai 09:00        # jadwal contoh relatif ke jam tertentu (WIB, hari ini)
npm run seed:dev                          # hanya isi data contoh (khusus pengembangan, DB harus kosong)
npm run setup -- --username <u> --nama "<nama>"   # produksi: Admin Utama pertama + Pengaturan awal (password dari SETUP_ADMIN_PASSWORD atau prompt)
npm run dev                               # http://0.0.0.0:3000, bisa dibuka dari perangkat lain di LAN
npm run dev:https                         # dev dengan HTTPS, untuk menguji Wake Lock di HP
npm run start:produksi                    # produksi: next start hanya di 127.0.0.1:3000 (di belakang Caddy, dipakai ujian-app.service)
npm run penjadwal                         # penjadwal sebagai proses terpisah (produksi: PENJADWAL_TERPISAH=1, hanya satu instance)
npm run typecheck                         # tsc --noEmit
npm test                                  # vitest run (semua test di tests/)
npx vitest run tests/aturan.test.ts -t "PGK"   # satu test berdasarkan nama
npm run build                             # next build (produksi lewat reverse proxy, lihat docs/DEPLOY-VPS.md)
npm run db:up                             # PostgreSQL lokal lewat docker compose (port 5432)
npm run db:migrate                        # buat dan terapkan migrasi Prisma (juga menjalankan prisma generate)
npm run db:deploy                         # terapkan migrasi yang sudah ada, tanpa membuat migrasi baru
npm run db:generate                       # generate ulang client Prisma
```

- Tidak ada ESLint maupun Prettier. Pemeriksaan otomatisnya hanya `typecheck`, `test`, dan `build` (jalankan ketiganya lewat `/cek`). Ikuti gaya yang ada: kutip tunggal, titik koma, indentasi 2 spasi, baris panjang (~150 kolom) diperbolehkan.
- `vitest.config.ts` memetakan alias `@/` ke `src/` (P3-09), jadi test di `tests/` boleh mengimpor route dan modul yang memakai `@/`. Untuk memanggil route langsung, ganti `next/headers` dengan `vi.mock` (contoh di `tests/ruteTanpaLogin.test.ts`). Test yang menyentuh database butuh PostgreSQL dari `DATABASE_URL` (CI sudah menyediakannya).
- `dev:reset` dan `seed:dev` khusus pengembangan lokal. Keduanya menolak berjalan bila `NODE_ENV=production` atau host di `DATABASE_URL` bukan `localhost`, `127.0.0.1`, atau `db` (penjagaannya di `scripts/penjaga-dev.ts`, dan argumen `--paksa` melewatinya). `npm run setup` adalah satu-satunya jalur membuat Admin Utama di produksi, dan tidak mengubah apa pun bila Admin Utama sudah ada.
- Matikan server sebelum `dev:reset`, karena perintah itu menghapus dan membuat ulang database (koneksi yang masih terbuka membuatnya gagal). Semua data di DB ikut hilang.
- Prisma menolak `prisma migrate reset` (dipakai `dev:reset`) bila dijalankan agen AI tanpa persetujuan eksplisit pengguna. Agen jangan memalsukan persetujuan itu: minta pengguna menjalankan `npm run dev:reset` sendiri. Bila database baru dimigrasi dan masih kosong, cukup `npm run seed:dev`.
- PostgreSQL lokal boleh lewat Docker (`npm run db:up`) atau dipasang langsung (`sudo apt install postgresql`, lalu buat user dan database `ujian` sesuai `.env.example`, lihat `README.md`). Perintah `sudo` dijalankan pengguna di terminal sendiri, karena awalan `!` tidak bisa meminta password.
- Migrasi Prisma ada di `prisma/schema/migrations/`. Jangan mengubah migrasi yang sudah dipakai, buat migrasi baru dengan `npm run db:migrate`. `dev:reset` memakai `--skip-generate`, jadi setelah mengubah skema pastikan `npm run db:generate` (atau `db:migrate`) dijalankan agar tipe client ikut diperbarui.

## Arsitektur

Next.js 15 App Router + Prisma (PostgreSQL, migrasi Prisma) + Tailwind 3. Semua identifier, pesan, dan komentar memakai Bahasa Indonesia. Pertahankan konvensi ini. Komentar seperti `AUTH-06`, `UJI-09`, `WAKTU-02`, `SOAL-10`, `NILAI-05` merujuk ke kode kebutuhan di PRD Sistem Ujian Online v1.0 (lihat `docs/`). Saat menambah atau mengubah aturan, cantumkan kodenya.

### Pola halaman & API

- Halaman adalah server component yang langsung memanggil `prisma` (dari `@/lib/db`) dan memakai `export const dynamic = 'force-dynamic'`. Proyek ini tidak memakai server actions. Semua mutasi melewati route handler di `src/app/api/**` yang dipanggil `fetch` dari client component (`src/components/**`).
- `/` adalah satu-satunya halaman login (`HalamanLogin.tsx`, Saran #13). Siswa dan guru memakai form yang sama; `api/auth/login` mencari ID di siswa (NISN/NIS) dan guru, dan password yang cocok menentukan akunnya. Form login tidak menyebut peran, hint password, atau contoh isian. Alamat lama `/siswa` dan `/guru` dialihkan ke `/` di `next.config.ts`. Setelah login, siswa masuk ke `/ujian` dan `/ujian/[sesiId]`, guru ke `/guru/beranda`. Halaman yang butuh login berada di route group `(app)/`, dan layout-nya memanggil `wajibGuru()`/`wajibAdmin()`.
- Admin tidak punya halaman login (Saran #1, `docs/PERMASALAHAN-DAN-SARAN.md`): form-nya muncul di `/` setelah logo diketuk 5 kali dalam 3 detik (`catatKetukan()` di `src/lib/ketukRahasia.ts`). Jangan menambah tautan, tombol, atau teks yang menunjuk ke login admin, dan jangan mengirim alamat admin ke klien yang belum login. ID admin yang dimasukkan di form bersama dijawab "ID atau password salah.", sama seperti ID yang tidak ada; hanya form admin yang mengirim `peran: 'ADMIN'`.
- Otorisasi dan galat per peran:
  - Halaman: `wajibSiswa/wajibGuru()` (`src/lib/auth.ts`) melakukan redirect ke halaman login (`HALAMAN_LOGIN` = `/`). `wajibAdmin()` memanggil `notFound()`, jadi halaman admin menjawab 404 bagi yang belum login.
  - API guru/admin: `aksesGuru()` dan `aksesPaket()` (`src/lib/guruApi.ts`), `aksesAdmin()` dan `aksesSesiAdmin()` (`src/lib/adminApi.ts`) melempar `GalatApi(status, pesan)`. Tangkap dengan `jawabGalatApi(e)`. `GalatApi`, `jawabGalatApi`, dan `bacaBodyJson` selalu diimpor dari `src/lib/galatApi.ts` (P3-54: `guruApi.ts` tidak lagi me-re-export). Id dari URL dibaca dengan `idDariUrl()` di route dan `idSah()` + `notFound()` di halaman (`src/lib/idParam.ts`, P3-15), dan komponen klien mengirim permintaan JSON lewat `kirimJson()`/`kirimData()` (`src/components/kirimData.ts`, P3-18). `aksesGuru()` menolak guru yang belum login (401) atau wajib ganti password (403). Route `api/guru/**` tidak memanggil `guruLogin()` langsung (P3-17, dijaga `tests/penjagaGuru.test.ts`).
  - Hak guru pengampu (mengajar mapel paket di kelas siswa) diperiksa dengan `mengampuKelas()`, dan hak membuat atau menyalin paket dengan `mengajarMapel()` (`src/lib/aturanPenugasan.ts`, P3-37). Jangan menulis ulang `penugasan.some(...)`.
  - API guru pengawas: `aksesSesiPengawas()` (`src/lib/pengawas.ts`) hanya meloloskan guru yang tercatat di `PengawasSesi` untuk sesi itu. Route-nya di `src/app/api/guru/mengawas/[sesiId]/`.
  - API ujian siswa: `konteksUjian(sesiId)` (`src/lib/ujianSiswa.ts`) melempar `GalatApi(status, pesan, kode?)`; `kode` (mis. `LOGIN`, `BELUM_MULAI`) dibaca klien ujian. Tangkap dengan `jawabGalat(e)`, yang juga menjawab P2025 dengan 404 (P3-26: `GalatUjian` sudah dilebur ke `GalatApi` di `src/lib/galatApi.ts`).
- Cakupan admin: `adminLogin()` mengembalikan `grupIds`. Admin `UTAMA` mencakup semua grup, sedangkan admin `GRUP` hanya grupnya sendiri. Setiap query admin harus dibatasi oleh `grupIds` (lihat `kelasIdsAdmin`, `aksesSesiAdmin`).
- `src/components/admin/Pantau.tsx` dipakai admin (`mode="ADMIN"`) dan guru pengawas (`mode="PENGAWAS"`). Aksi khusus admin disembunyikan di mode pengawas dan juga ditolak di server.

### Login & sesi

- Cookie dibedakan per peran (`sid_siswa`, `sid_guru`, `sid_admin`) dan menunjuk ke tabel `SesiLogin`. Sesi kedaluwarsa setelah 120 menit tidak aktif. Login wajib lolos captcha buatan server (`src/lib/captcha.ts`, tabel `Captcha`).
- Siswa hanya boleh punya **satu sesi aktif** (login kedua ditolak 409 sampai admin atau pengawas menekan Reset). Untuk guru/admin, login terbaru menonaktifkan sesi sebelumnya.
- Token ujian terikat ke sesi login: `PesertaSesi.tokenLoginId === sesiLogin.id`. Setelah login ulang, siswa harus memasukkan token lagi.

### Aturan waktu (inti sistem)

- `src/lib/waktu.ts` menentukan fase sesi dari jam server: `BELUM_MULAI → BERLANGSUNG → TOLERANSI_EDIT → TOLERANSI_KUMPUL → DITUTUP`. `bolehUbahJawaban()` dan `bolehKumpul()` adalah satu-satunya sumber keputusan, dan setiap route wajib memeriksanya di server.
- `konteksUjian()` menghitung `Langkah` siswa (`BELUM_MULAI | TOKEN | MENUNGGU | KONFIRMASI | KERJAKAN | SELESAI | TERTUTUP | BELUM_FINAL`). Halaman ujian (`AlurUjian` → `LayarUjian`) hanya menampilkan langkah yang dikirim server.
- Ruang tunggu: sejak `bukaMasuk(sesi)` (jam mulai − `SesiUjian.masukAwalMenit`) siswa boleh memasukkan token. Token benar sebelum jam mulai menghasilkan langkah `MENUNGGU` (hanya ringkasan soal; `/mulai` menjawab 409 kode `BELUM_MULAI`). `AlurUjian` memanggil `/mulai` sendiri tepat jam mulai, jadi soal terbuka tanpa refresh.
- Penjadwal: `src/lib/penutupan.ts` menjalankan `putaranPenjadwal()` setiap 5 detik (`INTERVAL_SAPU_MS`). Ada dua cara jalan. Di dalam aplikasi (dev): `src/instrumentation.ts` memanggil `mulaiPenjadwal()`, selama `PENJADWAL_TERPISAH` bukan `1`. Sebagai proses terpisah (produksi/VPS): isi `PENJADWAL_TERPISAH=1` lalu jalankan `npm run penjadwal` (`scripts/penjadwal.ts`). Penjadwal memaksa kumpul (`OTOMATIS`), menandai `TIDAK_HADIR`, dan menutup sesi setelah batas kumpul (WAKTU-03, ABS-04). `sapuSesi()` hanya mengambil sesi yang sudah lewat batas kumpul. `tutupSesi()` berjalan dalam satu transaksi dan aman bila dijalankan ganda atau bersamaan, karena setiap update memakai syarat status di WHERE. Setiap putaran yang berhasil mencatat detak di `StatusLayanan` (`nama: 'penjadwal'`, dipakai halaman kesehatan sistem, tugas #14). Penjaga `globalThis` mencegah duplikasi saat HMR, dan penjaga `berjalan` mencegah putaran tumpang tindih dalam satu proses.
- Toleransi edit bersifat global di tabel `Pengaturan` (`getPengaturan()` di `src/lib/settings.ts`, menu Pengaturan Admin Utama). Toleransi kumpul dan masuk lebih awal disimpan **per sesi** (`SesiUjian.toleransiKumpulMenit`, `SesiUjian.masukAwalMenit`, default 3) dan diubah admin lewat aksi `ATUR_WAKTU` di Pantau. Selalu gabungkan dengan `toleransiSesi(sesi, pengaturan)` sebelum memanggil `faseSesi()`/`batasEdit()`/`batasKumpul()`. Nilai toleransi tidak dibaca dari `.env`.
- Satuan waktu dalam milidetik memakai `MENIT_MS`/`JAM_MS`/`HARI_MS` dari `src/lib/satuanWaktu.ts` (modul murni, aman untuk klien), dan pesan "coba lagi dalam N menit" memakai `menitTunggu()` dari modul yang sama (P3-40, P3-28). Jangan menulis `60_000` atau konstanta menit sendiri.
- Waktu selalu WIB, tidak bergantung zona proses server (VPS sering UTC). Setiap tampilan jam atau tanggal memakai `timeZone: 'Asia/Jakarta'` lewat helper di `src/lib/format.ts` (termasuk `tahunWIB()`). Input jam dari form ditafsirkan dengan offset `+07:00` (`src/app/api/admin/sesi/route.ts`, `prisma/seed.ts`). Sel waktu di Excel (`src/lib/excel.ts`) berupa teks hasil helper WIB, bukan objek `Date` mentah. Setiap berkas Excel dibuat lewat `bukuKerja()` dan baris kepalanya digaya `gayaKepala()` dari `src/lib/gayaExcel.ts` (P3-33). Script `dev`, `start`, `start:https`, dan `penjadwal` di `package.json` juga memakai `TZ=Asia/Jakarta` sebagai pengaman tambahan, tetapi kode tidak boleh bergantung padanya.

### Klien ujian

- `src/components/ujian/pengelolaSimpan.ts` (kelas `PengelolaSimpan`): antrean jawaban dan peristiwa anti-kecurangan, disalin ke `localStorage` (`ujian-antrean-<pesertaId>`), dikirim dengan debounce dan dicoba ulang saat offline, plus heartbeat ke `/api/ujian/[sesiId]/detak`. Kumpul juga lewat antrean ini (`kumpul(otomatis)`, Saran #4): jawaban tertunda dikirim dulu, permintaan kumpul disimpan di kunci `localStorage` yang sama dan dicoba ulang tiap 3 detik walau layar soal sudah ditutup. Bila kumpul masih tertahan, halaman SELESAI tampil dengan keterangan "akan dikirim".
- `src/lib/jamServer.ts`: jam di perangkat memakai `performance.now()` yang disinkronkan dari `serverNow` di respons API, jadi mengubah jam HP tidak berpengaruh.
- Endpoint siswa ada di `src/app/api/ujian/[sesiId]/`: `GET` (state), `token`, `mulai`, `jawaban` (PUT, satu item atau `{items: [...]}` dari antrean offline), `peristiwa`, `detak`, `kumpul`.
- Kunci jawaban tidak pernah dikirim ke perangkat siswa (`soalUntukSiswa()`). Pengacakan mengikuti sakelar paket dan deterministik per `peserta.seed`, jadi urutannya tetap sama setelah reload: opsi PG/PGK lewat `acakDeterministik(opsi, seed, soal.id)` bila `PaketSoal.acakOpsi` (default aktif), dan urutan soal lewat `acakPerTipe()` bila `PaketSoal.acakSoal` (default nonaktif; soal hanya bertukar posisi dengan soal bertipe sama, Jo #1). `nomor` yang dikirim ke siswa adalah nomor tampil; nomor di paket ada di `nomorAsli`. Log, koreksi, dan rekap memakai nomor asli dari database.
- Kumpul (Saran #4): tombol Kumpulkan terkunci di perangkat selama masih ada soal yang belum dijawab; server sengaja tidak menolak kumpul yang belum lengkap. Saat fase menjadi `TOLERANSI_KUMPUL`, perangkat mengumpulkan sendiri setelah jeda acak 0–10 detik (`src/lib/kumpulOtomatis.ts`) dengan body `{ otomatis: true }`; route `kumpul` mencatat `OTOMATIS`/`KUMPUL_OTOMATIS` hanya bila fasenya memang `TOLERANSI_KUMPUL`, selain itu `MANUAL`. Layar soal yang dibuka lagi pada fase itu, atau dengan kumpul tertunda, langsung ditutup "Mengumpulkan jawaban…".
- Anti-kecurangan (Jo #4/#7): hanya pindah tab/aplikasi yang dihitung pelanggaran. Setiap pelanggaran mengunci layar 1 menit (ke-1 dan ke-2) atau 5 menit (ke-3 dst.) lewat `PesertaSesi.terkunciSampai` (aturan di `src/lib/kunciLayar.ts`, dipakai server dan klien). Selama terkunci, `jawaban` membalas **423** `TERKUNCI_PELANGGARAN` dan klien menyimpan antrean lalu mengirim ulang setelah kunci habis; **409** tetap berarti terkunci permanen (antrean dibuang). Pindah tab selama terkunci tidak dihitung. Kunci dihitung dari jam kejadian yang dikirim perangkat (`t`, jam server tersinkron, dibatasi ke [jam masuk, sekarang] oleh `waktuKejadian()`), bukan jam tiba, supaya peristiwa yang tertahan saat offline tidak mengunci dua kali. Bunyi sirine hanya bila `Pengaturan.suaraSirine` aktif (default mati). `PesertaSesi.sirine` tetap diisi pada pelanggaran ke-3 sebagai penanda di Pantau. Gestur geser kembali iPhone (Saran #8, `src/lib/geserKembali.ts`): layar ujian memasang jebakan riwayat (`pushState` + `popstate`) dan `overscroll-behavior-x: none`; halaman yang tersembunyi saat sentuhan di tepi layar (≤24 px) atau tepat setelah `popstate` baru dihitung pelanggaran bila tetap tersembunyi `TENGGANG_GESER_MS` (2 detik), dengan jam kunci dari saat ia pergi. Sembunyi tanpa gestur tetap langsung dihitung.
- Token ujian tanpa captcha (Jo #6): 5 kali salah mengunci token 5 menit (`percobaanToken`, `tokenTerkunciSampai`, aturan di `src/lib/batasToken.ts`), dibalas 429.
- Foto lembar hitungan (Jo #2): komponen `UnggahHitungan` di langkah SELESAI, hanya bila sakelar paket `PaketSoal.fotoHitungan` aktif (Saran #3). Sakelar itu diatur guru di editor paket (aksi `FOTO_HITUNGAN`, default mati) dan dinyalakan server (`perluNyalakanFoto()` di `aturanSoal.ts`) setiap kali soal hitungan ditambah, diubah, atau diimpor; tidak pernah dimatikan otomatis. Selama jendela terbuka dan belum ada file, tombol kembali ke beranda ditahan dengan peringatan "Mohon upload lembar hitungan sebelum keluar ruangan" (`bolehKeluarTanpaFoto()`, Saran #5; hanya di perangkat). Jendela ditutup `durasi` menit setelah `SesiUjian.selesai`, dengan `durasi = SesiUjian.durasiUnggahMenit ?? Pengaturan.durasiUnggahFotoMenit` (aturan di `src/lib/unggahFoto.ts`). Format diperiksa dari signature file (PNG/JPEG/HEIC/PDF; HEIC tidak bisa ditampilkan Chrome, jadi staf mengunduhnya), maks. 10 MB per file tanpa batas jumlah file (Saran #6). API siswa di `api/ujian/[sesiId]/lampiran/**`, akses staf di `api/lampiran/[id]`.
- Route `jawaban` (Jo #5, #8): semua item disimpan dalam satu transaksi, tanpa log aktivitas. Daftar soal paket diambil dari cache bersama di `ujianSiswa.ts` (`soalRingkasPaket()`, cache yang sama dengan GET langkah KERJAKAN, P3-53): 5 menit di memori proses, dan dimuat ulang bila ada `soalId` yang tidak dikenal. Cache ini aman karena siswa baru bisa menjawab setelah paket Final dan terkunci. Kalau suatu saat soal bisa diubah setelah sesi dimulai, cache ini harus dibuang.
- Tampilan layar ujian (Jo #3): `KontrolTampilan.tsx` (hook `useTampilanUjian()`) mengatur zoom teks 90–150% dan mode gelap, tersimpan per perangkat di `localStorage` (`ujian-tampilan`). Mode gelap memakai kelas `ujian-gelap` di pembungkus layar ujian (`darkMode: ['selector', '.ujian-gelap']`), jadi varian `dark:` hanya berlaku di layar ujian, tidak di halaman guru/admin. Ukuran teks soal dan opsi memakai kelas `teks-soal`/`teks-opsi` dengan variabel CSS `--skala-teks`. `TampilanSoal` dan `PanelNomor` juga dipakai pratinjau guru, jadi perubahan di sana harus tetap benar tanpa `ujian-gelap`.

### Fitur guru (Gusti)

- Teks kaya dan rumus (Gusti #3): teks soal, opsi, dan pedoman boleh memuat `**tebal**`, `_miring_`, tabel berpipa, dan rumus `$...$`/`$$...$$`. Disimpan sebagai teks biasa, tanpa kolom baru. Pengurainya `src/lib/teksKaya.ts` (murni, tidak pernah menghasilkan HTML dari teks guru), rumus dirender KaTeX (dipasang lokal dari npm) di `src/lib/rumus.ts`, dan tampilannya lewat `<TeksKaya>` (`src/components/TeksKaya.tsx`) di editor, layar ujian (`TampilanSoal`), dan halaman koreksi. Editornya `EditorTeksKaya.tsx` dengan palet rumus dari `src/lib/paletRumus.ts`. Rumus yang tidak valid ditolak sebelum disimpan oleh `masalahIsiSoal()` (`src/lib/aturanSoal.ts`).
- Salin paket dan impor soal (#1): `api/guru/paket/[id]/salin` membuat paket Draf baru milik penyalin, beserta soal, opsi, gambar (hanya nama file, file dipakai bersama), dan pengaturan paket. Sumbernya boleh paket sendiri, atau paket Final guru lain untuk mapel yang juga diajar. Impor hanya dari Excel (.xlsx, templat dari `api/guru/templat-soal`): `src/lib/imporSoal.ts` dan `api/guru/paket/[id]/impor` (pratinjau dulu, lalu `simpan=1`; maks 300 baris).
- Sakelar paket: `PATCH api/guru/paket/[id]` aksi `ACAK_SOAL` dan `PGK_PARSIAL`. Sakelar acak opsi dan pengingat sebelum finalisasi (Gusti #4) belum dibuat.
- Skor sebagian PGK (#7): `skorSoal(soal, isi, { pgkParsial })` di `src/lib/penilaian.ts` adalah satu-satunya sumber skor per soal (rekap, Excel, koreksi). Bila `PaketSoal.pgkParsial` aktif, skornya bobot × max(0, (benar − salah) ÷ jumlah kunci).
- Koreksi per nomor (#5): halaman `koreksi/[sesiId]/nomor/[soalId]` (`KoreksiPerNomor.tsx`) menyimpan poin satu soal esai lewat `PUT api/guru/nilai/[pesertaId]/esai/[soalId]`. Route itu membaca dan menulis `Nilai.poinEsai` dalam satu transaksi dengan `gantiPoinEsai()`, sehingga poin soal lain tidak tertimpa. Form per siswa (`FormKoreksi.tsx`) mengirim `versi` (`Nilai.updatedAt` saat halaman dimuat), dan `PUT api/guru/nilai/[pesertaId]` membalas 409 bila nilai sudah diubah dari tempat lain.
- Nomor di halaman koreksi mengikuti nomor di layar siswa bila paket diacak: `nomorLayarSiswa()` di `src/lib/acak.ts`, dibangun di atas `acakPerTipe()` dan dijaga `tests/nomorLayar.test.ts`.
- Foto lembar hitungan di koreksi (#6): `src/lib/lampiranHitungan.ts` dan `src/components/LampiranHitungan.tsx` (`DaftarLampiran`, `TombolLampiran`). File diambil lewat `/api/lampiran/[id]` milik Jo, yang juga mengizinkan guru pengampu (penugasan kelas + mapel paket), sama seperti hak membuka halaman koreksi. HEIC hanya disediakan untuk diunduh.
- Kunci nilai (#9): `src/lib/kunciNilai.ts`, `api/guru/nilai/kunci`, dan `PanelKunciNilai.tsx`. Kunci disimpan per kelas di `SesiKelas` sesi Reguler (`nilaiDikunciAt`, `nilaiDikunciOleh`) dan berlaku juga untuk susulannya (`idInduk()`). Syarat mengunci ada di `alasanTolakKunci()`, dan membuka kunci wajib beralasan (`validasiAlasanBuka()`); keduanya di `src/lib/aturanNilai.ts` dan dicatat di log (`NILAI_DIKUNCI`, `KUNCI_NILAI_DIBUKA`). Selama terkunci, route nilai membalas 409 `PESAN_NILAI_TERKUNCI`.
- Analisis butir (#8): `src/lib/analisisButir.ts` (tingkat kesukaran, daya beda kelompok atas/bawah, efektivitas pengecoh) dan halaman `koreksi/[sesiId]/analisis`.
- Leger nilai (#10), di layar dan Excel disebut "Daftar nilai" (Saran #10; alamat dan nama di kode tetap `leger`): `src/lib/leger.ts` dan `susunLeger()` di `src/lib/aturanNilai.ts`. Halamannya ada di admin (`src/app/admin/(app)/leger`, ekspor Excel di `api/admin/leger`) dan dibatasi `grupIds`, jadi perubahannya ikut ditinjau Raka.
- Gambar soal (#13): `/api/gambar/[nama]` memakai `bolehLihatGambar()` (`src/lib/aksesGambar.ts`) dan membalas 404 bila tidak berhak. Unggahan guru diberi awalan `g<idGuru>-` (`awalanPengunggah()`), supaya pengunggah tetap bisa melihat gambar yang belum tersimpan di soal.
- Ekspor PDF soal (Saran #2): halaman cetak `guru/(app)/paket/[id]/cetak` (`LembarSoalCetak.tsx`, server component agar KaTeX dirender di server), disimpan lewat dialog cetak browser. Hanya pemilik paket, dan hanya bila paket Final dan semua sesi yang memakainya sudah ditutup (`alasanTolakCetakSoal()` di `src/lib/cetakSoal.ts`, ditegakkan di halaman cetak, tidak hanya di tombol editor). Kunci jawaban opsional lewat `?kunci=1`. Urutan soal dan opsi mengikuti paket asli.
- Lapisan layar penuh (modal, pratinjau, pembesar gambar, lampiran, token besar) dirender lewat `<Portal>` (`src/components/Portal.tsx`) ke `document.body`. Animasi `[data-masuk]` memakai `backwards`, karena `transform` yang tertinggal membuat `position: fixed` hanya selebar `main` (Gusti #12).

### Model data (`prisma/schema/`)

- Skema dipecah per topik di `prisma/schema/`: `schema.prisma` (generator dan datasource), `akun.prisma` (Siswa, Guru, Admin, AdminGrup, SesiLogin, Captcha, PercobaanLogin), `master.prisma` (Pengaturan, GrupKelas, Kelas, Mapel, Penugasan, StatusLayanan), `soal.prisma` (PaketSoal, Soal, Opsi), `ujian.prisma` (SesiUjian, SesiKelas, PengawasSesi, BeritaAcara, PesertaSesi, Jawaban, Nilai), dan `log.prisma` (LogAktivitas). Status memakai enum PostgreSQL (mis. `Kehadiran`, `TipeSoal`). Kolom JSON memakai tipe `Json`: `Soal.gambar`, `Jawaban.isi` (opsiId, array opsiId, teks esai, atau null), `Nilai.poinEsai`, `LogAktivitas.data`, `BeritaAcara.rekap`. Nilai JSON dibaca langsung tanpa `JSON.parse`, lewat `objekJson()`, `daftarTeks()`, dan `poinEsaiDariJson()` (`src/lib/kolomJson.ts`). Baca `Jawaban.isi` dengan `bacaIsi()` (`src/lib/penilaian.ts`; dulu `parseIsi()`) dan `BeritaAcara.rekap` dengan `parseRekap()`. Tulis kolom `Json` sebagai objek atau array langsung, jangan lewat `JSON.stringify`: hasilnya tersimpan sebagai string jsonb, dan typecheck tidak menangkapnya karena string juga nilai Json yang sah.
- `Siswa.passwordTeks` dan `Guru.passwordTeks` menyimpan password terbaca yang ditampilkan di Data master (keputusan Raka, 14 Des). Setiap kode yang menulis `passwordHash` siswa/guru (buat akun, impor, reset, ganti password, seed) wajib ikut mengisi `passwordTeks`. Jangan pernah menulisnya ke log.
- `PesertaSesi` adalah pusat ujian per siswa: kehadiran, jam masuk/kumpul, `seed` pengacakan, jumlah pelanggaran, status sirine, kunci layar (`terkunciSampai`), dan batas percobaan token. `LampiranHitungan` menyimpan metadata foto/PDF lembar hitungan per peserta.
- Kolom dan tabel bertanda "Konsep Jo 8 Des 2026" dan "Konsep Gusti 8 Des 2026" di skema menunggu tinjauan Raka (lihat `CONTEXT.md`).
- Paket soal: `DRAF` → `FINAL`. Soal hanya bisa diubah saat Draf (409 bila Final), dan paket terkunci permanen setelah sesi pertama yang memakainya dimulai (`paketTerkunci()`). Validasi sebelum finalisasi ada di `validasiPaket()` (`src/lib/paket.ts`).
- Pengawas: `PengawasSesi` (guru ↔ sesi, diatur admin). `BeritaAcara` satu per sesi, `DRAF` → `FINAL`. Finalisasi hanya setelah sesi ditutup, lalu terkunci (`alasanTolakFinal()` di `src/lib/beritaAcara.ts`).
- Penilaian (`src/lib/penilaian.ts`): `hitungNilai()` menghasilkan nilai saran, dan `validasiNilaiAkhir()` hanya menerima bilangan bulat 0–100. Ekspor Excel ada di `src/lib/excel.ts`, dengan sheet sesuai Lampiran A PRD.

### Log aktivitas

Setiap aksi penting memanggil `catatLog({ kode, aktorTipe, ... })` (`src/lib/log.ts`). Kode log baru **harus** ditambahkan ke `LABEL_LOG` (dipakai lini masa dan Excel). Jika kode itu termasuk pelanggaran, tambahkan juga ke `KODE_PELANGGARAN`.

Versi full memakai **log minimal dari sisi siswa** (Jo #5): hanya login, mulai ujian, kumpul, dan pindah tab. PrintScreen dan keluar layar penuh tidak dicatat dan bukan pelanggaran. Jangan menghapus kode lama dari `LABEL_LOG`, karena log lama di database tetap harus bisa ditampilkan.

### Berkas & tampilan

- Semua file unggahan lewat folder dasar di `src/lib/penyimpanan.ts`: `UPLOAD_DIR` di `.env`, default `data/uploads/` (di-gitignore). Gambar soal disimpan langsung di folder dasar dan disajikan oleh `/api/gambar/[nama]` (nama divalidasi `namaAman()`). Lampiran hitungan di `lampiran/<sesiId>/` dengan nama acak, tidak pernah disajikan sebagai file publik. Seed menyalin aset contoh dari `prisma/aset/`.
- Aset dipasang lokal (font lewat `@fontsource`), tanpa CDN. Dengan server di VPS aturan ini tidak lagi wajib secara teknis, tetapi tetap dipertahankan agar halaman ujian tidak bergantung pada layanan pihak ketiga. Pustaka baru (mis. editor rumus) juga harus bisa dipasang lokal.
- Logo sekolah (YASPEND Bina Taruna Jaya Medan) ada di `src/assets/logo-sekolah.png`, ditampilkan `<Lambang>` (`src/components/Logo.tsx`) di semua header, halaman login, dan lembar cetak; favicon-nya `src/app/icon.png`. Untuk mengganti logo, cukup ganti kedua berkas itu dengan PNG **berlatar transparan**, karena logo tampil di atas header navy maupun kertas putih.
- Warna Tailwind `navy`/`emas`, dan kelas bersama (`kartu`, `btn`, `btn-primer`, `input`, `tabel`, `lencana`, `mode-ujian`) didefinisikan di `src/app/globals.css`.

## Aturan kerja tim

- **Skema database dipegang Raka.** Siapa pun yang butuh tabel atau kolom baru boleh membuat konsepnya langsung di tugasnya (perubahan `prisma/schema/*.prisma` dan migrasinya), lalu Raka meninjau dan menyesuaikannya lewat GitHub (diputuskan 8 Des 2026). Catat setiap konsep skema di bagian Raka di `CONTEXT.md` supaya migrasi tidak bentrok.
- Satu PR untuk satu tugas kecil, ditinjau minimal satu orang lain. Sebelum PR, jalankan `/cek`.
- Upgrade versi mayor (Next 16, Prisma 7, Tailwind 4, TypeScript 7) dan perbaikan `npm audit` boleh dikerjakan setelah demo, tetapi satu per satu di PR tersendiri, dengan `/cek` di setiap langkah. Jangan jalankan `npm audit fix --force` sekaligus.

## Git

- Repo tim adalah `NelHativa/sistem-ujian-online`. Nama remote-nya berbeda per laptop: di laptop Raka `origin` = fork `rakaspecsyai/sistem-ujian-online` dan `upstream` = repo tim, sedangkan di laptop Jo `origin` langsung = repo tim (tanpa `upstream`). Cek dengan `git remote -v` sebelum push.
- Nama branch mengikuti bagian: `jo/murid-...`, `gusti/guru-...`, `raka/admin-...`, bercabang dari `god-is-good` (diputuskan 8 Des 2026). `god-is-good` → `main` lewat PR.
- Pesan commit memakai Bahasa Indonesia, kalimat perintah (mis. "Tambah fitur ..."), dengan butir rincian bila perlu.
