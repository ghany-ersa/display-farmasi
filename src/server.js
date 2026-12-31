import { fileURLToPath } from 'node:url';
import express from 'express';

const LOKAL = ['127.0.0.1', '::1'];
const HALAMAN = fileURLToPath(new URL('../public', import.meta.url));

/**
 * Menyajikan halaman display dan API-nya. Hanya melayani GET. `sumber` menyediakan daftar() dan detail(id).
 * `socket` berisi url, channel, dan kunci browser Socket Management untuk halaman display.
 */
export function buatServer({ sumber, ipDiizinkan = [], socket = {} }) {
  const { url: socketUrl, channel, key = '' } = socket;
  // Nilai ini dikirim ke browser, jadi secret aplikasi yang salah tempat harus ditolak.
  if (key && !key.startsWith('pub_')) throw new Error('SOCKET_BROWSER_KEY harus kunci browser yang berawalan pub_.');

  const web = express();
  web.disable('x-powered-by');

  // Data memuat nama pasien, jadi hanya komputer terdaftar yang boleh membacanya.
  const boleh = new Set([...LOKAL, ...ipDiizinkan]);
  web.use((req, res, next) => {
    const ip = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    if (boleh.has(ip)) return next();
    console.warn(`Ditolak: ${ip}. Tambahkan ke ALLOWED_IPS jika ini komputer display.`);
    res.status(403).type('text').send(`Komputer ini (${ip}) belum diizinkan membaca data antrian.`);
  });

  // Dimuat halaman sebagai modul. Isinya dari .env, bukan dari berkas di public/.
  web.get('/config.js', (req, res) => {
    res.set('Cache-Control', 'no-store').type('js').send(`export default ${JSON.stringify({ socketUrl, channel, key })};\n`);
  });
  web.use(express.static(HALAMAN));
  web.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  web.get('/api/antrian', async (req, res) => res.json(await sumber.daftar()));
  web.get('/api/antrian/:id', async (req, res) => {
    const { id } = req.params;
    const antri = /^[\w-]{1,64}$/.test(id) ? await sumber.detail(id) : null;
    if (!antri) return res.status(404).json({ message: 'Antrian tidak ditemukan.' });
    res.json(antri);
  });

  web.use('/api', (error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ message: 'Request tidak dapat dibaca.' });
    if (error.sumberGagal) {
      console.error(error.message);
      return res.status(502).json({ message: 'Data antrian belum dapat diambil.' });
    }
    console.error(error);
    res.status(500).json({ message: 'Terjadi kesalahan di server.' });
  });
  return web;
}
