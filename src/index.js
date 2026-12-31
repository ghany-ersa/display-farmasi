import { buatServer } from './server.js';
import { buatSumberSimrs } from './sumber/simrs.js';

const { env } = process;
const daftar = (nilai) => (nilai ?? '').split(',').map((isi) => isi.trim()).filter(Boolean);

const ipDiizinkan = daftar(env.ALLOWED_IPS);
const web = buatServer({
  sumber: buatSumberSimrs({ url: env.SIMRS_API_URL, token: env.SIMRS_API_TOKEN }),
  ipDiizinkan,
  socket: {
    url: (env.SOCKET_URL || 'http://localhost:8200').replace(/\/+$/, ''),
    channel: env.SOCKET_CHANNEL || 'antrean:farmasi',
    key: env.SOCKET_BROWSER_KEY,
  },
});

const port = Number(env.PORT || 8205);
web.listen(port, (error) => {
  if (error) throw error;
  console.log(`Display antrian: http://localhost:${port} (data dari ${env.SIMRS_API_URL})`);
  if (ipDiizinkan.includes('*')) console.log('ALLOWED_IPS=*: siapa pun yang bisa menjangkau server ini dapat melihat nama pasien.');
  if (!env.SOCKET_BROWSER_KEY) console.log('SOCKET_BROWSER_KEY kosong: panggilan tidak bisa diterima. Isi di .env.');
});
