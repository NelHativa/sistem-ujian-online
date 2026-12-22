'use client';

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Flag,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize,
  Send,
  ShieldAlert,
  Timer,
  X,
  CheckCircle2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Modal } from '@/components/Modal';
import { batasHitungMundur, bisaUbahJawaban, gabungTertunda, jedaDetakDitutup, keadaanLayar, pesanJamDiubah, samaWaktu, type TingkatTimer, type WaktuUjian } from '@/lib/faseUjian';
import { jedaAcak } from '@/lib/jeda';
import { masihDalamJendela, putuskanSembunyi, putuskanTunda, TENGGANG_GESER_MS, tepiGeser } from '@/lib/geserKembali';
import { formatSisa, jamServerSekarang, jamTerakhir, langgananJam } from '@/lib/jamServer';
import { hitungTerkunciSampai, pelanggaranBerat, perpanjangKunci, sedangTerkunci } from '@/lib/kunciLayar';
import { harusKumpulOtomatis, harusMajuPaksa, JEDA_KUMPUL_OTOMATIS } from '@/lib/kumpulOtomatis';
import { menitTunggu } from '@/lib/satuanWaktu';
import { bunyikanSirine, pastikanAudioAktif } from '@/lib/sirine';
import { KontrolTampilan, useTampilanUjian } from './KontrolTampilan';
import { HasilKumpul, PengelolaSimpan, StatusSimpan } from './pengelolaSimpan';
import { INTERVAL_JAM_MS, SisaWaktu, useJamServer } from './SisaWaktu';
import { TampilanSoal } from './TampilanSoal';
import { IsiJawaban, JawabanSiswa, SoalSiswa, terjawab } from './tipe';
import { Watermark } from './Watermark';

export type Identitas = {
  nama: string;
  nis: string;
  nisn: string | null;
  noUrut: number;
  kelas: string;
  mapel: string;
  jenisUjian: string;
  tipeSesi: string;
};
type Waktu = WaktuUjian;

type Props = {
  sesiId: number;
  pesertaId: number;
  identitas: Identitas;
  waktuAwal: Waktu;
  soal: SoalSiswa[];
  jawabanAwal: Record<string, JawabanSiswa>;
  pelanggaranAwal: number;
  /** Akhir kunci layar pelanggaran dari server (ISO), agar kunci tetap tampil setelah reload (Jo #4). */
  terkunciSampaiAwal: string | null;
  /** Sakelar Pengaturan: bunyikan sirine di HP pada pelanggaran ke-3 dst. (Jo #7). */
  suaraSirine: boolean;
  /** `null` bila kumpul masih tertahan di perangkat (offline, Saran #4): halaman SELESAI memberi tahu bahwa jawaban akan dikirim. */
  onSelesai: (jamKumpul: string | null) => void;
  onLoginHabis: () => void;
  /** Ambil ulang state ujian dari server (dipakai bila konfirmasi kumpul otomatis tak kunjung datang). */
  onMuatUlang: () => void;
};

/** Lama menunggu konfirmasi kumpul otomatis sebelum menampilkan jalan keluar di layar "Waktu berakhir". */
const BATAS_TUNGGU_DITUTUP_MS = 20_000;
/** Satu tekan PrintScreen memicu keydown dan keyup; pemicu dalam jendela ini dihitung satu kejadian. */
const JEDA_DEDUP_TANGKAP_MS = 1_000;

/** Warna timer header per tingkat (P3-52: tingkatnya dihitung di `tingkatTimer()`, kelasnya tetap sama). */
const WARNA_TIMER: Record<TingkatTimer, string> = {
  KRITIS: 'bg-rose-600 text-white',
  WASPADA: 'bg-amber-400 text-slate-900',
  NORMAL: 'bg-navy text-white',
};

const iOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);

export function LayarUjian(p: Props) {
  const [waktu, setWaktuState] = useState(p.waktuAwal);
  const waktuRef = useRef(waktu);
  const [idx, setIdx] = useState(0);
  const [jawaban, setJawaban] = useState<Record<string, JawabanSiswa>>(p.jawabanAwal);
  const [status, setStatus] = useState<StatusSimpan>('tersimpan');
  const [panelBuka, setPanelBuka] = useState(false);
  const [konfirmasiKumpul, setKonfirmasiKumpul] = useState(false);
  const [mengumpulkan, setMengumpulkan] = useState(false);
  const [galatKumpul, setGalatKumpul] = useState<string | null>(null);
  /** Saran #4: kumpul otomatis sudah dimulai di layar ini (sekali saja). */
  const autoDiminta = useRef(false);
  /** Saran #4: halaman SELESAI sudah ditampilkan karena kumpul tertahan (offline). */
  const antreRef = useRef(false);
  const [fokus, setFokus] = useState(true);
  /** Akhir kunci layar pelanggaran dalam jam server (ms) (Jo #4). */
  const [kunciSampai, setKunciSampaiState] = useState<number | null>(() => (p.terkunciSampaiAwal ? Date.parse(p.terkunciSampaiAwal) : null));
  const kunciSampaiRef = useRef(kunciSampai);
  // P3-52: LayarUjian tidak lagi menyimpan jam sebagai state. Yang disimpan hanya turunan primitif yang jarang berubah
  // (fase, terkunci, tingkat warna timer), sehingga setState dengan nilai sama tidak memicu render ulang.
  const [keadaanAwal] = useState(() => keadaanLayar(p.waktuAwal, kunciSampai, jamServerSekarang()));
  const [fase, setFase] = useState(keadaanAwal.fase);
  const [terkunci, setTerkunci] = useState(keadaanAwal.terkunci);
  const [tingkat, setTingkat] = useState(keadaanAwal.tingkat);
  const suaraSirineRef = useRef(p.suaraSirine);
  suaraSirineRef.current = p.suaraSirine;
  const [tutupLayar, setTutupLayar] = useState(false);
  const [bukanLayarPenuh, setBukanLayarPenuh] = useState(false);
  const pengelola = useRef<PengelolaSimpan | null>(null);
  const pelanggaran = useRef(p.pelanggaranAwal);
  /** Salinan `pelanggaran.current` untuk ditampilkan di lapisan kunci (P3-52: tidak lagi ikut render tiap 250 ms). */
  const [jumlahPelanggaran, setJumlahPelanggaran] = useState(p.pelanggaranAwal);
  const keluarSejak = useRef<number | null>(null);
  const selesaiRef = useRef(false);
  const timerTutupLayar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tangkapTerakhir = useRef(0);
  const [tungguLama, setTungguLama] = useState(false);
  /** Pemberitahuan bila admin mengubah jam selesai selagi siswa mengerjakan (Raka #10). */
  const [jamDiubah, setJamDiubah] = useState<string | null>(null);
  /** Jumlah jawaban di perangkat yang belum tersimpan karena waktu menjawab sudah habis saat halaman dibuka ulang (tidak ditampilkan sebagai jawaban). */
  const [tertahan, setTertahan] = useState(0);
  const [offline, setOffline] = useState(false);
  const tampilan = useTampilanUjian();

  // Setelah waktu ditutup tidak ada yang bisa dijawab lagi; lapisan kunci tidak boleh menutupi layar "Waktu berakhir"
  // (lihat `terkunciDiFase()`).
  const bisaUbah = bisaUbahJawaban(fase, terkunci);

  /** P3-52: hitung ulang turunan jam dari ref (tanpa nilai basi) dan simpan hanya bila berubah. */
  const perbaruiKeadaan = useCallback((now: number = jamServerSekarang()) => {
    const k = keadaanLayar(waktuRef.current, kunciSampaiRef.current, now);
    setFase(k.fase);
    setTerkunci(k.terkunci);
    setTingkat(k.tingkat);
  }, []);
  /** Keadaan saat ini untuk handler event, dibaca langsung dari jam server (P3-52). */
  const keadaanSekarang = useCallback(() => keadaanLayar(waktuRef.current, kunciSampaiRef.current, jamServerSekarang()), []);

  const setKunciSampai = useCallback(
    (t: number | null) => {
      kunciSampaiRef.current = t;
      setKunciSampaiState(t);
      // Kunci baru langsung menutup layar tanpa menunggu tik jam berikutnya.
      perbaruiKeadaan();
    },
    [perbaruiKeadaan],
  );
  const setWaktu = useCallback(
    (w: Waktu) => {
      // Detak berkala membawa jadwal yang biasanya sama; jangan merender ulang bila tidak berubah (P3-52).
      if (samaWaktu(waktuRef.current, w)) return;
      const pesan = pesanJamDiubah(waktuRef.current, w);
      if (pesan) setJamDiubah(pesan);
      waktuRef.current = w;
      setWaktuState(w);
      perbaruiKeadaan();
    },
    [perbaruiKeadaan],
  );
  const setPelanggaran = useCallback((n: number) => {
    pelanggaran.current = n;
    setJumlahPelanggaran(n);
  }, []);

  const selesai = useCallback(
    (jamKumpul: string) => {
      if (selesaiRef.current) return;
      selesaiRef.current = true;
      pengelola.current?.tandaiSudahKumpul();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
      p.onSelesai(jamKumpul);
    },
    [p],
  );

  // ---------- Pengelola simpan otomatis & heartbeat ----------
  // Selalu memanggil penanganan kumpul versi terbaru, termasuk percobaan ulang di latar setelah layar ini dilepas (Saran #4).
  const tanganiKumpulRef = useRef<(h: HasilKumpul) => void>(() => undefined);
  useEffect(() => {
    const m = new PengelolaSimpan(p.sesiId, p.pesertaId, {
      kumpul: (h) => tanganiKumpulRef.current(h),
      status: setStatus,
      pelanggaran: (n) => setPelanggaran(Math.max(pelanggaran.current, n)),
      kunci: (iso, final) => {
        const dariServer = iso ? Date.parse(iso) : null;
        // Selama siswa masih di luar halaman atau peristiwa berikutnya belum terkirim, kunci optimistis jangan diperpendek.
        if (final && keluarSejak.current == null) setKunciSampai(dariServer);
        else setKunciSampai(Math.max(kunciSampaiRef.current ?? 0, dariServer ?? 0) || null);
      },
      loginHabis: p.onLoginHabis,
      sudahKumpul: selesai,
      detak: (d) => setWaktu(d.waktu),
    });
    pengelola.current = m;
    const awal = gabungTertunda({}, m.tertunda(), keadaanSekarang().fase);
    if (awal.tertahan) setTertahan(awal.tertahan);
    else if (Object.keys(awal.jawaban).length) setJawaban((j) => ({ ...j, ...awal.jawaban }));
    // Saran #4: kumpul tertunda dari sesi sebelumnya (mis. offline lalu reload) atau waktu edit sudah habis: layar tidak boleh
    // menampilkan soal yang masih bisa diedit, jadi langsung ditutup dengan "Mengumpulkan jawaban…".
    if (harusMajuPaksa(keadaanSekarang().fase, m.adaKumpulTertunda())) setMengumpulkan(true);
    m.mulai();
    return () => m.hentikan();
  }, [p.sesiId, p.pesertaId]);

  // ---------- Jam ----------
  // P3-52: tik bersama dengan hitung mundur di <SisaWaktu>. LayarUjian hanya dirender ulang bila fase, status kunci,
  // atau tingkat warna timer berubah; angka hitung mundur dirender ulang sendiri oleh komponen kecilnya.
  useEffect(() => langgananJam(INTERVAL_JAM_MS, () => perbaruiKeadaan(jamTerakhir(INTERVAL_JAM_MS))), [perbaruiKeadaan]);

  // Saat waktu ditutup: server memaksa kumpul; tunggu konfirmasinya.
  // Overlay "Waktu berakhir" tidak boleh menetap tanpa jalan keluar: setelah BATAS_TUNGGU_DITUTUP_MS
  // tampilkan status koneksi dan tombol untuk mengambil ulang state dari server.
  useEffect(() => {
    if (fase !== 'DITUTUP') return;
    // Tutup overlay lain agar layar tidak bertumpuk gelap.
    setKonfirmasiKumpul(false);
    setPanelBuka(false);
    // P3-52: detak pertama langsung, lalu jeda bertahap 2 s, 4 s, 8 s (tetap 8 s) + jitter, agar ratusan perangkat
    // yang ditutup bersamaan tidak membanjiri server.
    let percobaan = 0;
    let timerDetak: ReturnType<typeof setTimeout> | null = null;
    const jadwalkan = () => {
      percobaan += 1;
      timerDetak = setTimeout(() => {
        pengelola.current?.detak();
        jadwalkan();
      }, jedaDetakDitutup(percobaan));
    };
    pengelola.current?.detak();
    jadwalkan();
    const tunggu = setTimeout(() => setTungguLama(true), BATAS_TUNGGU_DITUTUP_MS);
    return () => {
      if (timerDetak) clearTimeout(timerDetak);
      clearTimeout(tunggu);
      // Fase bisa keluar dari DITUTUP bila admin memperpanjang jam selesai sebelum sesi ditutup server (Raka #10).
      setTungguLama(false);
    };
  }, [fase]);

  useEffect(() => {
    const perbarui = () => setOffline(!navigator.onLine);
    perbarui();
    window.addEventListener('online', perbarui);
    window.addEventListener('offline', perbarui);
    return () => {
      window.removeEventListener('online', perbarui);
      window.removeEventListener('offline', perbarui);
    };
  }, []);

  // ---------- Anti-kecurangan ----------
  const catat = useCallback((kode: string, data: Record<string, unknown> = {}) => pengelola.current?.catat(kode, data), []);

  useEffect(() => {
    document.body.classList.add('ujian-aktif');
    const blokir = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (e.type === 'selectstart' && t?.tagName === 'TEXTAREA') return;
      e.preventDefault();
    };
    const evs = ['contextmenu', 'copy', 'cut', 'paste', 'dragstart', 'selectstart', 'drop'];
    evs.forEach((ev) => document.addEventListener(ev, blokir));

    const tangkapLayar = () => {
      // Satu timer saja: tiap pemicu baru memperpanjang layar hitam 3 detik dari sekarang.
      setTutupLayar(true);
      if (timerTutupLayar.current) clearTimeout(timerTutupLayar.current);
      timerTutupLayar.current = setTimeout(() => setTutupLayar(false), 3000);
      // Jo #4/#5: PrintScreen bukan pelanggaran dan tidak dicatat; layar tetap ditutup sesaat (AMAN-04).
      // keydown + keyup PrintScreen = satu kejadian, cukup sekali mengosongkan clipboard.
      const t = performance.now();
      if (t - tangkapTerakhir.current < JEDA_DEDUP_TANGKAP_MS) return;
      tangkapTerakhir.current = t;
      navigator.clipboard?.writeText(' ').catch(() => undefined);
    };
    const tombol = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        tangkapLayar();
        return;
      }
      if (e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(k)) {
        e.preventDefault();
        tangkapLayar();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'p', 's', 'u', 'a'].includes(k)) {
        if (k === 'a' && (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
        e.preventDefault();
      }
      if (e.key === 'F12') e.preventDefault();
    };
    const tombolLepas = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') tangkapLayar();
    };
    window.addEventListener('keydown', tombol, true);
    window.addEventListener('keyup', tombolLepas, true);

    const masihTerkunci = () => sedangTerkunci(kunciSampaiRef.current, jamServerSekarang());
    // Keluar tab / aplikasi (AMAN-06..08): satu-satunya pelanggaran, dan setiap pelanggaran mengunci layar (Jo #4).
    // `sejak` = saat halaman benar-benar meninggalkan layar; kunci dihitung mundur dari saat itu (Saran #8).
    const keluar = (jenis: string, sejak = performance.now()) => {
      if (selesaiRef.current || keluarSejak.current != null) return;
      // Jo #4: pindah tab selama layar terkunci tidak dihitung dan tidak memperpanjang kunci.
      if (masihTerkunci()) return;
      keluarSejak.current = sejak;
      setPelanggaran(pelanggaran.current + 1);
      // Kunci dipasang sejak keluar agar halaman sudah tertutup merah saat siswa kembali; diperpanjang lagi di kembali().
      const jamKeluar = jamServerSekarang() - (performance.now() - sejak);
      setKunciSampai(hitungTerkunciSampai(pelanggaran.current, jamKeluar));
      catat('KELUAR_TAB', { jenis });
      if (suaraSirineRef.current && pelanggaranBerat(pelanggaran.current)) bunyikanSirine(10);
    };
    // Saran #8: sembunyi yang berasal dari gestur geser kembali di iPhone ditahan dulu. Bila halaman kembali sebelum
    // TENGGANG_GESER_MS habis, dianggap bukan pelanggaran; bila tetap pergi, dihitung dengan jam saat ia pergi.
    let tunda: { sejak: number; jenis: string; timer: ReturnType<typeof setTimeout> } | null = null;
    const jatuhTempoTunda = () => {
      const t = tunda;
      tunda = null;
      if (t) keluar(t.jenis, t.sejak);
    };
    const selesaikanTundaSaatKembali = () => {
      if (!tunda) return;
      const { sejak, jenis, timer } = tunda;
      tunda = null;
      clearTimeout(timer);
      if (putuskanTunda(performance.now() - sejak) === 'PELANGGARAN') keluar(jenis, sejak);
    };
    // Penanda gestur tepi (touch) dan popstate jebakan riwayat (lihat `mundurRiwayat`).
    const geser: { sedangTepi: boolean; akhirTepi: number | null; akhirPopstate: number | null } = {
      sedangTepi: false,
      akhirTepi: null,
      akhirPopstate: null,
    };
    const kembali = () => {
      setFokus(true);
      selesaikanTundaSaatKembali();
      if (keluarSejak.current == null) return;
      const durasiDetik = Math.round((performance.now() - keluarSejak.current) / 1000);
      keluarSejak.current = null;
      const n = pelanggaran.current;
      // Kunci optimistis dari hitungan lokal (penting saat offline); disesuaikan dengan server saat respons datang.
      setKunciSampai(perpanjangKunci(kunciSampaiRef.current, n, jamServerSekarang()));
      catat('KEMBALI_TAB', { durasiDetik });
      // Sirine hanya berbunyi di perangkat. `SIRINE_DIBUNYIKAN` tidak lagi dikirim: penanda sirine untuk Pantau
      // sudah diisi server saat pelanggaran berat di route peristiwa (Jo #7, P3-11).
      if (suaraSirineRef.current && pelanggaranBerat(n)) {
        pastikanAudioAktif();
        bunyikanSirine(10);
      }
    };
    // Saran #8: sembunyi biasa langsung dihitung; sembunyi saat gestur tepi atau popstate ditunda (lihat `tunda`).
    const sembunyi = (jenis: string) => {
      const sejak = performance.now();
      const geserTepi = geser.sedangTepi || masihDalamJendela(geser.akhirTepi, sejak);
      const dariPopstate = masihDalamJendela(geser.akhirPopstate, sejak);
      if (putuskanSembunyi({ geserTepi, dariPopstate }) === 'LANGSUNG') {
        keluar(jenis, sejak);
        return;
      }
      if (selesaiRef.current || keluarSejak.current != null || tunda) return;
      tunda = { sejak, jenis, timer: setTimeout(jatuhTempoTunda, TENGGANG_GESER_MS) };
    };
    const vis = () => {
      if (document.visibilityState === 'hidden') {
        setFokus(false);
        sembunyi('pindah tab/aplikasi');
      } else kembali();
    };
    const blur = () => {
      setFokus(false);
      sembunyi('fokus berpindah');
    };
    const focus = () => {
      if (document.visibilityState === 'visible') kembali();
    };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);

    // Saran #8: gestur geser kembali di iPhone. Catat sentuhan di tepi layar dan popstate dari jebakan riwayat.
    // Jebakan: halaman ujian dipasang lagi di entri riwayat yang sama, sehingga tombol/gestur kembali tidak
    // membawa siswa keluar dari layar ujian. `history.state` ikut disalin agar state internal Next.js tetap ada.
    const sentuhMulai = (e: TouchEvent) => {
      const x = e.touches[0]?.clientX;
      if (x != null && tepiGeser(x, window.innerWidth)) geser.sedangTepi = true;
    };
    const sentuhSelesai = () => {
      if (!geser.sedangTepi) return;
      geser.sedangTepi = false;
      geser.akhirTepi = performance.now();
    };
    const mundurRiwayat = () => {
      geser.akhirPopstate = performance.now();
      // Setelah kumpul, halaman boleh ditinggalkan; sebelumnya entri jebakan dipasang lagi.
      if (selesaiRef.current) return;
      window.history.pushState({ ...window.history.state, jebakUjian: true }, '', window.location.href);
    };
    window.history.pushState({ ...window.history.state, jebakUjian: true }, '', window.location.href);
    window.addEventListener('popstate', mundurRiwayat);
    window.addEventListener('touchstart', sentuhMulai, { passive: true });
    window.addEventListener('touchend', sentuhSelesai, { passive: true });
    window.addEventListener('touchcancel', sentuhSelesai, { passive: true });

    // Saran #8: cegah overscroll-back di Chrome/Android. Gestur tepi iOS tidak bisa dimatikan dari halaman web,
    // karena itu ada jebakan riwayat di atas.
    const overscrollAwal = [document.documentElement.style.overscrollBehaviorX, document.body.style.overscrollBehaviorX];
    document.documentElement.style.overscrollBehaviorX = 'none';
    document.body.style.overscrollBehaviorX = 'none';

    // Blur soal harus selalu bisa pulih: event `focus` tidak selalu terpicu (keluar layar penuh,
    // dialog izin browser, iOS). Pulihkan juga saat siswa menyentuh/mengetik di halaman, dan cek berkala.
    const pulihkanFokus = () => {
      if (document.visibilityState === 'visible' && document.hasFocus()) kembali();
    };
    const sentuh = () => {
      pastikanAudioAktif();
      pulihkanFokus();
    };
    window.addEventListener('pointerdown', sentuh);
    window.addEventListener('keydown', pulihkanFokus);
    const cekFokus = setInterval(pulihkanFokus, 1000);

    // Layar penuh (AMAN-05)
    const fsDidukung = !!document.fullscreenEnabled && !iOS();
    const fs = () => {
      const aktif = !!document.fullscreenElement;
      // Jo #4/#5: keluar layar penuh bukan pelanggaran dan tidak dicatat; siswa cukup diminta masuk layar penuh lagi.
      setBukanLayarPenuh(fsDidukung && !aktif);
    };
    setBukanLayarPenuh(fsDidukung && !document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);

    // Layar tetap menyala (AMAN-09)
    let kunci: { release: () => Promise<void> } | null = null;
    const kunciLayar = async () => {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
      // Jo #5: ketiadaan wake lock tidak lagi dicatat di log.
      if (!nav.wakeLock) return;
      try {
        kunci = await nav.wakeLock.request('screen');
      } catch {
        /* ditolak, mis. baterai hemat */
      }
    };
    kunciLayar();
    const visWake = () => document.visibilityState === 'visible' && kunciLayar();
    document.addEventListener('visibilitychange', visWake);

    return () => {
      document.body.classList.remove('ujian-aktif');
      evs.forEach((ev) => document.removeEventListener(ev, blokir));
      window.removeEventListener('keydown', tombol, true);
      window.removeEventListener('keyup', tombolLepas, true);
      document.removeEventListener('visibilitychange', vis);
      document.removeEventListener('visibilitychange', visWake);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      window.removeEventListener('popstate', mundurRiwayat);
      window.removeEventListener('touchstart', sentuhMulai);
      window.removeEventListener('touchend', sentuhSelesai);
      window.removeEventListener('touchcancel', sentuhSelesai);
      // Entri jebakan riwayat sengaja dibiarkan: menghapusnya lewat history.back() bisa berbenturan dengan navigasi Next.js.
      // Entri itu berisi URL yang sama, jadi tombol kembali hanya membuat halaman tetap di tempat.
      if (tunda) clearTimeout(tunda.timer);
      tunda = null;
      document.documentElement.style.overscrollBehaviorX = overscrollAwal[0];
      document.body.style.overscrollBehaviorX = overscrollAwal[1];
      window.removeEventListener('pointerdown', sentuh);
      window.removeEventListener('keydown', pulihkanFokus);
      clearInterval(cekFokus);
      if (timerTutupLayar.current) clearTimeout(timerTutupLayar.current);
      document.removeEventListener('fullscreenchange', fs);
      kunci?.release().catch(() => undefined);
    };
  }, [catat, setKunciSampai, setPelanggaran]);

  // Raka #10: jam selesai diperpanjang setelah halaman dibuka ulang; jawaban yang tertahan di perangkat ditampilkan lagi (dan dikirim oleh PengelolaSimpan).
  useEffect(() => {
    if (!bisaUbah || !tertahan) return;
    const tertunda = pengelola.current?.tertunda() ?? {};
    setJawaban((j) => ({ ...j, ...tertunda }));
    setTertahan(0);
  }, [bisaUbah, tertahan]);

  // Setelah kunci berakhir, kirim jawaban yang tertahan selama terkunci (Jo #4).
  const sempatTerkunci = useRef(terkunci);
  useEffect(() => {
    if (sempatTerkunci.current && !terkunci) pengelola.current?.kirim();
    sempatTerkunci.current = terkunci;
  }, [terkunci]);

  // ---------- Jawaban ----------
  const soal = p.soal[idx];
  const ubah = useCallback(
    (s: SoalSiswa, isi: IsiJawaban, segera: boolean) => {
      // P3-52: dibaca dari jam server saat ini, bukan dari render terakhir.
      const k = keadaanSekarang();
      if (!bisaUbahJawaban(k.fase, k.terkunci)) return;
      setJawaban((j) => {
        const ragu = j[s.id]?.ragu ?? false;
        pengelola.current?.ubah(s.id, isi, ragu, segera);
        return { ...j, [s.id]: { isi, ragu } };
      });
    },
    [keadaanSekarang],
  );
  const toggleRagu = () => {
    const k = keadaanSekarang();
    if (k.terkunci) return;
    const boleh = bisaUbahJawaban(k.fase, k.terkunci);
    setJawaban((j) => {
      const cur = j[soal.id] ?? { isi: null, ragu: false };
      const baru = { ...cur, ragu: !cur.ragu };
      if (boleh) pengelola.current?.ubah(soal.id, baru.isi, baru.ragu, true);
      return { ...j, [soal.id]: baru };
    });
  };
  const pindah = (i: number) => {
    pengelola.current?.kirim();
    setIdx(Math.min(Math.max(i, 0), p.soal.length - 1));
    setPanelBuka(false);
    window.scrollTo({ top: 0 });
  };

  const nomorBelum = useMemo(() => p.soal.filter((s) => !terjawab(s, jawaban[s.id])).map((s) => s.nomor), [p.soal, jawaban]);
  const belum = nomorBelum.length;
  const ragu = useMemo(() => p.soal.filter((s) => jawaban[s.id]?.ragu).length, [p.soal, jawaban]);

  // Saran #4: kumpul manual hanya bila semua soal sudah dijawab. Ragu-ragu tetap dihitung sudah dijawab bila isinya ada.
  // Aturan ini hanya di perangkat; server tidak menolak kumpul yang belum lengkap.
  const bukaKonfirmasi = () => {
    if (belum > 0 || mengumpulkan) return;
    setKonfirmasiKumpul(true);
  };

  /** Satu-satunya jalan kumpul di layar: manual (`otomatis` false) atau otomatis saat waktu edit habis. */
  const mintaKumpul = (otomatis: boolean) => {
    if (selesaiRef.current) return;
    setMengumpulkan(true);
    setGalatKumpul(null);
    pengelola.current?.kumpul(otomatis);
  };

  /** Kumpul tertahan karena offline: siswa dipindahkan ke halaman SELESAI, dan pengelola terus mencoba di latar (Saran #4). */
  const keSelesaiAntre = () => {
    if (antreRef.current) return;
    antreRef.current = true;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    p.onSelesai(null);
  };

  /** Hasil kumpul, dari respons langsung maupun percobaan ulang di latar (Saran #4). */
  const tanganiKumpul = (h: HasilKumpul) => {
    setMengumpulkan(false);
    if (h.hasil === 'selesai') return selesai(h.jamKumpul);
    if (h.hasil === 'antre') return keSelesaiAntre();
    // Server menolak kumpul karena sudah di luar masa kumpul: sinkron ulang keadaan dari server, jangan menebak sendiri.
    if (h.hasil === 'tuntas') return p.onMuatUlang();
    if (h.hasil === 'login') return p.onLoginHabis();
    setGalatKumpul(h.pesan);
    setKonfirmasiKumpul(true);
  };
  tanganiKumpulRef.current = tanganiKumpul;

  // Saran #4: begitu waktu edit habis, perangkat kumpul sendiri setelah jeda acak agar ratusan perangkat tidak bersamaan.
  useEffect(() => {
    if (!harusKumpulOtomatis(fase, selesaiRef.current, autoDiminta.current)) return;
    autoDiminta.current = true;
    setKonfirmasiKumpul(false);
    setMengumpulkan(true);
    setTimeout(() => mintaKumpul(true), jedaAcak(JEDA_KUMPUL_OTOMATIS));
    // `mintaKumpul` dibaca dari render ini saja: dipanggil sekali per fase, dan semua yang dipakainya lewat ref atau setState.
  }, [fase]);

  // Overlay "Mengumpulkan jawaban…" menutup soal selama kumpul berjalan otomatis atau tertunda (Saran #4).
  const menyerahkan = mengumpulkan && !konfirmasiKumpul;
  const keteranganBelum =
    belum > 0 ? (
      <p className="text-xs text-amber-800 dark:text-amber-200">
        Jawab semua soal dulu sebelum mengumpulkan. Belum dijawab: <span className="angka font-semibold">{nomorBelum.join(', ')}</span>.
      </p>
    ) : null;

  // ---------- Tampilan ----------
  const warnaTimer = WARNA_TIMER[tingkat];

  return (
    <div
      className={`mode-ujian flex min-h-dvh flex-col bg-slate-100 dark:bg-slate-950 dark:text-slate-100 ${tampilan.gelap ? 'ujian-gelap' : ''}`}
      style={{ '--skala-teks': tampilan.skala / 100 } as CSSProperties}
    >
      {/* Selama terkunci seluruh isi layar tidak bisa disentuh maupun difokus lewat keyboard (Jo #4). */}
      <div className="contents" inert={terkunci || menyerahkan}>
        {/* Identitas & waktu (UJI-01, UJI-04, UJI-08) */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2 sm:px-4">
            <div className="min-w-0 flex-1">
              <div className="truncate font-heading text-[15px] font-bold leading-tight">{p.identitas.nama}</div>
              <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                No. {p.identitas.noUrut} · {p.identitas.kelas} · <strong className="text-slate-800 dark:text-slate-200">{p.identitas.mapel}</strong>
                {p.identitas.tipeSesi === 'SUSULAN' && ' · Susulan'}
              </div>
            </div>
            <div className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-base font-semibold ${warnaTimer}`} aria-live="polite">
              <Timer className="h-4 w-4" />
              <span className="angka">
                <SisaWaktu sampai={batasHitungMundur(fase, waktu)} />
              </span>
            </div>
          </div>
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 pb-2 text-xs sm:px-4">
            <IndikatorSimpan status={status} />
            <span
              className={`lencana ${belum > 0 ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'}`}
            >{belum} soal belum dijawab</span>
            <button className="btn btn-kecil border border-slate-300 bg-white lg:hidden dark:border-slate-600 dark:bg-slate-800" onClick={() => setPanelBuka(true)}>
              <LayoutGrid className="h-4 w-4" /> Daftar soal
            </button>
          </div>
        </header>

        {jamDiubah && (
          <Pita warna="bg-sky-600 text-white" ikon={<Timer className="h-4 w-4" />}>
            {jamDiubah}{' '}
            <button className="ml-1 font-semibold underline" onClick={() => setJamDiubah(null)}>
              Tutup
            </button>
          </Pita>
        )}
        {tertahan > 0 && !bisaUbah && (
          <Pita warna="bg-slate-800 text-white" ikon={<CloudOff className="h-4 w-4" />}>
            {tertahan} jawaban di perangkat ini belum tersimpan karena waktu menjawab sudah habis, jadi tidak ditampilkan. Jawaban itu dikirim otomatis bila waktu ujian
            diperpanjang.
          </Pita>
        )}
        {fase === 'TOLERANSI_EDIT' && (
          <Pita warna="bg-amber-400 text-slate-900" ikon={<AlertTriangle className="h-4 w-4" />}>
            <strong>Waktu habis.</strong> Anda masih dapat menyelesaikan jawaban yang sedang diketik selama <SisaWaktu sampai={Date.parse(waktu.batasEdit)} />.
          </Pita>
        )}
        {fase === 'TOLERANSI_KUMPUL' && (
          <Pita warna="bg-rose-600 text-white" ikon={<Lock className="h-4 w-4" />}>
            <strong>Jawaban terkunci.</strong> Jawaban dikumpulkan otomatis oleh sistem. Batas akhir kumpul dalam <SisaWaktu sampai={Date.parse(waktu.batasKumpul)} />.
          </Pita>
        )}
        {status === 'offline' && (
          <Pita warna="bg-slate-800 text-white" ikon={<CloudOff className="h-4 w-4" />}>
            Koneksi terputus. Jawaban disimpan sementara di perangkat dan akan dikirim otomatis saat tersambung.
          </Pita>
        )}
        {bukanLayarPenuh && (
          <div className="bg-navy-light px-3 py-2 text-center text-sm text-navy dark:bg-navy-dark dark:text-navy-light">
            <button className="font-semibold underline underline-offset-2" onClick={() => document.documentElement.requestFullscreen().catch(() => undefined)}>
              <Maximize className="mr-1 inline h-4 w-4" /> Kembali ke layar penuh
            </button>
          </div>
        )}

        <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 p-3 sm:p-4 lg:grid-cols-[1fr_300px]">
          <section className="kartu relative overflow-hidden">
            <Watermark nama={p.identitas.nama} nis={p.identitas.nis} gelap={tampilan.gelap} />
            <div className={`relative p-4 transition-[filter] duration-150 sm:p-6 ${fokus ? '' : 'blur-xl'}`}>
              <TampilanSoal
                soal={soal}
                isi={jawaban[soal.id]?.isi ?? null}
                onUbah={(isi, segera) => ubah(soal, isi, segera)}
                terkunci={!bisaUbah}
                aksi={<KontrolTampilan t={tampilan} />}
              />
            </div>
            {belum > 0 && idx === p.soal.length - 1 && <div className="relative z-20 px-3 pt-3 sm:px-4">{keteranganBelum}</div>}
            <div className="relative z-20 flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-800/60">
              <button className="btn-garis" onClick={() => pindah(idx - 1)} disabled={idx === 0}>
                <ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">Sebelumnya</span>
              </button>
              <button
                className={`btn border-2 ${
                  jawaban[soal.id]?.ragu
                    ? 'border-amber-500 bg-amber-100 text-amber-900 dark:border-amber-400 dark:bg-amber-500/25 dark:text-amber-100'
                    : 'border-amber-300 bg-white text-amber-800 dark:border-amber-500/60 dark:bg-slate-900 dark:text-amber-300'
                }`}
                onClick={toggleRagu}
                aria-pressed={!!jawaban[soal.id]?.ragu}
              >
                <Flag className="h-4 w-4" /> Ragu-ragu
              </button>
              {idx < p.soal.length - 1 ? (
                <button className="btn-primer" onClick={() => pindah(idx + 1)}>
                  <span className="hidden sm:inline">Berikutnya</span> <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button className="btn-emas" onClick={bukaKonfirmasi} disabled={fase === 'DITUTUP' || belum > 0 || mengumpulkan} title={belum > 0 ? 'Jawab semua soal dulu' : undefined}>
                  <Send className="h-4 w-4" /> Kumpulkan
                </button>
              )}
            </div>
          </section>

          <aside className="hidden lg:block">
            <div className="kartu sticky top-[92px] p-4">
              <PanelNomor soal={p.soal} jawaban={jawaban} aktif={idx} onPilih={pindah} />
              <div className="mt-4 space-y-2">
                {keteranganBelum}
                <button className="btn-emas w-full" onClick={bukaKonfirmasi} disabled={fase === 'DITUTUP' || belum > 0 || mengumpulkan}>
                  <Send className="h-4 w-4" /> Kumpulkan
                </button>
              </div>
            </div>
          </aside>
        </main>

        {panelBuka && (
          <div className="fixed inset-0 z-50 flex items-end bg-slate-950/50 lg:hidden" onClick={() => setPanelBuka(false)}>
            <div className="w-full rounded-t-2xl bg-white p-4 pb-6 dark:bg-slate-900" onClick={(e) => e.stopPropagation()} data-masuk>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold">Daftar soal</h3>
                <button className="btn btn-kecil" onClick={() => setPanelBuka(false)} aria-label="Tutup">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <PanelNomor soal={p.soal} jawaban={jawaban} aktif={idx} onPilih={pindah} />
              <div className="mt-4 space-y-2">
                {keteranganBelum}
                <button
                  className="btn-emas w-full"
                  onClick={() => {
                    setPanelBuka(false);
                    bukaKonfirmasi();
                  }}
                  disabled={fase === 'DITUTUP' || belum > 0 || mengumpulkan}
                >
                  <Send className="h-4 w-4" /> Kumpulkan
                </button>
              </div>
            </div>
          </div>
        )}

        {konfirmasiKumpul && (
          <Modal label="Konfirmasi kumpul" onTutup={() => !mengumpulkan && setKonfirmasiKumpul(false)}>
            <h3 className="text-lg font-bold">Kumpulkan jawaban?</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Setelah dikumpulkan, jawaban tidak dapat diubah lagi.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div
                className={`rounded-xl p-3 ${belum ? 'bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'}`}
              >
                <div className="angka font-heading text-2xl font-bold">{belum}</div>
                <div className="text-xs">soal belum dijawab</div>
              </div>
              <div className={`rounded-xl p-3 ${ragu ? 'bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200' : 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                <div className="angka font-heading text-2xl font-bold">{ragu}</div>
                <div className="text-xs">soal ditandai ragu</div>
              </div>
            </div>
            {galatKumpul && <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">{galatKumpul}</p>}
            <div className="mt-5 flex gap-2">
              <button className="btn-garis flex-1" onClick={() => setKonfirmasiKumpul(false)} disabled={mengumpulkan}>
                Kembali
              </button>
              <button className="btn-emas flex-1" onClick={() => mintaKumpul(false)} disabled={mengumpulkan || belum > 0}>
                {mengumpulkan ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Ya, kumpulkan
              </button>
            </div>
          </Modal>
        )}

        {tutupLayar && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black p-6 text-center text-white">
            <div>
              <ShieldAlert className="mx-auto h-12 w-12 text-emas" />
              <p className="mt-3 font-heading text-xl font-bold">Tangkapan layar tidak diizinkan</p>
            </div>
          </div>
        )}

        {fase === 'DITUTUP' && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/80 p-6 text-center text-white">
            <div>
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-emas" />
              <p className="mt-3 font-heading text-xl font-bold">Waktu ujian telah berakhir</p>
              <p className="mt-1 text-sm text-slate-300">Sistem sedang mengumpulkan jawaban Anda secara otomatis…</p>
              {tungguLama && (
                <div className="mx-auto mt-5 max-w-sm rounded-xl bg-white/10 p-4 text-sm">
                  <p className="text-slate-200">
                    {offline
                      ? 'Perangkat sedang offline. Jawaban tetap tersimpan di perangkat dan akan dikirim saat koneksi pulih.'
                      : 'Konfirmasi dari server belum diterima. Jawaban yang sudah tersimpan tetap aman.'}
                  </p>
                  <button className="btn mt-3 w-full bg-white text-navy hover:bg-slate-100" onClick={p.onMuatUlang}>
                    Muat ulang status
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {menyerahkan && (
        <div className="fixed inset-0 z-[86] flex items-center justify-center bg-slate-100 p-6 text-center dark:bg-slate-950" role="status">
          <div>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-navy dark:text-emas" />
            <p className="mt-3 font-heading text-xl font-bold">Mengumpulkan jawaban…</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Mohon tunggu. Jangan tutup halaman ini.</p>
          </div>
        </div>
      )}

      {terkunci && kunciSampai != null && (
        <LapisanKunci sampai={kunciSampai} pelanggaran={jumlahPelanggaran} />
      )}
    </div>
  );
}

/**
 * Lapisan merah penuh selama layar dikunci karena pelanggaran (Jo #4). Berada di atas semua elemen,
 * termasuk header, modal, layar penutup tangkapan layar, dan tidak bisa ditutup siswa maupun pengawas.
 */
function LapisanKunci({ sampai, pelanggaran }: { sampai: number; pelanggaran: number }) {
  // P3-52: hanya lapisan ini yang dirender ulang tiap tik selama terkunci, bukan seluruh layar ujian.
  const sisaMs = sampai - useJamServer();
  const sisa = formatSisa(sisaMs).replace(/^0(\d:)/, '$1');
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-red-700 p-5 text-center text-white"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="judul-kunci"
      aria-describedby="isi-kunci"
    >
      <div className="w-full max-w-md">
        <Lock className="mx-auto h-14 w-14" aria-hidden />
        <h2 id="judul-kunci" className="mt-3 font-heading text-2xl font-bold sm:text-3xl">
          Layar dikunci
        </h2>
        <p id="isi-kunci" className="mt-3 text-base leading-relaxed text-red-50">
          Layar dikunci karena kamu keluar dari halaman ujian{pelanggaran > 0 ? ` (pelanggaran ke-${pelanggaran})` : ''}. Waktu ujian tetap berjalan.
        </p>
        <p className="mt-6 text-sm text-red-100">Kamu bisa melanjutkan dalam</p>
        {/* Dibacakan pembaca layar per menit saja agar tidak berisik tiap detik. */}
        <p className="angka mt-1 font-mono text-6xl font-bold tabular-nums" aria-hidden>
          {sisa}
        </p>
        <p className="sr-only" aria-live="polite">
          Sisa kunci sekitar {menitTunggu(sisaMs / 1000)} menit.
        </p>
        <p className="mt-6 text-sm text-red-100">Tetap di halaman ini sampai kunci berakhir. Kunci tidak bisa dibuka oleh pengawas.</p>
      </div>
    </div>
  );
}

function Pita({ children, warna, ikon }: { children: React.ReactNode; warna: string; ikon: React.ReactNode }) {
  return (
    <div className={`${warna} px-3 py-2 text-sm`}>
      <div className="mx-auto flex max-w-6xl items-start gap-2">
        <span className="mt-0.5">{ikon}</span>
        <p>{children}</p>
      </div>
    </div>
  );
}

function IndikatorSimpan({ status }: { status: StatusSimpan }) {
  if (status === 'menyimpan')
    return (
      <span className="flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyimpan...
      </span>
    );
  if (status === 'offline')
    return (
      <span className="flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
        <CloudOff className="h-3.5 w-3.5" /> Offline
      </span>
    );
  if (status === 'terkunci')
    return (
      <span className="flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
        <Lock className="h-3.5 w-3.5" /> Terkunci
      </span>
    );
  return (
    <span className="flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan
    </span>
  );
}

export function PanelNomor({
  soal,
  jawaban,
  aktif,
  onPilih,
}: {
  soal: SoalSiswa[];
  jawaban: Record<string, JawabanSiswa>;
  aktif: number;
  onPilih: (i: number) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {soal.map((s, i) => {
          const j = jawaban[s.id];
          const sudah = terjawab(s, j);
          const cls = j?.ragu
            ? 'bg-amber-400 border-amber-500 text-slate-900'
            : sudah
              ? 'bg-navy border-navy text-white dark:bg-blue-600 dark:border-blue-400'
              : 'bg-white border-slate-300 text-slate-700 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200';
          return (
            <button
              key={s.id}
              onClick={() => onPilih(i)}
              className={`angka flex h-11 items-center justify-center rounded-lg border-2 font-heading text-sm font-bold ${cls} ${i === aktif ? 'ring-2 ring-emas ring-offset-2 dark:ring-offset-slate-900' : ''}`}
              aria-label={`Soal ${s.nomor}${sudah ? ', sudah dijawab' : ', belum dijawab'}${j?.ragu ? ', ragu-ragu' : ''}`}
            >
              {s.nomor}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1">
          <i className="h-3 w-3 rounded border-2 border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800" /> Belum
        </span>
        <span className="flex items-center gap-1">
          <i className="h-3 w-3 rounded bg-navy dark:bg-blue-600" /> Dijawab
        </span>
        <span className="flex items-center gap-1">
          <i className="h-3 w-3 rounded bg-amber-400" /> Ragu
        </span>
      </div>
    </div>
  );
}
