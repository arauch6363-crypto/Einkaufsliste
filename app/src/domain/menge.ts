// Erkennt Mengen und Einheiten in Freitext wie "Avocados 10", "2 Packungen Tortellini",
// "Kürbis (1,2kg)" oder "500 gr Pasta".

export type Einheit =
  | 'g' | 'ml' | 'Stk' | 'Pck' | 'Dose' | 'Bund' | 'EL' | 'TL'
  | 'Glas' | 'Becher' | 'Zehe' | 'Prise' | 'Flasche' | 'Tafel' | 'Beutel' | 'Kopf' | 'Netz'

export interface Menge {
  wert: number
  einheit: Einheit
}

export interface Zeile {
  name: string
  menge: Menge | null
}

// Eingabewort -> [kanonische Einheit, Faktor]. kg und l werden nur innerhalb ihrer
// Größe normalisiert (kg -> g, l -> ml); zwischen Gewicht, Volumen und Stück wird nie umgerechnet.
const EINHEITEN: Record<string, [Einheit, number]> = {
  g: ['g', 1], gr: ['g', 1], gramm: ['g', 1],
  kg: ['g', 1000], kilo: ['g', 1000],
  ml: ['ml', 1], l: ['ml', 1000], liter: ['ml', 1000],
  stk: ['Stk', 1], 'stk.': ['Stk', 1], stück: ['Stk', 1], stueck: ['Stk', 1], x: ['Stk', 1],
  pck: ['Pck', 1], 'pck.': ['Pck', 1], pkg: ['Pck', 1], packung: ['Pck', 1], packungen: ['Pck', 1],
  päckchen: ['Pck', 1], pack: ['Pck', 1],
  dose: ['Dose', 1], dosen: ['Dose', 1],
  bund: ['Bund', 1], bünde: ['Bund', 1],
  el: ['EL', 1], tl: ['TL', 1],
  glas: ['Glas', 1], gläser: ['Glas', 1],
  becher: ['Becher', 1],
  zehe: ['Zehe', 1], zehen: ['Zehe', 1],
  prise: ['Prise', 1], prisen: ['Prise', 1],
  flasche: ['Flasche', 1], flaschen: ['Flasche', 1],
  tafel: ['Tafel', 1], tafeln: ['Tafel', 1],
  beutel: ['Beutel', 1],
  kopf: ['Kopf', 1], köpfe: ['Kopf', 1],
  netz: ['Netz', 1],
}

const ZAHL = String.raw`(\d+(?:[.,]\d+)?|\d+\s*[-–]\s*\d+|½|¼|¾)`

function zahl(text: string): number {
  const t = text.trim()
  if (t === '½') return 0.5
  if (t === '¼') return 0.25
  if (t === '¾') return 0.75
  const spanne = t.match(/^(\d+)\s*[-–]\s*(\d+)$/)
  if (spanne) return Number(spanne[2]) // bei "2-3 Kartoffeln" lieber die obere Grenze kaufen
  return Number(t.replace(',', '.'))
}

export function einheitAus(wort: string | undefined): [Einheit, number] | null {
  if (!wort) return null
  return EINHEITEN[wort.toLowerCase()] ?? null
}

function menge(zahlText: string, einheitWort?: string): Menge {
  const e = einheitAus(einheitWort) ?? ['Stk', 1]
  return { wert: zahl(zahlText) * e[1], einheit: e[0] }
}

function aufraeumen(name: string): string {
  return name.replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '').trim()
}

const EINHEIT_RE = String.raw`([a-zäöüß]+\.?)`

/** Zerlegt eine Eingabezeile in Produktname und (optionale) Menge. */
export function parseZeile(eingabe: string): Zeile {
  const text = eingabe.trim()

  // "500 g Pasta", "2 Packungen Tortellini", "2x Reis", "2 große Kartoffeln"
  const vorne = text.match(new RegExp(String.raw`^${ZAHL}\s*${EINHEIT_RE}?\s+(.+)$`, 'i'))
  if (vorne) {
    const [, z, wort, rest] = vorne
    if (wort && einheitAus(wort)) return { name: aufraeumen(rest), menge: menge(z, wort) }
    // Wort ist keine Einheit, gehört also zum Namen ("2 große Kartoffeln")
    const name = wort ? `${wort} ${rest}` : rest
    return { name: aufraeumen(name), menge: menge(z) }
  }
  // "2x Reis" (Zahl direkt mit x verbunden)
  const mal = text.match(/^(\d+)\s*x\s+(.+)$/i)
  if (mal) return { name: aufraeumen(mal[2]), menge: menge(mal[1]) }

  // "Kürbis (1,2kg)", "Gnocchi 509 gr", "Avocados 10", "Kokosmilch 2"
  const hinten = text.match(new RegExp(String.raw`^(.+?)\s*\(?\s*${ZAHL}\s*${EINHEIT_RE}?\s*\)?$`, 'i'))
  if (hinten) {
    const [, rest, z, wort] = hinten
    if (!wort || einheitAus(wort)) return { name: aufraeumen(rest), menge: menge(z, wort) }
  }
  return { name: aufraeumen(text), menge: null }
}
