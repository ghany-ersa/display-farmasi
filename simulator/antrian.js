// Antrian tiruan di memori. Bentuk datanya mengikuti README.md.
const NAMA = [
  'SITI AMINAH, NY', 'AHMAD FAUZI, TN', 'DEWI LESTARI', 'BUDI SANTOSO', 'Hj. NUR HALIMAH', 'MUHAMMAD RIZKY FIRMANSYAH',
  'RINA WULANDARI, NN', 'SLAMET RIYADI', 'An. KEISHA PUTRI', 'AGUS SETIAWAN', 'SRI WAHYUNI NINGSIH', 'JOKO PRASETYO',
  'FATIMAH AZ ZAHRA', 'HENDRA GUNAWAN', 'YULI ASTUTIK', 'By. NY SITI ROHMAH', 'BAMBANG SUPRIYANTO', 'LAILATUL FITRIYAH',
];
// Semua pasien tiruan memakai nomor ini, supaya pesan WhatsApp saat uji coba tidak sampai ke orang lain.
const NO_HP = '6282164028264';
// Isi kolom status_layanan_resep.
const MENUNGGU = 0;
const DIPANGGIL = 1;
const SELESAI = 2;
const TIPE = ['racikan', 'non_racikan'];

export function buatAntrianTiruan() {
  let antrian;
  let idTerakhir;
  let urutanPanggil; // yang paling akhir dipanggil di belakang; SIMRS tidak menyimpan waktunya

  const tambah = (tipe) => {
    idTerakhir++;
    antrian.push({
      id: idTerakhir,
      nomor: String(idTerakhir).padStart(3, '0'), // satu urutan untuk racikan dan non racikan
      nama: NAMA[idTerakhir % NAMA.length],
      no_hp: NO_HP,
      tipe,
      status_layanan_resep: MENUNGGU,
    });
    return idTerakhir;
  };
  const isi = (jumlah) => {
    antrian = [];
    urutanPanggil = [];
    idTerakhir = 0;
    for (let i = 0; i < jumlah; i++) TIPE.forEach(tambah);
  };
  isi(30);

  /** Pasien yang paling akhir dipanggil dan belum selesai. */
  const terakhirDipanggil = (tipe) => urutanPanggil.findLast((a) => a.tipe === tipe && a.status_layanan_resep === DIPANGGIL);

  return {
    tipe: TIPE,
    daftar: () => antrian,
    detail: (id) => antrian.find((a) => a.id === Number(id)),
    isi,
    tambah,
    /** Mengembalikan id pasien yang dipanggil, atau null jika tidak ada. */
    panggil: (tipe, ulang) => {
      const antri = ulang ? terakhirDipanggil(tipe) : antrian.find((a) => a.tipe === tipe && a.status_layanan_resep === MENUNGGU);
      if (!antri) return null;
      antri.status_layanan_resep = DIPANGGIL;
      if (!ulang) urutanPanggil.push(antri);
      return antri.id;
    },
    /** Obat diserahkan ke pasien yang paling akhir dipanggil. Mengembalikan id-nya, atau null jika tidak ada. */
    selesai: (tipe) => {
      const antri = terakhirDipanggil(tipe);
      if (!antri) return null;
      antri.status_layanan_resep = SELESAI;
      return antri.id;
    },
  };
}
