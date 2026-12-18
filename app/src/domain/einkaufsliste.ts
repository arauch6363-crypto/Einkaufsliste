// Die Einkaufsliste als Sammlung von Anteilen. Ein Artikel ist kein gespeichertes Objekt,
// sondern die Gruppe aller offenen Anteile mit demselben Produkt-Schlüssel.

import type { Einheit, Menge } from './menge'
import { produktKey, type Kategorie } from './produkt'

export interface Anteil {
  id: string
  produkt_key: string
  name: string
  menge: number | null
  einheit: Einheit | null
  kategorie: Kategorie
  gericht_id: string | null
  gericht_name: string | null
  portionen: number | null
  abgehakt: boolean
  abgeschlossen_am: string | null
  erstellt_am: string
}

export interface Artikel {
  key: string
  name: string
  kategorie: Kategorie
  mengen: Menge[]
  /** Mindestens ein Anteil ohne Mengenangabe ("+ etwas"). */
  ohneMenge: boolean
  abgehakt: boolean
  anteile: Anteil[]
  gerichte: string[]
}

export interface Produkt {
  key: string
  kategorie: Kategorie | null
  vorrat: boolean
}

/** Fasst die offenen (nicht abgeschlossenen) Anteile zu Artikeln zusammen. */
export function aggregiere(anteile: Anteil[], produkte: Map<string, Produkt> = new Map()): Artikel[] {
  const gruppen = new Map<string, Anteil[]>()
  for (const a of anteile) {
    if (a.abgeschlossen_am) continue
    const liste = gruppen.get(a.produkt_key) ?? []
    liste.push(a)
    gruppen.set(a.produkt_key, liste)
  }
  const artikel: Artikel[] = []
  for (const [key, gruppe] of gruppen) {
    gruppe.sort((x, y) => x.erstellt_am.localeCompare(y.erstellt_am))
    const summen = new Map<Einheit, number>()
    let ohneMenge = false
    for (const a of gruppe) {
      if (a.menge == null || a.einheit == null) ohneMenge = true
      else summen.set(a.einheit, (summen.get(a.einheit) ?? 0) + a.menge)
    }
    const gerichte = [...new Set(gruppe.map((a) => a.gericht_name).filter((g): g is string => !!g))]
    artikel.push({
      key,
      name: gruppe[0].name,
      kategorie: produkte.get(key)?.kategorie ?? gruppe[0].kategorie,
      mengen: [...summen].map(([einheit, wert]) => ({ wert, einheit })),
      ohneMenge,
      abgehakt: gruppe.every((a) => a.abgehakt),
      anteile: gruppe,
      gerichte,
    })
  }
  return artikel
}

function zahlText(wert: number): string {
  const gerundet = Math.round(wert * 100) / 100
  return gerundet.toLocaleString('de-DE', { maximumFractionDigits: 2 })
}

export function mengeText(m: Menge): string {
  if (m.einheit === 'g' && m.wert >= 1000) return `${zahlText(m.wert / 1000)} kg`
  if (m.einheit === 'ml' && m.wert >= 1000) return `${zahlText(m.wert / 1000)} l`
  return `${zahlText(m.wert)} ${m.einheit}`
}

/** "200 g + 3 Stk + etwas" */
export function artikelMengeText(a: Pick<Artikel, 'mengen' | 'ohneMenge'>): string {
  const teile = a.mengen.map(mengeText)
  if (a.ohneMenge && teile.length > 0) teile.push('etwas')
  return teile.join(' + ')
}

/** Skaliert eine Rezeptmenge auf die gewünschte Portionenzahl, mit sinnvoller Rundung. */
export function skaliere(m: Menge, vonPortionen: number, aufPortionen: number): Menge {
  if (vonPortionen <= 0 || vonPortionen === aufPortionen) return m
  const roh = (m.wert * aufPortionen) / vonPortionen
  let wert: number
  if (m.einheit === 'g' || m.einheit === 'ml') wert = roh >= 50 ? Math.round(roh / 5) * 5 : Math.round(roh)
  else wert = Math.ceil(roh * 2) / 2 // Stück, Dosen, EL ... auf halbe aufrunden
  return { wert, einheit: m.einheit }
}

export function neuerKey(name: string): string {
  return produktKey(name)
}

/** Sortiert Artikel nach Kategorie-Reihenfolge, abgehakte ans Ende. */
export function sortiere(artikel: Artikel[], reihenfolge: readonly string[]): Artikel[] {
  const rang = (k: string) => {
    const i = reihenfolge.indexOf(k)
    return i === -1 ? reihenfolge.length : i
  }
  return [...artikel].sort(
    (a, b) =>
      Number(a.abgehakt) - Number(b.abgehakt) ||
      rang(a.kategorie) - rang(b.kategorie) ||
      a.name.localeCompare(b.name, 'de'),
  )
}
