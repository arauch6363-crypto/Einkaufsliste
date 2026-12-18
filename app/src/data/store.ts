// Lokaler Zustand aller Tabellen, offline-fähig:
// - jede Änderung wird sofort lokal angewendet und in localStorage gespeichert,
// - ausstehende Änderungen liegen in einer Warteschlange (outbox), bis der Server sie bestätigt,
// - Änderungen des anderen kommen per Echtzeit-Abo herein.

import type { Anteil, Produkt } from '../domain/einkaufsliste'
import type { Gericht } from '../domain/gericht'

export interface Einstellung {
  key: string
  wert: unknown
}

export interface Tabellen {
  gericht: Record<string, Gericht>
  anteil: Record<string, Anteil>
  produkt: Record<string, Produkt>
  einstellung: Record<string, Einstellung>
}

export type Tabelle = keyof Tabellen
type Zeile<T extends Tabelle> = Tabellen[T][string]

export const PRIMAERSCHLUESSEL: { [T in Tabelle]: string } = {
  gericht: 'id',
  anteil: 'id',
  produkt: 'key',
  einstellung: 'key',
}

export type Aenderung =
  | { tabelle: Tabelle; typ: 'upsert'; zeile: Record<string, unknown> }
  | { tabelle: Tabelle; typ: 'delete'; id: string }

export interface Backend {
  laden(): Promise<Tabellen>
  senden(aenderungen: Aenderung[]): Promise<void>
  abonnieren(aufAenderung: (a: Aenderung) => void): () => void
}

export function leereTabellen(): Tabellen {
  return { gericht: {}, anteil: {}, produkt: {}, einstellung: {} }
}

function pk(a: Aenderung): string {
  return a.typ === 'delete' ? a.id : String(a.zeile[PRIMAERSCHLUESSEL[a.tabelle]])
}

export function anwenden(t: Tabellen, aenderungen: Aenderung[]): Tabellen {
  const neu: Tabellen = { ...t }
  const kopiert = new Set<Tabelle>()
  for (const a of aenderungen) {
    if (!kopiert.has(a.tabelle)) {
      ;(neu as Record<Tabelle, unknown>)[a.tabelle] = { ...t[a.tabelle] }
      kopiert.add(a.tabelle)
    }
    const tabelle = neu[a.tabelle] as Record<string, unknown>
    // Abgeschlossene Anteile wandern in die Einkaufshistorie (nur auf dem Server) und verlassen die Liste
    const archiviert = a.typ === 'upsert' && a.tabelle === 'anteil' && a.zeile.abgeschlossen_am
    if (a.typ === 'delete' || archiviert) delete tabelle[pk(a)]
    else tabelle[pk(a)] = a.zeile
  }
  return neu
}

export type SyncStatus = 'lokal' | 'synchron' | 'offline' | 'sendet'

interface Gespeichert {
  tabellen: Tabellen
  outbox: Aenderung[]
}

export class Store {
  private tabellen: Tabellen
  private outbox: Aenderung[]
  private hoerer = new Set<() => void>()
  private abmelden: (() => void) | null = null
  private sendetGerade = false
  status: SyncStatus

  private backend: Backend | null
  private speicherKey: string

  constructor(backend: Backend | null, speicherKey: string) {
    this.backend = backend
    this.speicherKey = speicherKey
    const roh = localStorage.getItem(speicherKey)
    const gespeichert: Gespeichert | null = roh ? JSON.parse(roh) : null
    this.tabellen = gespeichert?.tabellen ?? leereTabellen()
    this.outbox = gespeichert?.outbox ?? []
    this.status = backend ? 'offline' : 'lokal'
  }

  get zustand(): Tabellen {
    return this.tabellen
  }

  abonnieren = (f: () => void) => {
    this.hoerer.add(f)
    return () => this.hoerer.delete(f)
  }

  private melden() {
    localStorage.setItem(this.speicherKey, JSON.stringify({ tabellen: this.tabellen, outbox: this.outbox }))
    this.hoerer.forEach((f) => f())
  }

  async start() {
    if (!this.backend) return
    window.addEventListener('online', () => void this.synchronisieren())
    this.abmelden = this.backend.abonnieren((a) => {
      // Eigene, noch nicht bestätigte Änderungen haben Vorrang vor dem Echo vom Server
      if (this.outbox.some((o) => o.tabelle === a.tabelle && pk(o) === pk(a))) return
      this.tabellen = anwenden(this.tabellen, [a])
      this.melden()
    })
    await this.synchronisieren()
  }

  stop() {
    this.abmelden?.()
  }

  /** Sendet die Warteschlange und lädt danach den Serverstand neu. */
  async synchronisieren() {
    if (!this.backend || this.sendetGerade) return
    this.sendetGerade = true
    try {
      if (this.outbox.length > 0) {
        this.status = 'sendet'
        this.melden()
        const paket = [...this.outbox]
        await this.backend.senden(paket)
        this.outbox = this.outbox.slice(paket.length)
      }
      const server = await this.backend.laden()
      // Was inzwischen lokal neu dazukam, über den Serverstand legen
      this.tabellen = anwenden(server, this.outbox)
      this.status = this.outbox.length ? 'offline' : 'synchron'
    } catch (e) {
      console.warn('Synchronisieren fehlgeschlagen, später erneut', e)
      this.status = 'offline'
      setTimeout(() => void this.synchronisieren(), 15000)
    } finally {
      this.sendetGerade = false
      this.melden()
    }
  }

  aendern(aenderungen: Aenderung[]) {
    if (aenderungen.length === 0) return
    this.tabellen = anwenden(this.tabellen, aenderungen)
    if (this.backend) this.outbox.push(...aenderungen)
    this.melden()
    if (this.backend) void this.senden()
  }

  private async senden() {
    if (!this.backend || this.sendetGerade || !navigator.onLine) {
      if (this.backend) this.status = 'offline'
      return
    }
    this.sendetGerade = true
    try {
      while (this.outbox.length > 0) {
        this.status = 'sendet'
        const paket = [...this.outbox]
        await this.backend.senden(paket)
        this.outbox = this.outbox.slice(paket.length)
      }
      this.status = 'synchron'
    } catch (e) {
      console.warn('Senden fehlgeschlagen, bleibt in der Warteschlange', e)
      this.status = 'offline'
      setTimeout(() => void this.synchronisieren(), 15000)
    } finally {
      this.sendetGerade = false
      this.melden()
    }
  }

  upsert<T extends Tabelle>(tabelle: T, ...zeilen: Zeile<T>[]) {
    this.aendern(zeilen.map((zeile) => ({ tabelle, typ: 'upsert', zeile: zeile as unknown as Record<string, unknown> })))
  }

  loeschen(tabelle: Tabelle, ...ids: string[]) {
    this.aendern(ids.map((id) => ({ tabelle, typ: 'delete', id })))
  }
}
