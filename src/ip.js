import { BlockList, isIP } from 'node:net';

const LOKAL = ['127.0.0.1', '::1'];
const jenis = (alamat) => (isIP(alamat) === 6 ? 'ipv6' : 'ipv4');

/** `daftar` berisi IP, rentang seperti 192.168.0.0/16, atau * untuk semua. Komputer server selalu boleh. */
export function buatPemeriksaIp(daftar) {
  if (daftar.includes('*')) return () => true;
  const boleh = new BlockList();
  for (const isi of [...LOKAL, ...daftar]) {
    const [alamat, panjang, ...sisa] = isi.split('/');
    const sah = isIP(alamat) && !sisa.length
      && (panjang === undefined || (/^\d{1,3}$/.test(panjang) && Number(panjang) <= (isIP(alamat) === 6 ? 128 : 32)));
    // Salah tulis tidak boleh diam-diam membuka atau menutup akses.
    if (!sah) throw new Error(`ALLOWED_IPS tidak valid: "${isi}". Contoh: 192.168.1.50 atau 192.168.0.0/16.`);
    if (panjang === undefined) boleh.addAddress(alamat, jenis(alamat));
    else boleh.addSubnet(alamat, Number(panjang), jenis(alamat));
  }
  return (ip) => isIP(ip) !== 0 && boleh.check(ip, jenis(ip));
}
