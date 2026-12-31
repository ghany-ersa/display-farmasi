import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { buatPemeriksaIp } from '../src/ip.js';
import { buatServer } from '../src/server.js';
import { buatSumberSimrs } from '../src/sumber/simrs.js';

async function jalankan(t, opsi) {
  const server = buatServer(opsi).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  return (path, opsiFetch) => fetch(`http://127.0.0.1:${server.address().port}${path}`, opsiFetch);
}

test('menyajikan halaman display, hanya menerima GET, dan tidak bisa dibaca dari web lain', async (t) => {
  const minta = await jalankan(t, { sumber: { daftar: async () => ({}) } });
  const halaman = await minta('/');
  assert.equal(halaman.status, 200);
  assert.match(await halaman.text(), /Antrian Farmasi/);
  assert.match((await minta('/app.js')).headers.get('content-type'), /javascript/);
  for (const path of ['/.env', '/..%2f.env', '/..%2fpackage.json']) assert.notEqual((await minta(path)).status, 200, path);
  for (const path of ['/api/antrian', '/api/antrian/1']) assert.equal((await minta(path, { method: 'POST' })).status, 404);
  assert.equal((await minta('/api/antrian')).headers.get('access-control-allow-origin'), null);
});

test('pengaturan socket untuk halaman berasal dari server, dan secret aplikasi ditolak', async (t) => {
  const socket = { url: 'http://socket:8200', channel: 'antrean:farmasi', key: 'pub_uji' };
  const minta = await jalankan(t, { sumber: {}, socket });
  const res = await minta('/config.js');
  assert.match(res.headers.get('content-type'), /javascript/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const { default: config } = await import(`data:text/javascript,${encodeURIComponent(await res.text())}`);
  assert.deepEqual(config, { socketUrl: 'http://socket:8200', channel: 'antrean:farmasi', key: 'pub_uji' });
  assert.throws(() => buatServer({ sumber: {}, socket: { ...socket, key: 'secret-aplikasi' } }), /pub_/);
});

test('ALLOWED_IPS: IP, rentang jaringan, atau semua', () => {
  const uji = (daftar, ...ip) => ip.map(buatPemeriksaIp(daftar));
  assert.deepEqual(uji([], '127.0.0.1', '::1', '192.168.1.50', ''), [true, true, false, false]);
  assert.deepEqual(uji(['192.168.1.50'], '192.168.1.50', '192.168.1.51', '127.0.0.1'), [true, false, true]);
  assert.deepEqual(uji(['192.168.0.0/16', 'fd00::/8'], '192.168.211.35', '192.169.0.1', 'fd12::1', '8.8.8.8'), [true, false, true, false]);
  assert.deepEqual(uji(['*'], '8.8.8.8', '2001:db8::1'), [true, true]);
  for (const salah of ['192.168.1', '192.168.0.0/', '192.168.0.0/33', '192.168.0.0/16/1', '192.168.*', 'tv']) {
    assert.throws(() => buatPemeriksaIp([salah]), /ALLOWED_IPS tidak valid/, salah);
  }
});

test('sumber SIMRS: memetakan data, melewati baris rusak, dan melaporkan gangguan', async (t) => {
  const baris = (id, tipe, status_layanan_resep) =>
    ({ id, nomor: `X-${id}`, nama: `Pasien ${id}`, tipe, status_layanan_resep, no_rm: 'RAHASIA' });
  const data = [
    baris(4, 'racikan', 1), baris(3, 'racikan', 0), baris(1, 'racikan', '0'), baris(5, 'racikan', 2),
    baris(6, 'racikan', 3), baris(7, 'lain', 0), null,
    baris('a-8', 'non_racikan', 0),
  ];
  let mode = 'normal';
  const api = createServer((req, res) => {
    if (mode === 'macet') return;
    if (req.headers.authorization !== 'Bearer token-uji') return res.writeHead(401).end();
    if (mode === 'rusak') return res.end('<html>');
    const id = req.url.match(/^\/api\/antrian-farmasi\/(.+)$/)?.[1];
    const isi = id ? data.find((a) => String(a?.id) === id) : data;
    res.writeHead(isi ? 200 : 404).end(JSON.stringify({ data: isi }));
  }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => { api.closeAllConnections(); api.close(); });
  const asli = console.error;
  const log = [];
  console.error = (...isi) => log.push(isi.join(' '));
  t.after(() => { console.error = asli; });

  const url = `http://127.0.0.1:${api.address().port}/api/`;
  const minta = await jalankan(t, { sumber: buatSumberSimrs({ url, token: 'token-uji', batasMs: 100 }) });
  const teks = await (await minta('/api/antrian')).text();
  const daftar = JSON.parse(teks);
  assert.deepEqual(daftar.racikan.map((a) => [a.id, a.status]), [[3, 'menunggu'], [1, 'menunggu'], [4, 'dipanggil']]);
  assert.deepEqual(daftar.non_racikan.map((a) => a.id), ['a-8']);
  assert.doesNotMatch(teks, /RAHASIA/);
  assert.equal(log.length, 3);
  assert.doesNotMatch(log.join(), /Pasien/);

  assert.deepEqual(await (await minta('/api/antrian/a-8')).json(), {
    id: 'a-8', nomor: 'X-a-8', nama: 'Pasien a-8', tipe: 'non_racikan', status: 'menunggu',
  });
  assert.equal((await minta('/api/antrian/99')).status, 404);
  assert.equal((await minta('/api/antrian/..%2Frahasia')).status, 404);
  assert.equal((await minta('/api/antrian/7')).status, 502);
  for (mode of ['rusak', 'macet']) assert.equal((await minta('/api/antrian')).status, 502, mode);
  mode = 'normal';
  const tanpaToken = await jalankan(t, { sumber: buatSumberSimrs({ url }) });
  assert.equal((await tanpaToken('/api/antrian')).status, 502);
  assert.throws(() => buatSumberSimrs({}), /SIMRS_API_URL/);
});
