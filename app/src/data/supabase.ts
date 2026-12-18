import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { leereTabellen, PRIMAERSCHLUESSEL, type Aenderung, type Backend, type Tabelle, type Tabellen } from './store'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null im Demo-Modus (ohne Supabase-Zugangsdaten): dann bleibt alles lokal auf dem Gerät. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

const TABELLEN: Tabelle[] = ['gericht', 'anteil', 'produkt', 'einstellung']

export class SupabaseBackend implements Backend {
  private sb: SupabaseClient

  constructor(sb: SupabaseClient) {
    this.sb = sb
  }

  async laden(): Promise<Tabellen> {
    const t = leereTabellen()
    await Promise.all(
      TABELLEN.map(async (tabelle) => {
        // Abgeschlossene Einkäufe bleiben auf dem Server (Einkaufshistorie), werden aber nicht geladen
        let q = this.sb.from(tabelle).select('*')
        if (tabelle === 'anteil') q = q.is('abgeschlossen_am', null)
        const { data, error } = await q
        if (error) throw error
        const ziel = t[tabelle] as Record<string, unknown>
        for (const zeile of data ?? []) ziel[String(zeile[PRIMAERSCHLUESSEL[tabelle]])] = zeile
      }),
    )
    return t
  }

  async senden(aenderungen: Aenderung[]): Promise<void> {
    // In Reihenfolge senden, aufeinanderfolgende gleichartige Änderungen gebündelt
    let i = 0
    while (i < aenderungen.length) {
      const a = aenderungen[i]
      let j = i
      while (j < aenderungen.length && aenderungen[j].tabelle === a.tabelle && aenderungen[j].typ === a.typ) j++
      const block = aenderungen.slice(i, j)
      const schluessel = PRIMAERSCHLUESSEL[a.tabelle]
      if (a.typ === 'upsert') {
        // Letzter Stand pro Zeile genügt
        const proId = new Map<string, Record<string, unknown>>()
        for (const b of block) if (b.typ === 'upsert') proId.set(String(b.zeile[schluessel]), b.zeile)
        const { error } = await this.sb.from(a.tabelle).upsert([...proId.values()], { onConflict: schluessel })
        if (error) throw error
      } else {
        const ids = block.map((b) => (b.typ === 'delete' ? b.id : ''))
        const { error } = await this.sb.from(a.tabelle).delete().in(schluessel, ids)
        if (error) throw error
      }
      i = j
    }
  }

  abonnieren(aufAenderung: (a: Aenderung) => void): () => void {
    const kanal = this.sb.channel('alles')
    for (const tabelle of TABELLEN) {
      kanal.on('postgres_changes', { event: '*', schema: 'public', table: tabelle }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as Record<string, unknown>)[PRIMAERSCHLUESSEL[tabelle]]
          if (id != null) aufAenderung({ tabelle, typ: 'delete', id: String(id) })
        } else {
          const zeile = p.new as Record<string, unknown>
          // Abgeschlossene Anteile gehören in die Historie, nicht auf die Liste
          if (tabelle === 'anteil' && zeile.abgeschlossen_am) {
            aufAenderung({ tabelle, typ: 'delete', id: String(zeile.id) })
          } else aufAenderung({ tabelle, typ: 'upsert', zeile })
        }
      })
    }
    kanal.subscribe()
    return () => void this.sb.removeChannel(kanal)
  }
}
