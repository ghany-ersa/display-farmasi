// Turns queue data into screen text and the spoken call sentence.
export const TYPE_LABELS = { racikan: 'Obat Racikan', non_racikan: 'Obat Non Racikan' };

const TITLES = {
  ny: 'Nyonya', tn: 'Tuan', nn: 'Nona', an: 'Anak', by: 'Bayi', sdr: 'Saudara', sdri: 'Saudari', h: 'Haji', hj: 'Hajah',
};

/** SITI AMINAH, NY -> Siti Aminah, Ny */
export const tidyName = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase()
  .replace(/(^|[\s.,(-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());

/** SITI AMINAH, NY -> Nyonya Siti Aminah. A leading abbreviation needs a dot, so names like "An Nisa" stay as is. */
export function spokenName(name) {
  let result = tidyName(name);
  const suffix = result.match(/^(.*\S)\s*,\s*(\p{L}+)\.?$/u);
  const title = TITLES[suffix?.[2].toLowerCase()];
  if (title) result = `${title} ${suffix[1]}`;
  return result
    .replace(/(?<=^|\s)(\p{L}+)\.\s*/gu, (match, word) => (TITLES[word.toLowerCase()] ? `${TITLES[word.toLowerCase()]} ` : match))
    .replace(/^(Bayi) Ny /, '$1 Nyonya ')
    .trim();
}

/** R-012 -> 12, so it is read as "dua belas". */
export const spokenNumber = (number) => {
  const digits = String(number).match(/\d+/g)?.at(-1);
  return digits ? String(Number(digits)) : String(number);
};

export const callSentence = ({ nomor, nama, tipe }) =>
  `Panggilan antrian ${(TYPE_LABELS[tipe] ?? 'farmasi').toLowerCase()}, nomor ${spokenNumber(nomor)}, atas nama ${spokenName(nama)}, mohon ke depan farmasi.`;
