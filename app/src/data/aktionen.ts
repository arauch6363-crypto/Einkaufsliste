// Was man in der App tun kann, übersetzt in Änderungen am Store.

import { KATEGORIEN } from '../domain/produkt'
import { produktKey, type Kategorie } from '../domain/produkt'
import type { Anteil, Artikel, Produkt } from '../domain/einkaufsliste'
import { anteileFuerGericht, kategorieFuer, type Gericht, type Zutat } from '../domain/gericht'
import type { Zeile } from '../domain/menge'
import type { Store } from './store'

const jetzt = () => new Date().toISOString()
export const neueId = () => crypto.randomUUID()

export function produkte(store: Store): Map<string, Produkt> {
  return new Map(Object.entries(store.zustand.produkt))
}

export function einstellung<T>(store: Store, key: string, standard: T): T {
  const e = store.zustand.einstellung[key]
  return e ? (e.wert as T) : standard
}

export function setzeEinstellung(store: Store, key: string, wert: unknown) {
  store.upsert('einstellung', { key, wert })
}

export const kategorieReihenfolge = (store: Store) => einstellung<string[]>(store, 'kategorien', [...KATEGORIEN])
export const standardPortionen = (store: Store) => einstellung<number>(store, 'portionen', 4)

function neuerAnteil(teil: Omit<Anteil, 'id' | 'erstellt_am'>): Anteil {
  return { ...teil, id: neueId(), erstellt_am: jetzt() }
}

export function artikelHinzufuegen(store: Store, zeile: Zeile) {
  const p = produkte(store)
  store.upsert(
    'anteil',
    neuerAnteil({
      produkt_key: produktKey(zeile.name),
      name: zeile.name,
      menge: zeile.menge?.wert ?? null,
      einheit: zeile.menge?.einheit ?? null,
      kategorie: kategorieFuer(zeile.name, p),
      gericht_id: null,
      gericht_name: null,
      portionen: null,
      abgehakt: false,
      abgeschlossen_am: null,
    }),
  )
}

/** Setzt die Zutaten eines Gerichts auf die Liste. Gibt die Vorräte zurück, nach denen gefragt werden soll. */
export function gerichtAufListe(store: Store, g: Gericht, portionen: number): Zutat[] {
  const { anteile, vorratFragen } = anteileFuerGericht(g, portionen, produkte(store))
  store.upsert('anteil', ...anteile.map(neuerAnteil))
  return vorratFragen
}

export function vorratAufListe(store: Store, g: Gericht, z: Zutat) {
  store.upsert(
    'anteil',
    neuerAnteil({
      produkt_key: produktKey(z.name),
      name: z.name,
      menge: null,
      einheit: null,
      kategorie: kategorieFuer(z.name, produkte(store)),
      gericht_id: g.id,
      gericht_name: g.name,
      portionen: null,
      abgehakt: false,
      abgeschlossen_am: null,
    }),
  )
}

export function gerichtAufDerListe(store: Store, gerichtId: string): boolean {
  return Object.values(store.zustand.anteil).some((a) => a.gericht_id === gerichtId)
}

/** Nimmt nur die Anteile dieses Gerichts von der Liste; andere Mengen desselben Produkts bleiben. */
export function gerichtVonListe(store: Store, gerichtId: string) {
  const ids = Object.values(store.zustand.anteil)
    .filter((a) => a.gericht_id === gerichtId)
    .map((a) => a.id)
  store.loeschen('anteil', ...ids)
}

export function abhaken(store: Store, artikel: Artikel, abgehakt: boolean) {
  store.upsert('anteil', ...artikel.anteile.map((a) => ({ ...a, abgehakt })))
}

export function artikelLoeschen(store: Store, artikel: Artikel) {
  store.loeschen('anteil', ...artikel.anteile.map((a) => a.id))
}

export function anteilLoeschen(store: Store, id: string) {
  store.loeschen('anteil', id)
}

function produktAktualisieren(store: Store, key: string, teil: Partial<Produkt>) {
  const alt = store.zustand.produkt[key] ?? { key, kategorie: null, vorrat: false }
  store.upsert('produkt', { ...alt, ...teil })
}

/** Merkt sich die Kategorie für dieses Produkt und ordnet die offenen Anteile um. */
export function kategorieSetzen(store: Store, key: string, kategorie: Kategorie) {
  produktAktualisieren(store, key, { kategorie })
  const offen = Object.values(store.zustand.anteil).filter((a) => a.produkt_key === key)
  store.upsert('anteil', ...offen.map((a) => ({ ...a, kategorie })))
}

export function vorratSetzen(store: Store, key: string, vorrat: boolean) {
  produktAktualisieren(store, key, { vorrat })
}

/** Abgehakte Artikel verlassen die Liste und landen in der Einkaufshistorie. */
export function einkaufAbschliessen(store: Store) {
  const zeit = jetzt()
  const erledigt = Object.values(store.zustand.anteil).filter((a) => a.abgehakt)
  store.upsert('anteil', ...erledigt.map((a) => ({ ...a, abgeschlossen_am: zeit })))
}

export function leeresGericht(name = ''): Gericht {
  return {
    id: neueId(), name, quelle_url: null, quelle_buch: null, quelle_seite: null, kochtag: null,
    portionen: null, zutaten: [], zubereitung: null, notiz: null, erstellt_am: jetzt(), geloescht: false,
  }
}

export function gerichtSpeichern(store: Store, g: Gericht) {
  store.upsert('gericht', g)
}

export function gerichtLoeschen(store: Store, g: Gericht) {
  store.upsert('gericht', { ...g, geloescht: true })
}

interface SeedGericht {
  name: string
  buch?: string
  seite?: string
  url?: string
  notiz?: string
}

/** Übernimmt die bereinigte Gerichteliste aus FamilyWall (nur Gerichte, die es noch nicht gibt). */
export function gerichteImportieren(store: Store, liste: SeedGericht[]) {
  const vorhanden = new Set(Object.values(store.zustand.gericht).map((g) => g.name.toLowerCase()))
  const neu = liste
    .filter((s) => !vorhanden.has(s.name.toLowerCase()))
    .map((s) => ({
      ...leeresGericht(s.name),
      quelle_buch: s.buch ?? null,
      quelle_seite: s.seite ?? null,
      quelle_url: s.url ?? null,
      notiz: s.notiz ?? null,
    }))
  store.upsert('gericht', ...neu)
  return neu.length
}
