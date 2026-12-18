// Versteht gemischte Text- oder Spracheingaben wie
// "Nasi goreng für 4, 2 Avocados, Milch und Müllbeutel".

import type { Gericht } from './gericht'
import { parseZeile, type Zeile } from './menge'

export type Eingabeteil =
  | { typ: 'gericht'; gericht: Gericht; portionen: number | null; text: string }
  | { typ: 'artikel'; zeile: Zeile; text: string }

function normal(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9ß ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const ZAHLWORTE: Record<string, number> = {
  eins: 1, ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6,
  sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12,
}

/** Ersetzt ausgeschriebene Zahlen (aus der Spracherkennung) durch Ziffern. */
function ziffern(text: string): string {
  return text.replace(/\b([a-zäöü]+)\b/gi, (w) => {
    const z = ZAHLWORTE[w.toLowerCase()]
    return z != null ? String(z) : w
  })
}

const FUELLWOERTER = new Set(['mit', 'und', 'an', 'auf', 'in', 'aus', 'vom', 'von', 'der', 'die', 'das', 'dem', 'den'])

function woerter(s: string): string[] {
  return normal(s).split(' ').filter((w) => w && !FUELLWOERTER.has(w))
}

/**
 * Findet das Gericht, das zum Text passt: exakter Name, oder alle Wörter des Texts
 * kommen als ganze Wörter im Gerichtsnamen vor und decken mindestens 2/3 davon ab.
 */
export function findeGericht(text: string, gerichte: Gericht[]): Gericht | null {
  const t = normal(text)
  if (t.length < 3) return null
  const aktiv = gerichte.filter((g) => !g.geloescht)
  const exakt = aktiv.find((g) => normal(g.name) === t)
  if (exakt) return exakt
  const tw = woerter(text)
  if (tw.length === 0) return null
  const kandidaten = aktiv.filter((g) => {
    const gw = woerter(g.name)
    return gw.length > 0 && tw.every((w) => gw.includes(w)) && tw.length / gw.length >= 2 / 3
  })
  if (kandidaten.length === 0) return null
  kandidaten.sort((a, b) => Number(b.zutaten.length > 0) - Number(a.zutaten.length > 0) || a.name.length - b.name.length)
  return kandidaten[0]
}

const FUER = /^(.*?)\s+f(?:ü|ue)r\s+(\d+)(?:\s*(?:personen|portionen|leute))?$/i

function alsGericht(teil: string, gerichte: Gericht[]): Eingabeteil | null {
  const fuer = teil.match(FUER)
  const gericht = findeGericht(fuer ? fuer[1] : teil, gerichte)
  return gericht ? { typ: 'gericht', gericht, portionen: fuer ? Number(fuer[2]) : null, text: teil } : null
}

/** Zerlegt eine Eingabe in Gerichte und einzelne Artikel. */
export function zerlegeEingabe(text: string, gerichte: Gericht[]): Eingabeteil[] {
  const ergebnis: Eingabeteil[] = []
  const grob = ziffern(text).split(/\n|,|;/).map((t) => t.trim()).filter(Boolean)
  for (const teil of grob) {
    // Erst den ganzen Teil als Gericht versuchen ("Nudeln mit Spinat und Feta"), dann an "und" trennen.
    const ganz = alsGericht(teil, gerichte)
    if (ganz) {
      ergebnis.push(ganz)
      continue
    }
    for (const stueck of teil.split(/\bund\b|\bsowie\b/i).map((t) => t.trim()).filter(Boolean)) {
      ergebnis.push(alsGericht(stueck, gerichte) ?? { typ: 'artikel', zeile: parseZeile(stueck), text: stueck })
    }
  }
  return ergebnis
}
