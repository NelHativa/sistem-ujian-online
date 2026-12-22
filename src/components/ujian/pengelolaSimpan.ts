'use client';

import { jamServerSekarang, sinkronJam } from '@/lib/jamServer';
import { JEDA_DETAK, JEDA_DETAK_PERTAMA, jedaAcak, ulangiDenganJeda } from '@/lib/jeda';
import { bolehUbahJawaban, type FaseSesi } from '@/lib/waktu';
import type { IsiJawaban } from './tipe';

export type StatusSimpan = 'tersimpan' | 'menyimpan' | 'offline' | 'terkunci';

type Entri = { isi: IsiJawaban; ragu: boolean; v: number };
/** `t` = jam kejadian menurut jam server yang disinkronkan (ms), dipakai server menghitung kunci (Jo #4). */
type Peristiwa = { kode: string; data: Record<string, unknown>; t: number };

/**
 * Hasil satu usaha kumpul (Saran #4). `antre`: belum tersambung, kumpul disimpan di perangkat dan dicoba lagi.
 * `tuntas`: server menolak kumpul karena sudah di luar masa kumpul; antrean kumpul dibuang dan keadaan disinkron ulang.
 */
export type HasilKumpul =
  | { hasil: 'selesai'; jamKumpul: string }
  | { hasil: 'antre' }
  | { hasil: 'tuntas' }
  | { hasil: 'login' }
  | { hasil: 'galat'; pesan: string };

type Callback = {
  /** Setiap hasil kumpul, termasuk percobaan ulang di latar setelah layar soal sudah ditutup (Saran #4). */
  kumpul: (h: HasilKumpul) => void;
  status: (s: StatusSimpan) => void;
  pelanggaran: (n: number) => void;
  /**
   * Akhir kunci layar pelanggaran menurut server (ISO, atau null bila tidak terkunci) (Jo #4).
   * `final` bernilai false bila masih ada peristiwa yang belum terkirim, sehingga nilai ini bisa berubah lagi.
   */
  kunci: (terkunciSampai: string | null, final: boolean) => void;
  loginHabis: () => void;
  sudahKumpul: (jamKumpul: string) => void;
  detak: (d: { fase: string; waktu: { mulai: string; selesai: string; batasEdit: string; batasKumpul: string } }) => void;
};

/**
 * Pengelola simpan otomatis (UJI-09/10/11):
 * - setiap perubahan jawaban masuk antrean yang juga disalin ke penyimpanan browser,
 * - antrean dikirim ke server; bila gagal (offline) dicoba ulang otomatis,
 * - peristiwa anti-kecurangan ikut diantrekan agar tidak hilang saat koneksi putus,
 * - heartbeat menyinkronkan jam server dan mendeteksi paksa kumpul.
 */
export class PengelolaSimpan {
  private antrean: Record<string, Entri> = {};
  private peristiwa: Peristiwa[] = [];
  private versi = 0;
  private sedang = false;
  private ulang = false;
  private timerDebounce: ReturnType<typeof setTimeout> | null = null;
  private timerCoba: ReturnType<typeof setTimeout> | null = null;
  /** Penghenti rantai detak berkala (`ulangiDenganJeda`), null bila belum/tidak berjalan. */
  private hentikanDetak: (() => void) | null = null;
  private timerKunci: ReturnType<typeof setTimeout> | null = null;
  /** Akhir kunci layar pelanggaran (jam server, ms) dari respons server terakhir (Jo #4). */
  private kunciSampai: number | null = null;
  private offlineSejak: number | null = null;
  /** Permintaan kumpul yang belum berhasil dikirim (Saran #4). Ikut disimpan di penyimpanan browser agar bertahan setelah reload. */
  private kumpulTertunda: { otomatis: boolean } | null = null;
  private kumpulSedang = false;
  private timerKumpul: ReturnType<typeof setTimeout> | null = null;
  /** Server menolak jawaban karena waktu (409). Bisa dibuka lagi bila admin memperpanjang jam selesai (Raka #10), kecuali `sudahKumpul`. */
  private terkunci = false;
  /** Siswa sudah mengumpulkan: kunci permanen, antrean dibuang. */
  private sudahKumpul = false;
  private mati = false;
  private kunciLokal: string;

  constructor(
    private sesiId: number,
    pesertaId: number,
    private cb: Callback,
  ) {
    this.kunciLokal = `ujian-antrean-${pesertaId}`;
    try {
      const raw = localStorage.getItem(this.kunciLokal);
      if (raw) {
        const j = JSON.parse(raw);
        this.antrean = j.antrean ?? {};
        this.peristiwa = j.peristiwa ?? [];
        this.offlineSejak = j.offlineSejak ?? null;
        if (typeof j.kumpul?.otomatis === 'boolean') this.kumpulTertunda = { otomatis: j.kumpul.otomatis };
      }
    } catch {
      /* abaikan */
    }
    this.versi = Date.now();
  }

  /** Jawaban yang belum terkirim (dipakai untuk memulihkan tampilan setelah reload). */
  tertunda() {
    return Object.fromEntries(Object.entries(this.antrean).map(([k, v]) => [k, { isi: v.isi, ragu: v.ragu }]));
  }

  mulai() {
    // Aman dipanggil dua kali: rantai detak dan pendengar lama dilepas dulu, jadi tidak ada timer ganda.
    if (this.mati) return;
    this.lepasDetakDanPendengar();
    // Detak pertama ditunda acak 0–10 detik, lalu tiap 9–11 detik (acak per siklus), supaya perangkat yang membuka soal
    // bersamaan di jam mulai tidak berdetak serentak sepanjang ujian. Detak tidak ditunggu (`void`), sama seperti
    // setInterval sebelumnya, agar satu fetch yang menggantung tidak menghentikan detak berikutnya.
    this.hentikanDetak = ulangiDenganJeda(
      () => void this.detak(),
      (ke) => jedaAcak(ke === 0 ? JEDA_DETAK_PERTAMA : JEDA_DETAK),
    );
    window.addEventListener('online', this.saatOnline);
    window.addEventListener('offline', this.saatOffline);
    if (!navigator.onLine) this.saatOffline();
    // Antrean jawaban/peristiwa sisa offline tetap dikirim langsung; hanya detak yang ditunda.
    this.kirim();
  }

  private lepasDetakDanPendengar() {
    this.hentikanDetak?.();
    this.hentikanDetak = null;
    window.removeEventListener('online', this.saatOnline);
    window.removeEventListener('offline', this.saatOffline);
  }

  hentikan() {
    this.mati = true;
    this.lepasDetakDanPendengar();
    if (this.timerDebounce) clearTimeout(this.timerDebounce);
    // Saran #4: kumpul yang tertunda tetap dicoba ulang walau layar sudah pindah ke halaman SELESAI, jadi timer pengiriman
    // jawaban dibiarkan jalan untuk itu. Detak dan pendengar tetap dilepas.
    if (this.kumpulTertunda) return;
    if (this.timerCoba) clearTimeout(this.timerCoba);
    if (this.timerKunci) clearTimeout(this.timerKunci);
  }

  private saatOnline = () => this.kirim();
  private saatOffline = () => {
    if (this.offlineSejak == null) this.offlineSejak = Date.now();
    this.simpanLokal();
    this.cb.status('offline');
  };

  ubah(soalId: number, isi: IsiJawaban, ragu: boolean, segera: boolean) {
    if (this.sudahKumpul) return;
    // Selama ditolak karena waktu, ketikan tetap disimpan di perangkat dan baru dikirim bila jam selesai diperpanjang (Raka #10).
    this.antrean[String(soalId)] = { isi, ragu, v: ++this.versi };
    this.simpanLokal();
    if (this.terkunci) return;
    if (this.offlineSejak == null) this.cb.status('menyimpan');
    if (this.timerDebounce) clearTimeout(this.timerDebounce);
    if (segera) this.kirim();
    else this.timerDebounce = setTimeout(() => this.kirim(), 2000);
  }

  catat(kode: string, data: Record<string, unknown> = {}) {
    this.peristiwa.push({ kode, data, t: jamServerSekarang() });
    this.simpanLokal();
    this.kirim();
  }

  /** Jawaban sudah final di server: sisa antrean (mis. ketikan setelah batas edit) tidak akan pernah diterima, jadi dibuang dari perangkat. */
  tandaiSudahKumpul() {
    this.sudahKumpul = this.terkunci = true;
    this.antrean = {};
    this.kumpulTertunda = null;
    this.simpanLokal();
  }

  adaTertunda() {
    return Object.keys(this.antrean).length > 0 || this.peristiwa.length > 0;
  }

  /** Ada kumpul yang belum terkirim ke server (offline, atau sisa sesi sebelumnya yang belum sempat dikirim). */
  adaKumpulTertunda() {
    return this.kumpulTertunda != null;
  }

  /**
   * Saran #4: minta kumpul. Jawaban di antrean dikirim lebih dulu, baru kumpul. Bila belum tersambung, permintaan disimpan
   * di perangkat dan dicoba ulang. Hasilnya dikirim lewat `cb.kumpul`. Permintaan pertama yang menentukan `otomatis`.
   */
  kumpul(otomatis: boolean) {
    if (this.sudahKumpul) return;
    if (!this.kumpulTertunda) {
      this.kumpulTertunda = { otomatis };
      this.simpanLokal();
    }
    void this.lanjutKumpul();
  }

  /**
   * Kumpul dikirim hanya setelah antrean jawaban kosong, atau bila jawaban sudah tidak bisa dikirim lagi (terkunci).
   * Bila jawaban masih tertahan, pengiriman jawaban dipanggil lalu `kirim()` memanggil ini lagi begitu berhasil.
   */
  private async lanjutKumpul() {
    if (!this.kumpulTertunda || this.kumpulSedang) return;
    if (this.adaJawabanTertunda() && !this.terkunci) {
      void this.kirim();
      return;
    }
    this.kumpulSedang = true;
    let h: HasilKumpul;
    try {
      h = await this.kirimKumpul();
    } finally {
      this.kumpulSedang = false;
    }
    if (h.hasil === 'antre') {
      this.jadwalKumpulUlang();
    } else if (h.hasil === 'selesai') {
      this.tandaiSudahKumpul();
    } else if (h.hasil !== 'login') {
      // `tuntas` dan `galat` tidak diulang: server sudah memutuskan atau permintaannya tidak sah.
      this.kumpulTertunda = null;
      this.simpanLokal();
    }
    this.cb.kumpul(h);
  }

  private async kirimKumpul(): Promise<HasilKumpul> {
    const otomatis = this.kumpulTertunda?.otomatis ?? false;
    try {
      const r = await this.panggil(`/api/ujian/${this.sesiId}/kumpul`, 'POST', { otomatis });
      const j = await r.json().catch(() => ({}));
      // Kumpul yang sudah tercatat di server dijawab 200 dengan jam yang sama (P3-10); 409 berarti server menolak sekarang.
      if (r.status === 409) return { hasil: 'tuntas' };
      if (r.status >= 500) return { hasil: 'antre' };
      if (!r.ok) return { hasil: 'galat', pesan: j.pesan ?? 'Gagal mengumpulkan. Coba lagi.' };
      return { hasil: 'selesai', jamKumpul: j.jamKumpul };
    } catch (e) {
      if (e instanceof GagalTetap) return { hasil: 'login' };
      if (this.offlineSejak == null) this.offlineSejak = Date.now();
      this.simpanLokal();
      this.cb.status('offline');
      return { hasil: 'antre' };
    }
  }

  private jadwalKumpulUlang() {
    if (this.timerKumpul) clearTimeout(this.timerKumpul);
    this.timerKumpul = setTimeout(() => {
      this.timerKumpul = null;
      void this.lanjutKumpul();
    }, 3000);
  }

  /** Ada jawaban yang belum terkirim (antrean jawaban, bukan peristiwa). */
  private adaJawabanTertunda() {
    return Object.keys(this.antrean).length > 0;
  }

  private simpanLokal() {
    try {
      localStorage.setItem(
        this.kunciLokal,
        JSON.stringify({ antrean: this.antrean, peristiwa: this.peristiwa, offlineSejak: this.offlineSejak, kumpul: this.kumpulTertunda }),
      );
    } catch {
      /* penyimpanan penuh / diblokir */
    }
  }

  private async panggil(url: string, method: string, body: unknown) {
    const r = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
      cache: 'no-store',
    });
    if (r.status === 401) {
      this.cb.loginHabis();
      throw new GagalTetap();
    }
    this.tersambung();
    return r;
  }

  /** Server bisa dihubungi lagi. Peristiwa koneksi tidak lagi dicatat di log (Jo #5). */
  private tersambung() {
    if (this.offlineSejak == null) return;
    this.offlineSejak = null;
    this.simpanLokal();
  }

  /** Simpan akhir kunci dari server dan teruskan ke layar (Jo #4). */
  private aturKunci(iso: unknown, final: boolean) {
    const t = typeof iso === 'string' ? Date.parse(iso) : NaN;
    this.kunciSampai = Number.isFinite(t) ? t : null;
    this.cb.kunci(this.kunciSampai == null ? null : new Date(this.kunciSampai).toISOString(), final);
  }

  /** Jawaban ditahan selama layar terkunci; kirim ulang otomatis begitu kunci berakhir. */
  private jadwalkanSetelahKunci() {
    if (this.timerKunci) clearTimeout(this.timerKunci);
    const sisa = (this.kunciSampai ?? 0) - jamServerSekarang();
    this.timerKunci = setTimeout(() => {
      this.timerKunci = null;
      this.kirim();
    }, Math.max(0, sisa) + 500);
  }

  private sedangDikunci() {
    return this.kunciSampai != null && this.kunciSampai > jamServerSekarang();
  }

  async kirim(): Promise<boolean> {
    if (this.mati && !this.kumpulTertunda) return false;
    if (this.sedang) {
      this.ulang = true;
      return false;
    }
    if (this.timerDebounce) {
      clearTimeout(this.timerDebounce);
      this.timerDebounce = null;
    }
    const base = `/api/ujian/${this.sesiId}`;
    this.sedang = true;
    let berhasil = true;
    try {
      while (this.peristiwa.length) {
        const ev = this.peristiwa[0];
        const r = await this.panggil(`${base}/peristiwa`, 'POST', { kode: ev.kode, data: ev.data, t: ev.t });
        if (!r.ok && r.status >= 500) throw new Error('server');
        const j = await r.json().catch(() => ({}));
        if (typeof j.pelanggaran === 'number') this.cb.pelanggaran(j.pelanggaran);
        this.peristiwa.shift();
        this.simpanLokal();
        if ('terkunciSampai' in j) this.aturKunci(j.terkunciSampai, this.peristiwa.length === 0);
      }
      const entri = Object.entries(this.antrean);
      if (entri.length && !this.terkunci && this.sedangDikunci()) {
        // Jo #4: jangan membebani server dengan jawaban yang pasti ditolak 423; antrean tetap disimpan.
        this.jadwalkanSetelahKunci();
      } else if (entri.length && !this.terkunci) {
        this.cb.status('menyimpan');
        const items = entri.map(([soalId, v]) => ({ soalId: Number(soalId), isi: v.isi, ragu: v.ragu }));
        const r = await this.panggil(`${base}/jawaban`, 'PUT', { items });
        const j = await r.json().catch(() => ({}));
        if (r.status === 409) {
          this.terkunci = true;
          this.cb.status('terkunci');
          if (j.kode === 'SUDAH_KUMPUL') {
            this.sudahKumpul = true;
            this.antrean = {};
            this.simpanLokal();
          }
          // Ambil fase dan jadwal terbaru: layar langsung mengikuti, dan jam yang sudah diperpanjang admin membuka kunci lagi.
          void this.detak();
          // Saran #4: jawaban tidak bisa dikirim lagi, jadi kumpul yang tertunda boleh dikirim sekarang.
          if (this.kumpulTertunda) void this.lanjutKumpul();
          return false;
        }
        if (r.status === 423) {
          // Layar terkunci karena pelanggaran (Jo #4): bukan offline dan bukan kunci permanen. Antrean tetap disimpan.
          if (j.serverNow) sinkronJam(j.serverNow);
          this.aturKunci(j.terkunciSampai, this.peristiwa.length === 0);
          this.jadwalkanSetelahKunci();
          return false;
        }
        if (!r.ok) throw new Error('server');
        if (j.serverNow) sinkronJam(j.serverNow);
        for (const [id, v] of entri) if (this.antrean[id]?.v === v.v) delete this.antrean[id];
        this.simpanLokal();
      }
      if (!this.terkunci) this.cb.status(Object.keys(this.antrean).length ? 'menyimpan' : 'tersimpan');
    } catch (e) {
      berhasil = false;
      if (!(e instanceof GagalTetap)) {
        if (this.offlineSejak == null) this.offlineSejak = Date.now();
        this.simpanLokal();
        this.cb.status('offline');
        if (this.timerCoba) clearTimeout(this.timerCoba);
        this.timerCoba = setTimeout(() => this.kirim(), 3000);
      }
    } finally {
      this.sedang = false;
      if (this.ulang) {
        this.ulang = false;
        setTimeout(() => this.kirim(), 0);
      }
    }
    // Saran #4: jawaban sudah terkirim (atau tidak bisa dikirim lagi), kumpul yang tertunda sekarang boleh jalan.
    // Bila jawaban masih tertahan, `lanjutKumpul()` sendiri yang memanggil `kirim()`, jadi tidak ada putaran tanpa jeda.
    if (berhasil && this.kumpulTertunda && (this.terkunci || !this.adaJawabanTertunda())) void this.lanjutKumpul();
    return berhasil;
  }

  async detak() {
    if (this.mati) return;
    try {
      const t0 = performance.now();
      const r = await fetch(`/api/ujian/${this.sesiId}/detak`, { method: 'POST', cache: 'no-store' });
      const rtt = performance.now() - t0;
      if (r.status === 401) return this.cb.loginHabis();
      if (!r.ok) throw new Error('server');
      const j = await r.json();
      const sempatOffline = this.offlineSejak != null;
      this.tersambung();
      sinkronJam(j.serverNow, rtt);
      this.cb.pelanggaran(j.pelanggaran);
      this.cb.detak({ fase: j.fase, waktu: j.waktu });
      if (j.jamKumpul) {
        this.tandaiSudahKumpul();
        this.cb.sudahKumpul(j.jamKumpul);
      } else if (this.terkunci && !this.sudahKumpul && j.langkah === 'KERJAKAN' && bolehUbahJawaban(j.fase as FaseSesi)) {
        // Raka #10: jam selesai diperpanjang admin; jawaban yang tertahan dikirim lagi.
        this.terkunci = false;
        this.cb.status(this.adaTertunda() ? 'menyimpan' : 'tersimpan');
      }
      if (sempatOffline || this.adaTertunda()) this.kirim();
    } catch {
      if (this.offlineSejak == null) {
        this.offlineSejak = Date.now();
        this.simpanLokal();
      }
      this.cb.status('offline');
      if (this.timerCoba) clearTimeout(this.timerCoba);
      this.timerCoba = setTimeout(() => this.kirim(), 3000);
    }
  }
}

class GagalTetap extends Error {}
