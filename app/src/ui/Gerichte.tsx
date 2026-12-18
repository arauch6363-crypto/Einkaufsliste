import { useMemo, useRef, useState } from 'react'
import * as A from '../data/aktionen'
import { rezeptAusFoto, rezeptAusLink, type ImportErgebnis } from '../data/rezeptImport'
import { useStore } from '../data/useStore'
import { mengeText, skaliere } from '../domain/einkaufsliste'
import { hatRezept, quelleText, type Gericht, type Zutat } from '../domain/gericht'
import { parseZeile } from '../domain/menge'

export function Gerichte() {
  const [zustand] = useStore()
  const [suche, setSuche] = useState('')
  const [offenId, setOffenId] = useState<string | null>(null)
  const [neu, setNeu] = useState(false)

  const gerichte = useMemo(() => {
    const s = suche.trim().toLowerCase()
    return Object.values(zustand.gericht)
      .filter((g) => !g.geloescht && (!s || g.name.toLowerCase().includes(s) || (g.quelle_buch ?? '').toLowerCase().includes(s)))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  }, [zustand.gericht, suche])
  const aufListe = useMemo(() => new Set(Object.values(zustand.anteil).map((a) => a.gericht_id)), [zustand.anteil])

  const offen = offenId ? zustand.gericht[offenId] : null
  if (offen) return <GerichtSeite gericht={offen} onZurueck={() => setOffenId(null)} />

  return (
    <div className="seite">
      <div className="eingabe">
        <input value={suche} onChange={(e) => setSuche(e.target.value)} placeholder={`${gerichte.length} Gerichte durchsuchen`} />
        <button onClick={() => setNeu(true)} aria-label="Neues Gericht">+</button>
      </div>
      <ul className="gerichte">
        {gerichte.map((g) => (
          <li key={g.id}>
            <button onClick={() => setOffenId(g.id)}>
              <span className="name">
                {g.name} {aufListe.has(g.id) && <span title="auf der Einkaufsliste">🛒</span>}
              </span>
              <span className="herkunft">
                {[hatRezept(g) ? 'Rezept' : null, quelleText(g), g.kochtag ? `🗓 ${datum(g.kochtag)}` : null].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {neu && (
        <NeuesGericht
          onFertig={(g) => {
            setNeu(false)
            if (g) setOffenId(g.id)
          }}
        />
      )}
    </div>
  )
}

function datum(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })
}

/** Übernimmt ein Import-Ergebnis in ein (neues oder bestehendes) Gericht. */
function mitImport(g: Gericht, r: ImportErgebnis): Gericht {
  return {
    ...g,
    name: g.name || r.name || 'Neues Gericht',
    portionen: r.portionen ?? g.portionen ?? 4,
    zutaten: r.zutaten.length ? r.zutaten : g.zutaten,
    zubereitung: r.zubereitung ?? g.zubereitung,
    quelle_url: r.quelle_url ?? g.quelle_url,
  }
}

function ImportKnoepfe(props: { onErgebnis: (r: ImportErgebnis) => void }) {
  const [laeuft, setLaeuft] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const dateiRef = useRef<HTMLInputElement>(null)

  async function ausfuehren(was: string, f: () => Promise<ImportErgebnis>) {
    setFehler(null)
    setLaeuft(was)
    try {
      props.onErgebnis(await f())
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaeuft(null)
    }
  }

  return (
    <div>
      <div className="knoepfe">
        <button onClick={() => dateiRef.current?.click()} disabled={!!laeuft}>📷 Rezept fotografieren</button>
        <button
          disabled={!!laeuft}
          onClick={() => {
            const url = prompt('Link zum Rezept (Chefkoch, Instagram, Blog …)')
            if (url) void ausfuehren('Link', () => rezeptAusLink(url.trim()))
          }}
        >
          🔗 Aus Link
        </button>
      </div>
      <input
        ref={dateiRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const datei = e.target.files?.[0]
          e.target.value = ''
          if (datei) void ausfuehren('Foto', () => rezeptAusFoto(datei))
        }}
      />
      {laeuft && <p className="leise-text">{laeuft} wird gelesen …</p>}
      {fehler && <p className="fehler">{fehler}</p>}
    </div>
  )
}

function NeuesGericht(props: { onFertig: (g: Gericht | null) => void }) {
  const [, store] = useStore()
  const [name, setName] = useState('')
  const anlegen = (g: Gericht) => {
    A.gerichtSpeichern(store, g)
    props.onFertig(g)
  }
  return (
    <div className="blatt-hintergrund" onClick={() => props.onFertig(null)}>
      <div className="blatt" onClick={(e) => e.stopPropagation()}>
        <h2>Neues Gericht</h2>
        <ImportKnoepfe onErgebnis={(r) => anlegen(mitImport(A.leeresGericht(), r))} />
        <p className="leise-text">… oder nur mit Namen anlegen:</p>
        <form
          className="eingabe"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) anlegen(A.leeresGericht(name.trim()))
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name des Gerichts" />
          <button type="submit" disabled={!name.trim()}>OK</button>
        </form>
      </div>
    </div>
  )
}

function GerichtSeite(props: { gericht: Gericht; onZurueck: () => void }) {
  const [zustand, store] = useStore()
  const g = props.gericht
  const [bearbeiten, setBearbeiten] = useState(false)
  const [portionen, setPortionen] = useState(A.standardPortionen(store))
  const [fragen, setFragen] = useState<Zutat[]>([])
  const aufListe = Object.values(zustand.anteil).some((a) => a.gericht_id === g.id)

  if (bearbeiten) return <GerichtBearbeiten gericht={g} onFertig={() => setBearbeiten(false)} />

  return (
    <div className="seite">
      <button className="leise zurueck" onClick={props.onZurueck}>‹ Gerichte</button>
      <h1>{g.name}</h1>
      {(g.quelle_url || g.quelle_buch) && (
        <p className="quelle">
          Quelle:{' '}
          {g.quelle_url ? (
            <a href={g.quelle_url} target="_blank" rel="noreferrer">{quelleText(g)}</a>
          ) : (
            quelleText(g)
          )}
        </p>
      )}
      {g.notiz && <p className="leise-text">{g.notiz}</p>}

      <label className="feld">
        Kochtag
        <input
          type="date"
          value={g.kochtag ?? ''}
          onChange={(e) => A.gerichtSpeichern(store, { ...g, kochtag: e.target.value || null })}
        />
      </label>

      <div className="aktion-zeile">
        {hatRezept(g) && (
          <label className="portionen">
            <input type="number" min={1} value={portionen} onChange={(e) => setPortionen(Number(e.target.value))} />
            Portionen
          </label>
        )}
        {aufListe ? (
          <button onClick={() => A.gerichtVonListe(store, g.id)}>Von der Liste nehmen</button>
        ) : (
          <button
            className="haupt"
            onClick={() => {
              if (hatRezept(g)) setFragen(A.gerichtAufListe(store, g, portionen))
              else A.artikelHinzufuegen(store, { name: g.name, menge: null })
            }}
          >
            🛒 Auf die Einkaufsliste
          </button>
        )}
      </div>
      {fragen.length > 0 && (
        <div className="hinweis">
          <strong>Habt ihr noch …?</strong>
          <div className="chips">
            {fragen.map((z) => (
              <button
                key={z.name}
                className="chip"
                onClick={() => {
                  A.vorratAufListe(store, g, z)
                  setFragen(fragen.filter((x) => x !== z))
                }}
              >
                + {z.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {hatRezept(g) ? (
        <>
          <h3>Zutaten für {portionen} Portionen</h3>
          <ul className="zutaten">
            {g.zutaten.map((z, i) => (
              <li key={i}>
                <span className="menge">
                  {z.menge != null && z.einheit ? mengeText(skaliere({ wert: z.menge, einheit: z.einheit }, g.portionen ?? portionen, portionen)) : ''}
                </span>
                {z.name}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="hinweis">
          <p>Noch kein Rezept hinterlegt.</p>
          <ImportKnoepfe onErgebnis={(r) => A.gerichtSpeichern(store, mitImport(g, r))} />
        </div>
      )}
      {g.zubereitung && (
        <>
          <h3>Zubereitung</h3>
          <p className="zubereitung">{g.zubereitung}</p>
        </>
      )}

      <div className="knoepfe">
        <button onClick={() => setBearbeiten(true)}>✏️ Bearbeiten</button>
      </div>
    </div>
  )
}

function zutatZeile(z: Zutat): string {
  return z.menge != null && z.einheit ? `${mengeText({ wert: z.menge, einheit: z.einheit })} ${z.name}` : z.name
}

function GerichtBearbeiten(props: { gericht: Gericht; onFertig: () => void }) {
  const [, store] = useStore()
  const [g, setG] = useState(props.gericht)
  const [zutatenText, setZutatenText] = useState(props.gericht.zutaten.map(zutatZeile).join('\n'))
  const feld = (k: keyof Gericht) => ({
    value: (g[k] as string | number | null) ?? '',
    onChange: (e: { target: { value: string } }) =>
      setG({ ...g, [k]: k === 'portionen' ? (e.target.value ? Number(e.target.value) : null) : e.target.value || null }),
  })

  function speichern() {
    const zutaten = zutatenText
      .split('\n')
      .map((z) => z.trim())
      .filter(Boolean)
      .map((zeile) => {
        const z = parseZeile(zeile)
        return { name: z.name, menge: z.menge?.wert ?? null, einheit: z.menge?.einheit ?? null }
      })
    A.gerichtSpeichern(store, { ...g, zutaten, portionen: zutaten.length ? (g.portionen ?? 4) : g.portionen })
    props.onFertig()
  }

  return (
    <div className="seite formular">
      <label className="feld">Name<input {...feld('name')} /></label>
      <label className="feld">Kochbuch<input {...feld('quelle_buch')} placeholder="z. B. 5 Zutaten" /></label>
      <label className="feld">Seite<input {...feld('quelle_seite')} /></label>
      <label className="feld">Link<input {...feld('quelle_url')} type="url" /></label>
      <label className="feld">Portionen<input {...feld('portionen')} type="number" min={1} /></label>
      <label className="feld">
        Zutaten (eine pro Zeile, z. B. „200 g Mehl“)
        <textarea rows={8} value={zutatenText} onChange={(e) => setZutatenText(e.target.value)} />
      </label>
      <label className="feld">Zubereitung<textarea rows={8} {...feld('zubereitung')} /></label>
      <label className="feld">Notiz<input {...feld('notiz')} /></label>
      <div className="knoepfe">
        <button
          className="gefahr"
          onClick={() => {
            if (confirm(`„${g.name}“ löschen?`)) {
              A.gerichtLoeschen(store, g)
              props.onFertig()
            }
          }}
        >
          Löschen
        </button>
        <button className="leise" onClick={props.onFertig}>Abbrechen</button>
        <button className="haupt" onClick={speichern} disabled={!g.name?.trim()}>Speichern</button>
      </div>
    </div>
  )
}
