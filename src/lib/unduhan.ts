/** Respons unduhan Excel (P3-23). Nama file dikodekan seperti lampiran (`filename*`), jadi nama mapel atau kelas boleh memuat karakter apa pun. */
export function responsExcel(nama: string, isi: ArrayBuffer) {
  return new Response(new Uint8Array(isi), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(nama)}`,
      'Cache-Control': 'no-store',
    },
  });
}
