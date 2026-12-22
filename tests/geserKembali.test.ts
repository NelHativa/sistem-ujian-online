import { describe, expect, it } from 'vitest';
import {
  JENDELA_GESER_MS,
  masihDalamJendela,
  putuskanSembunyi,
  putuskanTunda,
  TEPI_GESER_PX,
  TENGGANG_GESER_MS,
  tepiGeser,
} from '../src/lib/geserKembali';

// Saran #8: gestur geser kembali di iPhone tidak boleh dihitung sebagai pindah tab/aplikasi.
describe('tepiGeser (Saran #8)', () => {
  const LEBAR = 390;

  it('sentuhan di tepi kiri dan kanan (dalam TEPI_GESER_PX) adalah gestur tepi', () => {
    expect(tepiGeser(0, LEBAR)).toBe(true);
    expect(tepiGeser(TEPI_GESER_PX, LEBAR)).toBe(true);
    expect(tepiGeser(LEBAR - TEPI_GESER_PX, LEBAR)).toBe(true);
    expect(tepiGeser(LEBAR, LEBAR)).toBe(true);
  });

  it('sentuhan di tengah layar bukan gestur tepi', () => {
    expect(tepiGeser(TEPI_GESER_PX + 1, LEBAR)).toBe(false);
    expect(tepiGeser(LEBAR / 2, LEBAR)).toBe(false);
    expect(tepiGeser(LEBAR - TEPI_GESER_PX - 1, LEBAR)).toBe(false);
  });
});

describe('putuskanSembunyi (Saran #8)', () => {
  it('sembunyi biasa (tanpa geser dan tanpa popstate) langsung dihitung', () => {
    expect(putuskanSembunyi({ geserTepi: false, dariPopstate: false })).toBe('LANGSUNG');
  });

  it('sembunyi saat gestur tepi sedang berlangsung ditunda', () => {
    expect(putuskanSembunyi({ geserTepi: true, dariPopstate: false })).toBe('TUNDA');
  });

  it('sembunyi yang berasal dari popstate jebakan riwayat ditunda', () => {
    expect(putuskanSembunyi({ geserTepi: false, dariPopstate: true })).toBe('TUNDA');
  });
});

describe('putuskanTunda (Saran #8)', () => {
  it('kembali sebelum tenggang habis diabaikan', () => {
    expect(putuskanTunda(0)).toBe('ABAIKAN');
    expect(putuskanTunda(TENGGANG_GESER_MS - 1)).toBe('ABAIKAN');
  });

  it('tetap pergi sampai tenggang habis (atau lebih) dihitung pelanggaran', () => {
    expect(putuskanTunda(TENGGANG_GESER_MS)).toBe('PELANGGARAN');
    expect(putuskanTunda(TENGGANG_GESER_MS + 5_000)).toBe('PELANGGARAN');
  });

  it('tenggang 2 detik', () => {
    expect(TENGGANG_GESER_MS).toBe(2000);
  });
});

describe('masihDalamJendela (Saran #8)', () => {
  it('tanpa pemicu tidak pernah berlaku', () => {
    expect(masihDalamJendela(null, 1_000)).toBe(false);
  });

  it('pemicu berlaku sampai JENDELA_GESER_MS, lalu kedaluwarsa', () => {
    const pemicu = 10_000;
    expect(masihDalamJendela(pemicu, pemicu)).toBe(true);
    expect(masihDalamJendela(pemicu, pemicu + JENDELA_GESER_MS)).toBe(true);
    expect(masihDalamJendela(pemicu, pemicu + JENDELA_GESER_MS + 1)).toBe(false);
  });
});
