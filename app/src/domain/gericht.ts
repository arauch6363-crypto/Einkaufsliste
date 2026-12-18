import type { Anteil, Produkt } from './einkaufsliste'
import { skaliere } from './einkaufsliste'
import type { Einheit } from './menge'
import { kategorieRaten, produktKey, type Kategorie } from './produkt'

export interface Zutat {
  name: string
  menge: number | null
  einheit: Einheit | null
}

export interface Gericht {
  id: string
  name: string
  quelle_url: string | null
  quelle_buch: string | null
  quelle_seite: string | null
  kochtag: string | null
  /** Für wie viele Portionen die Zutaten gelten. null = kein Rezept. */
  portionen: number | null
  zutaten: Zutat[]
  zubereitung: string | null
  notiz: string | null
  erstellt_am: string
  geloescht: boolean
}

export function hatRezept(g: Gericht): boolean {
  return g.portionen != null && g.zutaten.length > 0
}

export function quelleText(g: Pick<Gericht, 'quelle_buch' | 'quelle_seite' | 'quelle_url'>): string | null {
  if (g.quelle_buch) return g.quelle_seite ? `${g.quelle_buch}, S. ${g.quelle_seite}` : g.quelle_buch
  if (g.quelle_url) {
    try {
      return new URL(g.quelle_url).hostname.replace(/^www\./, '')
    } catch {
      return g.quelle_url
    }
  }
  return null
}

export interface Neuanteile {
  anteile: Omit<Anteil, 'id' | 'erstellt_am'>[]
  /** Zutaten, die als Vorrat markiert sind: nur nach Rückfrage auf die Liste. */
  vorratFragen: Zutat[]
}

/** Rechnet ein Gericht in Anteile für die Einkaufsliste um. */
export function anteileFuerGericht(
  g: Gericht,
  portionen: number,
  produkte: Map<string, Produkt>,
): Neuanteile {
  const anteile: Neuanteile['anteile'] = []
  const vorratFragen: Zutat[] = []
  for (const z of g.zutaten) {
    const key = produktKey(z.name)
    const produkt = produkte.get(key)
    if (produkt?.vorrat) {
      vorratFragen.push(z)
      continue
    }
    const m = z.menge != null && z.einheit ? skaliere({ wert: z.menge, einheit: z.einheit }, g.portionen ?? portionen, portionen) : null
    anteile.push({
      produkt_key: key,
      name: z.name,
      menge: m?.wert ?? null,
      einheit: m?.einheit ?? null,
      kategorie: kategorieFuer(z.name, produkte),
      gericht_id: g.id,
      gericht_name: g.name,
      portionen,
      abgehakt: false,
      abgeschlossen_am: null,
    })
  }
  return { anteile, vorratFragen }
}

export function kategorieFuer(name: string, produkte: Map<string, Produkt>): Kategorie {
  return produkte.get(produktKey(name))?.kategorie ?? kategorieRaten(name)
}
