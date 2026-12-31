# Display Antrian Farmasi RSU Unmuh

Layar TV di ruang tunggu farmasi. Menampilkan antrian obat racikan dan non racikan berdampingan, lalu memanggil pasien dengan layar penuh dan suara saat gilirannya tiba.

```
SIMRS ──(1) event berisi ID──> Socket Management ──(2)──> halaman di TV
  ▲                                                            │
  └──────(4) baca antrian────── display-farmasi <──(3) minta detail
```

Satu server Node.js + Express menyajikan halaman display dan API-nya, tanpa database dan tanpa proses build. Token SIMRS hanya disimpan di server. Panggilan diterima lewat proyek [Socket Management](../socket%20management/README.md).

## Yang tampil di layar

- **Daftar antrian**: pasien yang menunggu, lalu yang sudah dipanggil tetapi belum selesai. Daftar yang tidak muat bergulir pelan.
- **Panggilan**: nomor dan nama memenuhi layar, diawali bel, lalu dibacakan dalam bahasa Indonesia. Panggilan yang datang bersamaan diputar satu per satu.
- **Saat ada gangguan**: daftar terakhir tetap tampil dengan tanda gangguan, dan data dicoba lagi setiap 30 detik. Panggilan yang terlewat saat terputus tidak dibacakan ulang.

## Menjalankan

Butuh Node.js 22.18+ dan Socket Management yang sudah berjalan.

1. Di portal Socket Management, daftarkan aplikasi `display-farmasi` dengan peran **Hanya menerima event** dan channel `antrean:farmasi`.
2. Siapkan konfigurasi:

   ```bash
   npm install
   cp .env.example .env
   ```

3. Di `.env`, isi `SOCKET_URL` dengan alamat Socket Management dan `SOCKET_BROWSER_KEY` dengan kunci browser (berawalan `pub_`) dari portal.
4. Jalankan `npm start`, lalu buka http://localhost:8205.

| Variabel `.env` | Isi |
|---|---|
| `PORT` | Bawaan `8205` |
| `ALLOWED_IPS` | Komputer yang boleh membuka display, dipisah koma: IP (`192.168.1.50`), rentang jaringan (`192.168.0.0/16`), atau `*` untuk semua. Kosong berarti hanya komputer ini |
| `SIMRS_API_URL` | Alamat dasar API SIMRS. Bawaan `.env.example` mengarah ke [api-gateway](../api-gateway/README.md) |
| `SIMRS_API_TOKEN` | Secret aplikasi dari portal api-gateway, dengan izin `antrian-farmasi.daftar` dan `antrian-farmasi.detail`. Tulis di dalam tanda kutip karena mengandung `\|` |
| `SOCKET_URL` | Alamat Socket Management yang bisa diakses dari TV. Bawaan `http://localhost:8200` |
| `SOCKET_CHANNEL` | Bawaan `antrean:farmasi` |
| `SOCKET_BROWSER_KEY` | Kunci browser aplikasi `display-farmasi`, berawalan `pub_` |

Setelah mengubah `.env`, jalankan ulang server lalu muat ulang halaman di TV.

Nilai `SOCKET_*` dikirim ke halaman lewat `/config.js`, jadi tetap terlihat di browser. Kunci browser memang aman untuk itu karena hanya bisa menerima event. Server menolak berjalan jika isinya bukan kunci `pub_`.

## Mencoba tanpa SIMRS

Simulator menyediakan data contoh dan tombol untuk memanggil pasien. Hanya bisa dibuka dari komputer yang menjalankannya.

1. Di portal Socket Management, daftarkan aplikasi `simulator-simrs` dengan peran **Hanya mengirim event** dan channel `antrean:farmasi`.
2. Jalankan `cp simulator/.env.example simulator/.env`, lalu isi `SOCKET_APP_SECRET` dengan secret aplikasi itu.
3. Di `.env`, isi `SIMRS_API_URL=http://localhost:8204/api`.
4. Jalankan `npm run simulator`, lalu buka http://localhost:8204.

Layar TV tidak memberi tanda bahwa datanya contoh. Pastikan `SIMRS_API_URL` diganti saat pemasangan.

## Memasang di TV

Disarankan memakai mini PC Windows dengan Chrome, karena browser bawaan smart TV belum tentu mendukung suara.

1. Isi `ALLOWED_IPS` dengan IP komputer TV atau rentang jaringan RS.
2. Isi `SOCKET_URL` dengan alamat yang bisa diakses dari TV, bukan `localhost`.
3. Di portal Socket Management, isi **Batasi alamat web** dengan alamat halaman display.
4. Pasang paket suara bahasa Indonesia, lalu uji di `/uji.html`.
5. Jalankan Chrome dalam mode kiosk:

   ```
   chrome --kiosk --autoplay-policy=no-user-gesture-required http://ALAMAT-SERVER:8205
   ```

Tanpa opsi autoplay, layar harus disentuh sekali setiap halaman dibuka supaya suara aktif.

Jangan menaruh reverse proxy di depan server ini tanpa menyesuaikan pembatasan IP. Semua pengunjung akan terlihat memakai IP proxy, dan jika proxy ada di mesin yang sama, semuanya lolos.

## Kontrak dengan SIMRS

Bagian ini untuk tim SIMRS. Display membutuhkan dua endpoint baca dan dua event.

Setiap request membawa header `Authorization: Bearer <token>`. API harus menjawab dalam waktu kurang dari 4 detik. Jangan mengirim nomor rekam medis, nama obat, atau diagnosis.

### `GET /antrian-farmasi`

Antrian hari ini, **sudah berurutan** dari yang akan dipanggil lebih dulu. Jika kosong, kirim `{ "data": [] }`.

```json
{
  "data": [
    { "id": 123, "nomor": "012", "nama": "SITI AMINAH, NY", "tipe": "racikan", "status_layanan_resep": 0 }
  ]
}
```

| Kolom | Isi |
|---|---|
| `id` | Angka, atau teks maksimal 64 karakter berisi huruf, angka, `-`, `_`. Tidak berubah selama antrian berlaku |
| `nomor` | Teks yang tampil di layar, sama dengan nomor di tiket pasien. Dibacakan tanpa nol di depannya: `012` dibaca "dua belas" |
| `nama` | Nama pasien. Sebutan seperti `NY`, `TN`, `AN` boleh di belakang setelah koma, atau di depan dengan titik |
| `tipe` | `racikan` atau `non_racikan` |
| `no_hp` | Opsional, hanya di detail satu antrian. Dipakai `whatsapp-gateway` untuk pesan terima kasih, tidak pernah ditampilkan di layar |
| `status_layanan_resep` | `0` menunggu, `1` sudah dipanggil, `2` selesai (obat sudah diserahkan) |

Pasien berstatus `2` boleh tidak dikirim. Jangan kirim antrian yang batal. Baris yang tidak valid dilewati dan dicatat di log.

### `GET /antrian-farmasi/{id}`

Satu antrian dengan kolom yang sama, dibungkus `{ "data": { ... } }`. Jawab `404` jika ID tidak ada.

### Event

Kirim ke channel `antrean:farmasi` setelah perubahan tersimpan di database, dengan data `{ "antrean_id": 123 }`. Contoh kode PHP, Java, dan JavaScript ada di halaman Dokumentasi portal Socket Management.

| Event | Kapan dikirim |
|---|---|
| `antrean.dipanggil` | Petugas menekan Panggil atau Panggil ulang |
| `antrean.diperbarui` | Antrian bertambah, selesai, batal, atau urutannya berubah |

Jika nama kolom API SIMRS berbeda, sesuaikan fungsi `petakan` di `src/sumber/simrs.js`.

## API display

Hanya bisa dibaca dari komputer di `ALLOWED_IPS`, karena berisi nama pasien.

| Endpoint | Isi |
|---|---|
| `GET /api/antrian` | Antrian per tipe: yang menunggu, lalu yang sudah dipanggil |
| `GET /api/antrian/:id` | `id`, `nomor`, `nama`, `tipe`, `status` |

## Struktur

```
src/
  index.js, server.js     halaman display, API, pembatasan IP, dan /config.js dari .env
  ip.js                   memeriksa ALLOWED_IPS
  sumber/simrs.js         membaca dan memeriksa data dari API SIMRS
public/
  app.js                  titik masuk halaman
  queue-list.js           daftar antrian, bersama column.js, scroll.js, last-called.js
  call-screen.js          layar panggilan, bersama call-queue.js
  sound.js, text.js       bel, suara, dan kalimat panggilan
  socket.js               sambungan ke Socket Management
  uji.html                uji suara di perangkat TV
simulator/                SIMRS tiruan untuk pengembangan
test/
```

## Tes

```bash
npm test
```
