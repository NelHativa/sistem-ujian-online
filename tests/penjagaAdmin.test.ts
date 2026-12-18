import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Raka #20: setiap method yang diekspor route api/admin/** harus menunggu penjaga admin (aksesAdmin, aksesAdminUtama, aksesSesiAdmin,
// aksesSesiInduk) di badan method itu sendiri, sebelum memakai prisma. Dipindai per method, setelah komentar dibuang, dan bentuk ekspor
// lain (`export const DELETE =`, `export function` tanpa async, `export { ... }`) digagalkan karena tidak bisa dipindai dengan pasti.
const akar = path.join(__dirname, '..', 'src', 'app', 'api', 'admin');
const NAMA_METHOD = 'GET|POST|PUT|PATCH|DELETE';
const PENJAGA = /\bawait\s+akses(?:Admin|AdminUtama|SesiAdmin|SesiInduk)\(/;
const PAKAI_PRISMA = /\bprisma\b/;

export function buangKomentar(kode: string) {
  return kode.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\w])\/\/.*$/gm, '$1');
}

/** Isi badan (tanpa kurung kurawal luar) dari kurung kurawal pembuka pertama setelah daftar parameter yang dimulai di `indeksKurung`. */
function badan(kode: string, indeksKurung: number) {
  const sampai = (dari: number, buka: string, tutup: string) => {
    let dalam = 0;
    for (let i = dari; i < kode.length; i++) {
      if (kode[i] === buka) dalam++;
      else if (kode[i] === tutup && --dalam === 0) return i;
    }
    return -1;
  };
  const akhirParam = sampai(indeksKurung, '(', ')');
  const awal = kode.indexOf('{', akhirParam);
  const akhir = sampai(awal, '{', '}');
  return akhir === -1 || awal === -1 ? null : kode.slice(awal + 1, akhir);
}

export function periksaRoute(kodeAsli: string): string[] {
  const kode = buangKomentar(kodeAsli);
  const masalah: string[] = [];
  for (const m of kode.matchAll(new RegExp(String.raw`export\s+(?:const|let|var)\s+(${NAMA_METHOD})\b`, 'g'))) masalah.push(`${m[1]}: diekspor sebagai variabel, harus 'export async function'`);
  for (const m of kode.matchAll(new RegExp(String.raw`export\s+function\s+(${NAMA_METHOD})\b`, 'g'))) masalah.push(`${m[1]}: bukan async function`);
  for (const m of kode.matchAll(/export\s*\{([^}]*)\}/g)) if (new RegExp(`\\b(${NAMA_METHOD})\\b`).test(m[1])) masalah.push('method diekspor lewat export { ... }');
  for (const m of kode.matchAll(new RegExp(String.raw`export\s+async\s+function\s+(${NAMA_METHOD})\b\s*\(`, 'g'))) {
    const isi = badan(kode, m.index + m[0].length - 1);
    if (isi === null) {
      masalah.push(`${m[1]}: badan method tidak terbaca`);
      continue;
    }
    const penjaga = isi.search(PENJAGA);
    if (penjaga === -1) masalah.push(`${m[1]}: tidak ada await akses…( di badan method`);
    else if (isi.slice(0, penjaga).search(PAKAI_PRISMA) !== -1) masalah.push(`${m[1]}: prisma dipakai sebelum penjaga admin`);
    if (/\badminLogin\(/.test(isi)) masalah.push(`${m[1]}: memanggil adminLogin() langsung`);
  }
  if (!/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\b/.test(kode)) masalah.push('tidak ada method yang diekspor');
  return masalah;
}

const route = readdirSync(akar, { recursive: true, encoding: 'utf8' }).filter((f) => path.basename(f) === 'route.ts');

describe('penjaga API admin (Raka #20)', () => {
  it('menemukan route admin', () => {
    expect(route.length).toBeGreaterThan(10);
  });

  it.each(route)('%s: setiap method menunggu penjaga admin sebelum memakai prisma', (f) => {
    expect(periksaRoute(readFileSync(path.join(akar, f), 'utf8'))).toEqual([]);
  });
});

describe('pemindai penjaga admin mengenali route yang salah', () => {
  const benar = "export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {\n  try {\n    await aksesAdmin();\n    return prisma.x.findMany();\n  } catch (e) { return 1; }\n}";
  it('menerima contoh yang benar', () => {
    expect(periksaRoute(benar)).toEqual([]);
  });
  it.each([
    ['tanpa penjaga', "export async function DELETE() { return prisma.x.delete(); }"],
    ['penjaga hanya di komentar', "export async function DELETE() {\n  // await aksesAdmin();\n  /* await aksesAdmin(); */\n  return prisma.x.delete();\n}"],
    ['penjaga ada di fungsi lain', "async function lain() { await aksesAdmin(); }\nexport async function DELETE() { return prisma.x.delete(); }"],
    ['penjaga tanpa await', "export async function DELETE() { aksesAdmin(); return 1; }"],
    ['prisma sebelum penjaga', "export async function DELETE() {\n  await prisma.x.delete();\n  await aksesAdmin();\n}"],
    ['export const', "export const DELETE = async () => { await aksesAdmin(); };"],
    ['export function tanpa async', "export function DELETE() { return aksesAdmin(); }"],
    ['export { }', "async function hapus() { await aksesAdmin(); }\nexport { hapus as DELETE };"],
    ['adminLogin langsung', "export async function GET() {\n  await aksesAdmin();\n  return adminLogin();\n}"],
    ['method kedua tanpa penjaga', "export async function GET() { await aksesAdmin(); }\nexport async function POST() { return prisma.x.create(); }"],
  ])('menolak: %s', (_nama, kode) => {
    expect(periksaRoute(kode).length).toBeGreaterThan(0);
  });
});
