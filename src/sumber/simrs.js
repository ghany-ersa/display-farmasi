// Membaca antrian dari API SIMRS. Format yang diharapkan ada di README.md.
const TIPE = ['racikan', 'non_racikan'];
const STATUS = ['menunggu', 'dipanggil', 'selesai']; // urutannya sesuai flag status_layanan_resep: 0, 1, 2
const BATAS_MS = 4000; // lebih pendek dari batas tunggu halaman TV (5 detik)

/** Jika nama kolom API berbeda dari kontrak, cukup ubah di sini. */
const petakan = (baris) => ({
  id: baris.id,
  nomor: baris.nomor,
  nama: baris.nama,
  tipe: baris.tipe,
  status: STATUS[baris.status_layanan_resep],
});

const teksIsi = (nilai) => typeof nilai === 'string' && nilai.trim() !== '';
const gagal = (pesan) => Object.assign(new Error(`API SIMRS: ${pesan}`), { sumberGagal: true });

/** Mengembalikan null jika data tidak lengkap. Log sengaja tidak memuat nama pasien. */
function baca(baris) {
  const antri = baris && typeof baris === 'object' ? petakan(baris) : {};
  const salah = [
    !(Number.isInteger(antri.id) || teksIsi(antri.id)) && 'id',
    !teksIsi(antri.nomor) && 'nomor',
    !teksIsi(antri.nama) && 'nama',
    !TIPE.includes(antri.tipe) && 'tipe',
    !STATUS.includes(antri.status) && 'status_layanan_resep',
  ].filter(Boolean);
  if (!salah.length) return antri;
  console.error(`API SIMRS: antrian ${antri.id ?? '?'} dilewati, kolom tidak valid: ${salah.join(', ')}`);
  return null;
}

const tampil = ({ id, nomor, nama, tipe, status }) => ({ id, nomor, nama, tipe, status });

export function buatSumberSimrs({ url, token, batasMs = BATAS_MS }) {
  if (!url) throw new Error('SIMRS_API_URL wajib diisi di .env.');
  const dasar = url.replace(/\/+$/, '');

  /** Mengembalikan isi `data`, atau null jika 404. */
  async function request(path) {
    let res;
    let isi;
    try {
      res = await fetch(dasar + path, {
        headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        signal: AbortSignal.timeout(batasMs),
      });
      if (res.ok) isi = await res.json();
    } catch (error) {
      throw gagal(`${path} tidak dapat dibaca (${error.name})`);
    }
    if (res.status === 404) return null;
    if (!res.ok) throw gagal(`${path} menjawab ${res.status}`);
    return isi?.data;
  }

  return {
    /** Per tipe: yang menunggu, lalu yang sudah dipanggil tetapi belum selesai. Urutan di tiap kelompok mengikuti API. */
    async daftar() {
      const data = await request('/antrian-farmasi');
      if (!Array.isArray(data)) throw gagal('daftar antrian harus berupa { "data": [...] }');
      const semua = data.map(baca).filter(Boolean);
      return Object.fromEntries(TIPE.map((tipe) => {
        const berstatus = (status) => semua.filter((a) => a.tipe === tipe && a.status === status).map(tampil);
        return [tipe, [...berstatus('menunggu'), ...berstatus('dipanggil')]];
      }));
    },
    async detail(id) {
      const data = await request(`/antrian-farmasi/${encodeURIComponent(id)}`);
      if (data === null) return null;
      const antri = baca(data);
      if (!antri) throw gagal('detail antrian tidak valid');
      return tampil(antri);
    },
  };
}
