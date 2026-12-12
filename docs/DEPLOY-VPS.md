# Pemasangan dan pembaruan di VPS

Panduan ini memasang aplikasi di VPS kosong dengan Ubuntu 24.04 LTS. Untuk pengembangan lokal, lihat `README.md`.

Nilai di dalam `<...>` dan `GANTI-DENGAN-...` harus diisi sendiri. Jangan menyimpan password atau domain sungguhan di repositori.

## Komponen

| Komponen | Peran |
|---|---|
| Caddy | Menerima HTTPS di port 80 dan 443, mengurus sertifikat Let's Encrypt, dan meneruskan ke aplikasi |
| Aplikasi (`npm run start:produksi`) | Next.js di `127.0.0.1:3000`, hanya dapat diakses dari server itu sendiri (lewat Caddy). Port ini tidak dibuka di firewall |
| Penjadwal (`npm run penjadwal`) | Proses terpisah untuk paksa kumpul dan penutupan sesi. Hanya boleh satu instance |
| PostgreSQL 17 | Database di VPS yang sama, hanya mendengarkan di localhost |

## 1. Firewall

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

Pastikan aturan SSH (22) sudah ada sebelum `ufw enable`, supaya tidak terkunci dari luar. Port 3000 dan 5432 sengaja tidak dibuka.

## 2. Login SSH dengan kunci

Dari laptop admin, buat kunci lalu salin ke VPS:

```bash
ssh-keygen -t ed25519 -C "<nama-admin>"
ssh-copy-id -i ~/.ssh/id_ed25519.pub <user-admin>@<ip-vps>
```

Setelah login dengan kunci berhasil dari terminal lain, ubah `/etc/ssh/sshd_config`:

```
PasswordAuthentication no
PermitRootLogin no
```

Lalu jalankan `sudo systemctl reload ssh`. Jangan tutup sesi SSH yang sedang terbuka sebelum login baru berhasil.

## 3. Node.js 22

Pasang Node.js 22 mengikuti panduan NodeSource, lalu periksa:

```bash
node -v        # harus v22.x
which npm      # biasanya /usr/bin/npm; samakan dengan ExecStart di unit systemd bila berbeda
```

## 4. PostgreSQL 17

Repositori standar Ubuntu 24.04 berisi PostgreSQL 16. Pasang versi 17 dari repositori PGDG (apt.postgresql.org) mengikuti panduan di sana, lalu:

```bash
sudo apt install postgresql-17
```

Buat user dan database. Ganti password sebelum dijalankan:

```bash
sudo -u postgres psql
```

```sql
CREATE USER ujian WITH PASSWORD 'GANTI-DENGAN-PASSWORD-KUAT';
CREATE DATABASE ujian OWNER ujian;
\q
```

Pastikan PostgreSQL hanya mendengarkan di localhost:

```bash
sudo grep listen_addresses /etc/postgresql/17/main/postgresql.conf   # harus 'localhost'
sudo ss -ltn | grep 5432                                             # harus 127.0.0.1:5432
```

## 5. Caddy

Pasang Caddy dari repositori resmi (lihat dokumentasi Caddy untuk Ubuntu). Paket itu sudah membuat service `caddy`.

## 6. User sistem dan folder aplikasi

```bash
sudo useradd --system --create-home --home-dir /var/lib/ujian --shell /usr/sbin/nologin ujian
sudo mkdir -p /opt/ujian
sudo chown ujian:ujian /opt/ujian
```

Perintah berikutnya dijalankan dengan `sudo -u ujian`. Shell user ini sengaja dimatikan.

## 7. Ambil kode dan pasang aplikasi

```bash
sudo -u ujian git clone --branch <branch-rilis> <url-repo-git> /opt/ujian
```

Buat file `.env` produksi. Isinya hanya dua variabel. Jangan menambahkan variabel dari versi demo (password admin bersama dan toleransi waktu), karena sudah tidak dibaca aplikasi:

```bash
sudo -u ujian tee /opt/ujian/.env > /dev/null <<'EOF'
DATABASE_URL="postgresql://ujian:GANTI-DENGAN-PASSWORD-KUAT@localhost:5432/ujian?schema=public"
PENJADWAL_TERPISAH=1
EOF
sudo chmod 600 /opt/ujian/.env
```

Pasang dependensi, terapkan migrasi, lalu build:

```bash
cd /opt/ujian
sudo -u ujian -H npm ci                  # devDependencies ikut terpasang, karena tsx dipakai penjadwal dan setup
sudo -u ujian -H npm run db:generate
sudo -u ujian -H npx prisma migrate deploy
sudo -u ujian -H npm run build
```

## 8. Admin Utama pertama

```bash
cd /opt/ujian
sudo -u ujian -H npm run setup -- --username <username-admin> --nama "<nama lengkap>"
```

Password akan ditanyakan di terminal (minimal 12 karakter). Password itu tampil saat diketik, jadi bersihkan riwayat terminal setelah selesai.

Cara lain adalah mengisi `SETUP_ADMIN_PASSWORD` di perintah. Cara ini lebih mudah dibaca, tetapi perintahnya masuk riwayat shell, jadi hapus riwayat itu sesudahnya:

```bash
sudo -u ujian -H env SETUP_ADMIN_PASSWORD='<password-admin>' npm run setup -- --username <username-admin> --nama "<nama lengkap>"
```

Setup bisa dijalankan ulang. Bila Admin Utama sudah ada, skrip hanya memberi tahu dan tidak mengubah apa pun. Setup juga mengisi Pengaturan awal (nama sekolah, tahun ajaran, toleransi, dan lainnya) untuk kunci yang belum ada.

## 9. Unit systemd

```bash
sudo cp /opt/ujian/deploy/systemd/ujian-app.service /etc/systemd/system/
sudo cp /opt/ujian/deploy/systemd/ujian-penjadwal.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ujian-app ujian-penjadwal
sudo systemctl status ujian-app ujian-penjadwal --no-pager
journalctl -u ujian-penjadwal -n 20 --no-pager
```

Log penjadwal harus memuat baris "proses terpisah dimulai". Jangan menjalankan penjadwal kedua di tempat lain.

## 10. DNS, Caddy, dan HTTPS

Buat A record untuk `<domain-ujian>` yang mengarah ke IP publik VPS. Bila VPS punya IPv6, tambahkan AAAA record juga. Tunggu sampai DNS berlaku:

```bash
dig +short <domain-ujian>
```

Salin Caddyfile, lalu isi nama domain lewat drop-in systemd (bukan di file Caddyfile):

```bash
sudo cp /opt/ujian/deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl edit caddy
```

Isi berkas yang terbuka dengan:

```
[Service]
Environment=DOMAIN_UJIAN=<domain-ujian>
```

Periksa konfigurasi, lalu jalankan ulang Caddy:

```bash
sudo env DOMAIN_UJIAN=<domain-ujian> caddy validate --config /etc/caddy/Caddyfile
sudo systemctl restart caddy
sudo systemctl status caddy --no-pager
```

Caddy mengambil sertifikat saat permintaan pertama. Port 80 harus bisa dijangkau dari internet untuk tantangan Let's Encrypt. Setelah itu, buka `https://<domain-ujian>` dari laptop dan HP, lalu pastikan halaman login tampil dengan gembok HTTPS.

## 11. Memperbarui aplikasi

Jangan memperbarui saat ada sesi ujian yang sedang berjalan. Restart memutus koneksi siswa dan menghentikan penjadwal sebentar. Migrasi juga harus kompatibel dengan versi lama yang masih berjalan selama jeda itu.

```bash
cd /opt/ujian
sudo -u ujian -H git pull --ff-only
sudo -u ujian -H npm ci
sudo -u ujian -H npm run db:generate
sudo -u ujian -H npx prisma migrate deploy
sudo -u ujian -H npm run build
sudo systemctl restart ujian-app ujian-penjadwal
```

## Belum tercakup

- **Backup** database dan folder unggahan (`/opt/ujian/data/uploads`) ke luar VPS belum diotomatisasi. Ini rencana #13 di `docs/PEMBAGIAN-TUGAS.md`. Sampai itu siap, backup manual bisa memakai `sudo -u postgres pg_dump -Fc ujian > ujian-<tanggal>.dump`, lalu salin dump dan folder unggahan ke tempat lain.
- **Halaman kesehatan sistem** (status penjadwal, jumlah siswa online, ukuran database) belum ada. Ini rencana #14 di `docs/PEMBAGIAN-TUGAS.md`. Sementara, pantau dengan `systemctl status` dan `journalctl`.
