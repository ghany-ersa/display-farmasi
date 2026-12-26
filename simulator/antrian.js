// Antrian tiruan di memori. Bentuk datanya mengikuti README.md.
const NAMA = [
  'SITI AMINAH, NY', 'AHMAD FAUZI, TN', 'DEWI LESTARI', 'BUDI SANTOSO', 'Hj. NUR HALIMAH', 'MUHAMMAD RIZKY FIRMANSYAH',
  'RINA WULANDARI, NN', 'SLAMET RIYADI', 'An. KEISHA PUTRI', 'AGUS SETIAWAN', 'SRI WAHYUNI NINGSIH', 'JOKO PRASETYO',
  'FATIMAH AZ ZAHRA', 'HENDRA GUNAWAN', 'YULI ASTUTIK', 'By. NY SITI ROHMAH', 'BAMBANG SUPRIYANTO', 'LAILATUL FITRIYAH',
];
// Semua pasien tiruan memakai nomor ini, supaya pesan WhatsApp saat uji coba tidak sampai ke orang lain.
const NO_HP = '6282164028264';
// Isi kolom dipanggil_pada.
const MENUNGGU = 0;
const DIPANGGIL = 1;
const SELESAI = 2;
const AWALAN = { racikan: 'R', non_racikan: 'N' };

export function buatAntrianTiruan() {
  let antrian;
  let idTerakhir;
  let urutanPanggil; // yang paling akhir dipanggil di belakang; SIMRS tidak menyimpan waktunya

  const tambah = (tipe) => {
    const urut = antrian.filter((a) => a.tipe === tipe).length + 1;
    antrian.push({
      id: ++idTerakhir,
      nomor: `${AWALAN[tipe]}-${String(urut).padStart(3, '0')}`,
      nama: NAMA[idTerakhir % NAMA.length],
      no_hp: NO_HP,
      tipe,
      dipanggil_pada: MENUNGGU,
    });
    return idTerakhir;
  };
  const isi = (jumlah) => {
    antrian = [];
    urutanPanggil = [];
    idTerakhir = 0;
    for (const tipe of Object.keys(AWALAN)) for (let i = 0; i < jumlah; i++) tambah(tipe);
  };
  isi(30);

  /** Pasien yang paling akhir dipanggil dan belum selesai. */
  const terakhirDipanggil = (tipe) => urutanPanggil.findLast((a) => a.tipe === tipe && a.dipanggil_pada === DIPANGGIL);

  return {
    tipe: Object.keys(AWALAN),
    daftar: () => antrian,
    detail: (id) => antrian.find((a) => a.id === Number(id)),
    isi,
    tambah,
    /** Mengembalikan id pasien yang dipanggil, atau null jika tidak ada. */
    panggil: (tipe, ulang) => {
      const antri = ulang ? terakhirDipanggil(tipe) : antrian.find((a) => a.tipe === tipe && a.dipanggil_pada === MENUNGGU);
      if (!antri) return null;
      antri.dipanggil_pada = DIPANGGIL;
      if (!ulang) urutanPanggil.push(antri);
      return antri.id;
    },
    /** Obat diserahkan ke pasien yang paling akhir dipanggil. Mengembalikan id-nya, atau null jika tidak ada. */
    selesai: (tipe) => {
      const antri = terakhirDipanggil(tipe);
      if (!antri) return null;
      antri.dipanggil_pada = SELESAI;
      return antri.id;
    },
  };
}
