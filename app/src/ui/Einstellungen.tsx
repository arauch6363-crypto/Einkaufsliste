import { useState } from 'react'
import * as A from '../data/aktionen'
import seed from '../data/gerichte-familywall.json'
import { supabase } from '../data/supabase'
import { useStore } from '../data/useStore'

export function Einstellungen() {
  const [zustand, store] = useStore()
  const [meldung, setMeldung] = useState<string | null>(null)
  const reihenfolge = A.kategorieReihenfolge(store)
  const anzahlGerichte = Object.values(zustand.gericht).filter((g) => !g.geloescht).length

  function verschieben(i: number, richtung: -1 | 1) {
    const neu = [...reihenfolge]
    const j = i + richtung
    if (j < 0 || j >= neu.length) return
    ;[neu[i], neu[j]] = [neu[j], neu[i]]
    A.setzeEinstellung(store, 'kategorien', neu)
  }

  return (
    <div className="seite formular">
      <h2>Einstellungen</h2>
      <label className="feld">
        Standard-Portionen
        <input
          type="number"
          min={1}
          value={A.standardPortionen(store)}
          onChange={(e) => A.setzeEinstellung(store, 'portionen', Number(e.target.value) || 1)}
        />
      </label>

      <h3>Reihenfolge der Kategorien</h3>
      <p className="leise-text">So, wie ihr durch den Laden geht.</p>
      <ol className="reihenfolge">
        {reihenfolge.map((k, i) => (
          <li key={k}>
            <span>{k}</span>
            <button className="leise" onClick={() => verschieben(i, -1)} aria-label="nach oben">▲</button>
            <button className="leise" onClick={() => verschieben(i, 1)} aria-label="nach unten">▼</button>
          </li>
        ))}
      </ol>

      <h3>Gerichte aus FamilyWall</h3>
      <p className="leise-text">
        {seed.length} bereinigte Gerichte aus „Plat du jour“. Bereits vorhandene Namen werden übersprungen. Ihr habt gerade {anzahlGerichte} Gerichte.
      </p>
      <button
        onClick={() => setMeldung(`${A.gerichteImportieren(store, seed)} Gerichte übernommen.`)}
      >
        Gerichte übernehmen
      </button>
      {meldung && <p className="leise-text">{meldung}</p>}

      <h3>Verbindung</h3>
      <p className="leise-text">
        {supabase ? `Status: ${store.status}` : 'Demo-Modus: Daten bleiben nur auf diesem Gerät.'}
      </p>
      {supabase && <button onClick={() => void supabase!.auth.signOut()}>Abmelden</button>}
    </div>
  )
}
