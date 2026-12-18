import { describe, expect, it } from 'vitest'
import { aggregiere, artikelMengeText, skaliere, type Anteil } from './einkaufsliste'
import { zerlegeEingabe } from './eingabe'
import { anteileFuerGericht, type Gericht } from './gericht'
import { kategorieRaten, produktKey } from './produkt'

let n = 0
function anteil(p: Partial<Anteil>): Anteil {
  n++
  return {
    id: `a${n}`, produkt_key: produktKey(p.name ?? 'x'), name: 'x', menge: null, einheit: null,
    kategorie: 'Sonstiges', gericht_id: null, gericht_name: null, portionen: null, abgehakt: false,
    abgeschlossen_am: null, erstellt_am: `2026-01-01T00:00:${String(n).padStart(2, '0')}Z`, ...p,
  }
}

function gericht(p: Partial<Gericht>): Gericht {
  return {
    id: p.name ?? 'g', name: 'g', quelle_url: null, quelle_buch: null, quelle_seite: null, kochtag: null,
    portionen: null, zutaten: [], zubereitung: null, notiz: null, erstellt_am: '', geloescht: false, ...p,
  }
}

describe('produktKey', () => {
  it.each([
    ['Tomaten', 'tomate'], ['Tomate', 'tomate'], ['Kartoffeln', 'kartoffel'], ['Avocados', 'avocado'],
    ['Zwiebeln', 'zwiebel'], ['Äpfel', 'apfel'], ['Reis', 'reis'], ['Champignons', 'champignon'],
    ['Erdnüsse', 'erdnuss'], ['Hühnchen', 'hühnchen'], ['Rote Linsen', 'rote linse'], ['Kürbis', 'kürbis'],
  ])('%s -> %s', (name, key) => expect(produktKey(name)).toBe(key))
})

describe('kategorieRaten', () => {
  it.each([
    ['Avocados', 'Obst & Gemüse'], ['Müllbeutel', 'Drogerie'], ['TK Gemüse', 'Tiefkühl'],
    ['Joghurt', 'Kühlregal'], ['Basmatireis', 'Vorrat & Trockenes'], ['Oreos', 'Süßes & Snacks'],
    ['Lachs', 'Fleisch & Fisch'], ['Senf', 'Gewürze & Saucen'], ['Eier', 'Kühlregal'],
  ])('%s -> %s', (name, kat) => expect(kategorieRaten(name)).toBe(kat))
})

describe('aggregiere', () => {
  it('addiert gleiche Einheiten und stellt verschiedene nebeneinander', () => {
    const artikel = aggregiere([
      anteil({ name: 'Tomaten', menge: 200, einheit: 'g' }),
      anteil({ name: 'Tomate', menge: 3, einheit: 'Stk' }),
      anteil({ name: 'Tomaten', menge: 100, einheit: 'g' }),
      anteil({ name: 'Tomaten' }),
    ])
    expect(artikel).toHaveLength(1)
    expect(artikelMengeText(artikel[0])).toBe('300 g + 3 Stk + etwas')
  })

  it('ignoriert abgeschlossene Anteile und merkt sich Gerichte', () => {
    const artikel = aggregiere([
      anteil({ name: 'Reis', gericht_name: 'Nasi goreng', menge: 200, einheit: 'g' }),
      anteil({ name: 'Reis', abgeschlossen_am: '2026-01-01' }),
    ])
    expect(artikel[0].gerichte).toEqual(['Nasi goreng'])
    expect(artikel[0].anteile).toHaveLength(1)
  })

  it('zeigt kg ab 1000 g', () => {
    expect(artikelMengeText({ mengen: [{ wert: 1200, einheit: 'g' }], ohneMenge: false })).toBe('1,2 kg')
  })
})

describe('skaliere', () => {
  it('rundet Gramm auf 5 und Stück auf halbe', () => {
    expect(skaliere({ wert: 250, einheit: 'g' }, 4, 3)).toEqual({ wert: 190, einheit: 'g' })
    expect(skaliere({ wert: 3, einheit: 'Stk' }, 4, 2)).toEqual({ wert: 1.5, einheit: 'Stk' })
    expect(skaliere({ wert: 1, einheit: 'Stk' }, 4, 3)).toEqual({ wert: 1, einheit: 'Stk' })
  })
})

describe('anteileFuerGericht', () => {
  it('lässt Vorräte als Rückfrage weg und skaliert', () => {
    const g = gericht({
      name: 'Nasi goreng', portionen: 4,
      zutaten: [
        { name: 'Reis', menge: 300, einheit: 'g' },
        { name: 'Salz', menge: null, einheit: null },
        { name: 'Eier', menge: 4, einheit: 'Stk' },
      ],
    })
    const produkte = new Map([['salz', { key: 'salz', kategorie: null, vorrat: true }]])
    const r = anteileFuerGericht(g, 2, produkte)
    expect(r.vorratFragen.map((z) => z.name)).toEqual(['Salz'])
    expect(r.anteile.map((a) => [a.name, a.menge, a.einheit])).toEqual([['Reis', 150, 'g'], ['Eier', 2, 'Stk']])
  })
})

describe('zerlegeEingabe', () => {
  const gerichte = [
    gericht({ name: 'Nasi goreng' }),
    gericht({ name: 'Milchreis' }),
    gericht({ name: 'Nudeln mit Spinat und Feta' }),
  ]

  it('erkennt Gerichte, Mengen und trennt an Komma und "und"', () => {
    const teile = zerlegeEingabe('Nasi goreng für 4, zwei Avocados, Milch und Müllbeutel', gerichte)
    expect(teile.map((t) => (t.typ === 'gericht' ? `G:${t.gericht.name}:${t.portionen}` : `A:${t.zeile.name}:${t.zeile.menge?.wert ?? '-'}`)))
      .toEqual(['G:Nasi goreng:4', 'A:Avocados:2', 'A:Milch:-', 'A:Müllbeutel:-'])
  })

  it('zerlegt Gerichtsnamen mit "und" nicht', () => {
    const teile = zerlegeEingabe('Nudeln mit Spinat und Feta', gerichte)
    expect(teile).toHaveLength(1)
    expect(teile[0].typ).toBe('gericht')
  })
})
