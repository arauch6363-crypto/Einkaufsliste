import { useMemo, useRef, useState } from 'react'
import * as A from '../data/aktionen'
import { useStore } from '../data/useStore'
import { aggregiere, artikelMengeText, mengeText, sortiere, type Artikel } from '../domain/einkaufsliste'
import { zerlegeEingabe, type Eingabeteil } from '../domain/eingabe'
import type { Gericht, Zutat } from '../domain/gericht'
import { spracheVerfuegbar, zuhoeren } from './sprache'

interface Rueckfrage {
  gericht: Gericht
  zutaten: Zutat[]
}

export function Einkauf() {
  const [zustand, store] = useStore()
  const [text, setText] = useState('')
  const [vorschau, setVorschau] = useState<Eingabeteil[] | null>(null)
  const [rueckfragen, setRueckfragen] = useState<Rueckfrage[]>([])
  const [offen, setOffen] = useState<Artikel | null>(null)
  const [hoert, setHoert] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)

  const produkte = useMemo(() => new Map(Object.entries(zustand.produkt)), [zustand.produkt])
  const reihenfolge = A.kategorieReihenfolge(store)
  const artikel = useMemo(
    () => sortiere(aggregiere(Object.values(zustand.anteil), produkte), reihenfolge),
    [zustand.anteil, produkte, reihenfolge],
  )
  const gerichteAufListe = useMemo(() => {
    const ids = new Set(Object.values(zustand.anteil).map((a) => a.gericht_id).filter(Boolean))
    return Object.values(zustand.gericht).filter((g) => ids.has(g.id))
  }, [zustand.anteil, zustand.gericht])
  const abgehakt = artikel.filter((a) => a.abgehakt).length

  function auswerten(eingabe: string) {
    const teile = zerlegeEingabe(eingabe, Object.values(zustand.gericht))
    if (teile.length === 0) return
    // Nur einzelne Artikel ohne Gericht: direkt hinzufügen, keine Vorschau nötig
    if (teile.every((t) => t.typ === 'artikel') && teile.length === 1) {
      A.artikelHinzufuegen(store, teile[0].zeile)
      setText('')
      return
    }
    setVorschau(teile)
  }

  function vorschauUebernehmen(teile: Eingabeteil[]) {
    const neu: Rueckfrage[] = []
    for (const t of teile) {
      if (t.typ === 'artikel') A.artikelHinzufuegen(store, t.zeile)
      else if (t.gericht.zutaten.length === 0) {
        // Gericht ohne Rezept: als Erinnerung eintragen
        A.artikelHinzufuegen(store, { name: t.gericht.name, menge: null })
      } else {
        const fragen = A.gerichtAufListe(store, t.gericht, t.portionen ?? A.standardPortionen(store))
        if (fragen.length) neu.push({ gericht: t.gericht, zutaten: fragen })
      }
    }
    setRueckfragen((r) => [...r, ...neu])
    setVorschau(null)
    setText('')
  }

  function mikrofon() {
    if (hoert) {
      stopRef.current?.()
      return
    }
    setFehler(null)
    setHoert(true)
    stopRef.current = zuhoeren(
      (gesprochen) => {
        setText(gesprochen)
        auswerten(gesprochen)
      },
      (f) => {
        setHoert(false)
        if (f) setFehler(f)
      },
    )
  }

  let letzteKategorie = ''
  return (
    <div className="seite">
      <form
        className="eingabe"
        onSubmit={(e) => {
          e.preventDefault()
          auswerten(text)
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="z. B. Nasi goreng für 4, 2 Avocados, Milch"
          enterKeyHint="done"
        />
        {spracheVerfuegbar() && (
          <button type="button" className={hoert ? 'mikro aktiv' : 'mikro'} onClick={mikrofon} aria-label="Spracheingabe">
            🎤
          </button>
        )}
        <button type="submit" disabled={!text.trim()}>+</button>
      </form>
      {fehler && <p className="fehler">{fehler}</p>}

      {rueckfragen.map((r) => (
        <div key={r.gericht.id} className="hinweis">
          <strong>Für {r.gericht.name}: habt ihr noch …?</strong>
          <div className="chips">
            {r.zutaten.map((z) => (
              <button
                key={z.name}
                className="chip"
                onClick={() => {
                  A.vorratAufListe(store, r.gericht, z)
                  setRueckfragen((alle) =>
                    alle
                      .map((x) => (x === r ? { ...x, zutaten: x.zutaten.filter((y) => y !== z) } : x))
                      .filter((x) => x.zutaten.length > 0),
                  )
                }}
              >
                + {z.name}
              </button>
            ))}
          </div>
          <button className="leise" onClick={() => setRueckfragen((alle) => alle.filter((x) => x !== r))}>
            Alles da
          </button>
        </div>
      ))}

      {gerichteAufListe.length > 0 && (
        <div className="chips gerichte-chips">
          {gerichteAufListe.map((g) => (
            <span key={g.id} className="chip">
              🍽 {g.name}
              <button aria-label={`${g.name} von der Liste nehmen`} onClick={() => A.gerichtVonListe(store, g.id)}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {artikel.length === 0 && <p className="leer">Die Einkaufsliste ist leer.</p>}

      <ul className="liste">
        {artikel.map((a) => {
          const kopf = !a.abgehakt && a.kategorie !== letzteKategorie ? a.kategorie : null
          if (!a.abgehakt) letzteKategorie = a.kategorie
          const erledigtKopf = a.abgehakt && letzteKategorie !== '__erledigt'
          if (a.abgehakt) letzteKategorie = '__erledigt'
          return (
            <li key={a.key} className="gruppe">
              {kopf && <h3>{kopf}</h3>}
              {erledigtKopf && <h3>Im Wagen</h3>}
              <div className={a.abgehakt ? 'artikel erledigt' : 'artikel'}>
                <input type="checkbox" checked={a.abgehakt} onChange={(e) => A.abhaken(store, a, e.target.checked)} />
                <button className="artikel-text" onClick={() => setOffen(a)}>
                  <span className="name">{a.name}</span>
                  <span className="menge">{artikelMengeText(a)}</span>
                  {a.gerichte.length > 0 && <span className="herkunft">{a.gerichte.join(', ')}</span>}
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      {abgehakt > 0 && (
        <button className="haupt unten" onClick={() => A.einkaufAbschliessen(store)}>
          Einkauf abschließen ({abgehakt})
        </button>
      )}

      {vorschau && <Vorschau teile={vorschau} onAbbrechen={() => setVorschau(null)} onOk={vorschauUebernehmen} />}
      {offen && <ArtikelBlatt artikelKey={offen.key} artikel={artikel} onSchliessen={() => setOffen(null)} />}
    </div>
  )
}

function Vorschau(props: { teile: Eingabeteil[]; onAbbrechen: () => void; onOk: (t: Eingabeteil[]) => void }) {
  const [, store] = useStore()
  const [teile, setTeile] = useState(props.teile)
  const standard = A.standardPortionen(store)
  return (
    <div className="blatt-hintergrund" onClick={props.onAbbrechen}>
      <div className="blatt" onClick={(e) => e.stopPropagation()}>
        <h2>Auf die Liste setzen?</h2>
        <ul className="vorschau">
          {teile.map((t, i) => (
            <li key={i}>
              {t.typ === 'gericht' ? (
                <>
                  <span>🍽 {t.gericht.name}</span>
                  {t.gericht.zutaten.length > 0 ? (
                    <label className="portionen">
                      <input
                        type="number"
                        min={1}
                        value={t.portionen ?? standard}
                        onChange={(e) =>
                          setTeile(teile.map((x, j) => (j === i ? { ...t, portionen: Number(e.target.value) } : x)))
                        }
                      />
                      Port.
                    </label>
                  ) : (
                    <small>kein Rezept: kommt als Erinnerung auf die Liste</small>
                  )}
                </>
              ) : (
                <span>
                  {t.zeile.name}
                  {t.zeile.menge && <small> {mengeText(t.zeile.menge)}</small>}
                </span>
              )}
              <button className="leise" aria-label="entfernen" onClick={() => setTeile(teile.filter((_, j) => j !== i))}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <div className="knoepfe">
          <button className="leise" onClick={props.onAbbrechen}>Abbrechen</button>
          <button className="haupt" disabled={teile.length === 0} onClick={() => props.onOk(teile)}>
            Hinzufügen
          </button>
        </div>
      </div>
    </div>
  )
}

function ArtikelBlatt(props: { artikelKey: string; artikel: Artikel[]; onSchliessen: () => void }) {
  const [zustand, store] = useStore()
  const a = props.artikel.find((x) => x.key === props.artikelKey)
  if (!a) return null
  const produkt = zustand.produkt[a.key]
  const kategorien = A.kategorieReihenfolge(store)
  return (
    <div className="blatt-hintergrund" onClick={props.onSchliessen}>
      <div className="blatt" onClick={(e) => e.stopPropagation()}>
        <h2>{a.name}</h2>
        <p className="menge-gross">{artikelMengeText(a) || 'ohne Menge'}</p>
        <h4>Woher die Menge kommt</h4>
        <ul className="anteile">
          {a.anteile.map((x) => (
            <li key={x.id}>
              <span>
                {x.menge != null && x.einheit ? mengeText({ wert: x.menge, einheit: x.einheit }) : 'etwas'}
                {' · '}
                {x.gericht_name ? `${x.gericht_name}${x.portionen ? ` (${x.portionen} Port.)` : ''}` : 'von Hand'}
              </span>
              <button className="leise" onClick={() => A.anteilLoeschen(store, x.id)} aria-label="Anteil entfernen">
                ×
              </button>
            </li>
          ))}
        </ul>
        <label className="feld">
          Kategorie
          <select value={a.kategorie} onChange={(e) => A.kategorieSetzen(store, a.key, e.target.value)}>
            {kategorien.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="schalter">
          <input
            type="checkbox"
            checked={produkt?.vorrat ?? false}
            onChange={(e) => A.vorratSetzen(store, a.key, e.target.checked)}
          />
          Vorrat: haben wir meistens im Haus, bei Rezepten nur nachfragen
        </label>
        <div className="knoepfe">
          <button
            className="gefahr"
            onClick={() => {
              A.artikelLoeschen(store, a)
              props.onSchliessen()
            }}
          >
            Von der Liste löschen
          </button>
          <button className="haupt" onClick={props.onSchliessen}>Fertig</button>
        </div>
      </div>
    </div>
  )
}
