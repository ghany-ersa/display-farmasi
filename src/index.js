import { buatServer } from './server.js';
import { buatSumberSimrs } from './sumber/simrs.js';

const { env } = process;
const daftar = (nilai) => (nilai ?? '').split(',').map((isi) => isi.trim()).filter(Boolean);

const web = buatServer({
  sumber: buatSumberSimrs({ url: env.SIMRS_API_URL, token: env.SIMRS_API_TOKEN }),
  ipDiizinkan: daftar(env.ALLOWED_IPS),
});

const port = Number(env.PORT || 8205);
web.listen(port, (error) => {
  if (error) throw error;
  console.log(`Display antrian: http://localhost:${port} (data dari ${env.SIMRS_API_URL})`);
});
