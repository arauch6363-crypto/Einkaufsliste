// Liest ein Rezept aus einem Foto oder einem Link.
// - Link mit strukturierten Rezeptdaten (schema.org/Recipe, z. B. Chefkoch): ohne KI.
// - Alles andere (Foto, Instagram, Blogs ohne Rezeptdaten): Claude extrahiert.
//
// Antwort: { name, portionen, zutaten: [{name, menge, einheit}] | null, zutaten_text: string[] | null,
//            zubereitung, quelle_url }

import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const EINHEITEN = ['g', 'ml', 'Stk', 'Pck', 'Dose', 'Bund', 'EL', 'TL', 'Glas', 'Becher', 'Zehe', 'Prise', 'Flasche', 'Tafel', 'Beutel', 'Kopf', 'Netz']

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'portionen', 'zutaten', 'zubereitung'],
  properties: {
    name: { type: 'string', description: 'Name des Gerichts auf Deutsch' },
    portionen: { type: ['integer', 'null'], description: 'Für wie viele Portionen das Rezept gilt' },
    zutaten: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'menge', 'einheit'],
        properties: {
          name: { type: 'string', description: 'Zutat ohne Menge, im Singular wenn üblich, auf Deutsch' },
          menge: { type: ['number', 'null'] },
          einheit: { type: ['string', 'null'], enum: [...EINHEITEN, null] },
        },
      },
    },
    zubereitung: { type: ['string', 'null'], description: 'Zubereitungsschritte, nummeriert, auf Deutsch' },
  },
}

const ANWEISUNG = `Du liest Rezepte für eine deutsche Familien-Einkaufsliste aus.
Gib Zutaten mit Menge und Einheit zurück. Rechne kg in g und l in ml um. Stückzahlen bekommen die Einheit "Stk".
Zutaten ohne Mengenangabe ("Salz", "etwas Öl") bekommen menge und einheit null.
Übersetze fremdsprachige Rezepte ins Deutsche. Wenn kein Rezept erkennbar ist, gib leere Zutaten zurück.`

const anthropic = new Anthropic() // liest ANTHROPIC_API_KEY aus den Function-Secrets

async function mitClaude(inhalt: Anthropic.Beta.BetaContentBlockParam[]) {
  const antwort = await anthropic.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: ANWEISUNG,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: inhalt }],
  })
  if (antwort.stop_reason === 'refusal') throw new Error('Das Rezept konnte nicht gelesen werden.')
  const text = antwort.content.find((b) => b.type === 'text')
  if (!text || text.type !== 'text') throw new Error('Keine Antwort erhalten.')
  return JSON.parse(text.text)
}

interface JsonLdRezept {
  name?: string
  recipeYield?: string | number | (string | number)[]
  recipeIngredient?: string[]
  recipeInstructions?: unknown
}

function findeRezept(knoten: unknown): JsonLdRezept | null {
  if (!knoten || typeof knoten !== 'object') return null
  if (Array.isArray(knoten)) {
    for (const k of knoten) {
      const r = findeRezept(k)
      if (r) return r
    }
    return null
  }
  const o = knoten as Record<string, unknown>
  const typ = o['@type']
  if (typ === 'Recipe' || (Array.isArray(typ) && typ.includes('Recipe'))) return o as JsonLdRezept
  return findeRezept(o['@graph'])
}

function anleitungText(i: unknown): string | null {
  if (!i) return null
  if (typeof i === 'string') return i.trim()
  if (Array.isArray(i)) {
    const schritte = i.flatMap((s) => {
      if (typeof s === 'string') return [s]
      const o = s as Record<string, unknown>
      if (o.itemListElement) return [anleitungText(o.itemListElement) ?? '']
      return [String(o.text ?? '')]
    })
    return schritte.filter(Boolean).map((s, n) => `${n + 1}. ${s.trim()}`).join('\n')
  }
  return null
}

function portionenAus(y: JsonLdRezept['recipeYield']): number | null {
  const wert = Array.isArray(y) ? y[0] : y
  const m = String(wert ?? '').match(/\d+/)
  return m ? Number(m[0]) : null
}

function sichtbarerText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 60000)
}

function metaInhalt(html: string, name: string): string | null {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']*)["']`, 'i'))
  return m ? m[1] : null
}

async function ausLink(url: string) {
  const antwort = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Rezept-Import)', 'Accept-Language': 'de' } })
  if (!antwort.ok) throw new Error(`Seite nicht erreichbar (${antwort.status})`)
  const html = await antwort.text()

  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const r = findeRezept(JSON.parse(m[1]))
      if (r?.recipeIngredient?.length) {
        return {
          name: r.name ?? null,
          portionen: portionenAus(r.recipeYield),
          zutaten: null,
          zutaten_text: r.recipeIngredient,
          zubereitung: anleitungText(r.recipeInstructions),
          quelle_url: url,
        }
      }
    } catch {
      // ungültiges JSON-LD überspringen
    }
  }

  // Kein strukturiertes Rezept (z. B. Instagram): Titel, Beschreibung und Seitentext an Claude
  const kontext = [
    `Quelle: ${url}`,
    `Titel: ${metaInhalt(html, 'og:title') ?? ''}`,
    `Beschreibung: ${metaInhalt(html, 'og:description') ?? ''}`,
    `Seitentext: ${sichtbarerText(html)}`,
  ].join('\n')
  const r = await mitClaude([{ type: 'text', text: `Lies das Rezept aus dieser Webseite aus:\n\n${kontext}` }])
  return { ...r, zutaten_text: null, quelle_url: url }
}

async function ausFoto(base64: string, mediaType: string) {
  const r = await mitClaude([
    { type: 'image', source: { type: 'base64', media_type: mediaType as 'image/jpeg', data: base64 } },
    { type: 'text', text: 'Lies das Rezept auf diesem Foto aus (z. B. eine Kochbuchseite).' },
  ])
  return { ...r, zutaten_text: null, quelle_url: null }
}

async function istHaushalt(req: Request): Promise<boolean> {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data } = await sb.rpc('ist_haushalt')
  return data === true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
  try {
    if (!(await istHaushalt(req))) return json({ fehler: 'Nicht berechtigt' }, 403)
    const body = await req.json()
    if (body.art === 'link' && typeof body.url === 'string') return json(await ausLink(body.url))
    if (body.art === 'foto' && typeof body.bild === 'string') return json(await ausFoto(body.bild, body.media_type ?? 'image/jpeg'))
    return json({ fehler: 'Unbekannte Anfrage' }, 400)
  } catch (e) {
    return json({ fehler: e instanceof Error ? e.message : String(e) }, 500)
  }
})
