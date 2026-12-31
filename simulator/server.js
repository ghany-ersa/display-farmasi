import { fileURLToPath } from 'node:url';
import express from 'express';
import { buatAntrianTiruan } from './antrian.js';

/** Berperan sebagai SIMRS: menyediakan API sesuai README.md dan mengirim event ke Socket Management. */
export function buatSimulator({ url, channel, secret }) {
  const antrian = buatAntrianTiruan();
  const web = express();

  web.get('/', (req, res) => res.sendFile(fileURLToPath(new URL('index.html', import.meta.url))));
  web.get('/api/antrian-farmasi', (req, res) => res.json({ data: antrian.daftar() }));
  web.get('/api/antrian-farmasi/:id', (req, res) => {
    const antri = antrian.detail(req.params.id);
    if (!antri) return res.status(404).json({ message: 'Antrian tidak ditemukan.' });
    res.json({ data: antri });
  });

  /** Mengembalikan pesan kesalahan, atau null jika terkirim. */
  async function kirim(event, id) {
    if (!secret) return 'SOCKET_APP_SECRET belum diisi di simulator/.env.';
    try {
      const res = await fetch(`${url}/api/v1/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ channel, event, data: { antrean_id: id } }),
        signal: AbortSignal.timeout(2000),
      });
      return res.status === 202 ? null : `Socket Management menolak event: ${res.status}`;
    } catch (error) {
      return `Socket Management tidak dapat dihubungi: ${error.message}`;
    }
  }

  // JSON wajib, sehingga halaman web lain tidak bisa mengirim perintah ini.
  web.post('/aksi/:aksi', express.json(), async (req, res) => {
    const { tipe, jumlah } = req.body ?? {};
    const { aksi } = req.params;
    const memanggil = aksi === 'panggil' || aksi === 'ulang';
    let id = 0;
    if (aksi === 'isi') {
      if (!Number.isInteger(jumlah) || jumlah < 0 || jumlah > 200) return res.status(422).json({ message: 'Jumlah tidak valid.' });
      antrian.isi(jumlah);
    } else if (!antrian.tipe.includes(tipe)) {
      return res.status(422).json({ message: 'Tipe tidak valid.' });
    } else if (aksi === 'tambah') {
      id = antrian.tambah(tipe);
    } else if (memanggil) {
      id = antrian.panggil(tipe, aksi === 'ulang');
      if (!id) return res.status(409).json({ message: 'Tidak ada pasien untuk dipanggil.' });
    } else if (aksi === 'selesai') {
      id = antrian.selesai(tipe);
      if (!id) return res.status(409).json({ message: 'Tidak ada pasien yang sedang dipanggil.' });
    } else {
      return res.status(404).json({ message: 'Aksi tidak ditemukan.' });
    }
    const event = memanggil ? 'antrean.dipanggil' : 'antrean.diperbarui';
    const gagal = await kirim(event, id);
    if (gagal) return res.status(502).json({ message: `Data berubah, tetapi event tidak terkirim. ${gagal}` });
    res.json({ event });
  });

  return web;
}
