import type { Zutat } from '../domain/gericht'
import { parseZeile } from '../domain/menge'
import { supabase } from './supabase'

export interface ImportErgebnis {
  name: string | null
  portionen: number | null
  zutaten: Zutat[]
  zubereitung: string | null
  quelle_url: string | null
}

interface Antwort extends Omit<ImportErgebnis, 'zutaten'> {
  zutaten: Zutat[] | null
  zutaten_text: string[] | null
  fehler?: string
}

async function aufrufen(body: Record<string, string>): Promise<ImportErgebnis> {
  if (!supabase) throw new Error('Foto- und Link-Import brauchen die Server-Verbindung (Supabase). Im Demo-Modus nicht verfügbar.')
  const { data, error } = await supabase.functions.invoke<Antwort>('rezept-import', { body })
  if (error) throw new Error(error.message)
  if (!data || data.fehler) throw new Error(data?.fehler ?? 'Unbekannter Fehler')
  // Strukturierte Rezeptdaten liefern Textzeilen ("200 g Mehl"), die wir hier selbst zerlegen
  const zutaten =
    data.zutaten ??
    (data.zutaten_text ?? []).map((t) => {
      const z = parseZeile(t)
      return { name: z.name, menge: z.menge?.wert ?? null, einheit: z.menge?.einheit ?? null }
    })
  return { name: data.name, portionen: data.portionen, zutaten, zubereitung: data.zubereitung, quelle_url: data.quelle_url }
}

export const rezeptAusLink = (url: string) => aufrufen({ art: 'link', url })

/** Verkleinert das Foto vor dem Hochladen (schneller, günstiger, gleiche Lesbarkeit). */
async function verkleinern(datei: File, maxKante = 1600): Promise<string> {
  const bild = await createImageBitmap(datei)
  const faktor = Math.min(1, maxKante / Math.max(bild.width, bild.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bild.width * faktor)
  canvas.height = Math.round(bild.height * faktor)
  canvas.getContext('2d')!.drawImage(bild, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
}

export async function rezeptAusFoto(datei: File) {
  return aufrufen({ art: 'foto', bild: await verkleinern(datei), media_type: 'image/jpeg' })
}
