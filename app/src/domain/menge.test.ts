import { describe, expect, it } from 'vitest'
import { parseZeile } from './menge'

describe('parseZeile', () => {
  it.each([
    ['Avocados 10', 'Avocados', 10, 'Stk'],
    ['2 Packungen tortellini', 'tortellini', 2, 'Pck'],
    ['Kürbis (1,2kg)', 'Kürbis', 1200, 'g'],
    ['500 gr pasta', 'pasta', 500, 'g'],
    ['200 g Basmatireis', 'Basmatireis', 200, 'g'],
    ['Saure Sahne 2', 'Saure Sahne', 2, 'Stk'],
    ['2x Reis', 'Reis', 2, 'Stk'],
    ['2-3 Kartoffeln', 'Kartoffeln', 3, 'Stk'],
    ['2 große kartoffeln', 'große kartoffeln', 2, 'Stk'],
    ['Gnocchi 509 gr', 'Gnocchi', 509, 'g'],
    ['1 l Milch', 'Milch', 1000, 'ml'],
    ['2 EL Tomatenmark', 'Tomatenmark', 2, 'EL'],
    ['1 Dose Kichererbsen', 'Kichererbsen', 1, 'Dose'],
  ])('%s', (eingabe, name, wert, einheit) => {
    expect(parseZeile(eingabe)).toEqual({ name, menge: { wert, einheit } })
  })

  it('ohne Menge', () => {
    expect(parseZeile('Müllbeutel')).toEqual({ name: 'Müllbeutel', menge: null })
    expect(parseZeile('Salz (Streusalz NICHT grob, Nachfüllpack)').menge).toBeNull()
  })
})
