import { buatSimulator } from './server.js';

const { env } = process;
const port = Number(env.PORT || 8204);
buatSimulator({
  url: (env.SOCKET_URL || 'http://localhost:8200').replace(/\/+$/, ''),
  channel: env.SOCKET_CHANNEL || 'antrean:farmasi',
  secret: env.SOCKET_APP_SECRET,
}).listen(port, 'localhost', (error) => {
  if (error) throw error;
  console.log(`Simulator SIMRS: http://localhost:${port}`);
  if (!env.SOCKET_APP_SECRET) console.log('SOCKET_APP_SECRET kosong: event tidak bisa dikirim. Isi di simulator/.env.');
});
