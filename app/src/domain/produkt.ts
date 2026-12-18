// Produkt-Schlüssel: erkennt "Tomaten", "tomate" und "Tomate" als dasselbe Produkt.

const UNREGELMAESSIG: Record<string, string> = {
  äpfel: 'apfel', eier: 'ei', nüsse: 'nuss', erdnüsse: 'erdnuss', walnüsse: 'walnuss',
  cashewnüsse: 'cashewnuss', haselnüsse: 'haselnuss',
}

// Wörter, die auf -s bzw. -en enden, aber Singular sind.
const SINGULAR = new Set([
  'reis', 'mais', 'ananas', 'kürbis', 'hummus', 'couscous', 'mus', 'apfelmus', 'kakis',
  'schinken', 'kuchen', 'hühnchen', 'brötchen', 'würstchen', 'garnelen', 'spätzle',
])

function singular(wort: string): string {
  if (UNREGELMAESSIG[wort]) return UNREGELMAESSIG[wort]
  if (SINGULAR.has(wort) || wort.length <= 4) return wort
  if (wort.endsWith('chen')) return wort
  if (/(el|er)n$/.test(wort)) return wort.slice(0, -1) // kartoffeln, zwiebeln, nudeln
  if (/[^khi]en$/.test(wort)) return wort.slice(0, -1) // tomaten, zitronen, möhren, linsen
  if (/(os|as|ns)$/.test(wort)) return wort.slice(0, -1) // avocados, champignons
  return wort
}

/** Kanonischer Schlüssel eines Produktnamens, um gleiche Produkte zusammenzufassen. */
export function produktKey(name: string): string {
  const woerter = name
    .toLowerCase()
    .replace(/[()[\]{}"'„“]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
  if (woerter.length === 0) return ''
  woerter[woerter.length - 1] = singular(woerter[woerter.length - 1])
  return woerter.join(' ')
}

export const KATEGORIEN = [
  'Obst & Gemüse',
  'Brot & Backwaren',
  'Kühlregal',
  'Fleisch & Fisch',
  'Tiefkühl',
  'Vorrat & Trockenes',
  'Gewürze & Saucen',
  'Getränke',
  'Süßes & Snacks',
  'Drogerie',
  'Haushalt',
  'Sonstiges',
] as const

export type Kategorie = (typeof KATEGORIEN)[number] | string

// Stichwörter für eine erste Zuordnung ohne KI. Was ihr korrigiert, merkt sich die App.
const STICHWORTE: [Kategorie, string[]][] = [
  ['Tiefkühl', ['tk', 'tiefkühl', 'fischstäbchen', 'eis', 'speiseeis']],
  ['Drogerie', ['shampoo', 'duschgel', 'zahnpasta', 'zahnbürste', 'creme', 'mascara', 'deo', 'windel', 'feuchttücher', 'pflaster', 'tampon', 'binden', 'rasier', 'sonnencreme', 'waschmittel', 'spülmaschine', 'spülmittel', 'putzmittel', 'reiniger', 'müllbeutel', 'toilettenpapier', 'klopapier', 'küchenrolle', 'taschentücher', 'schwamm', 'alufolie', 'backpapier', 'frischhaltefolie', 'batterie', 'gefrierbeutel']],
  ['Gewürze & Saucen', ['salz', 'pfeffer', 'gewürz', 'paprikapulver', 'currypulver', 'curry paste', 'currypaste', 'muskat', 'zimt', 'oregano', 'kreuzkümmel', 'senf', 'ketchup', 'mayo', 'sojasauce', 'sojasoße', 'fischsauce', 'essig', 'balsamico', 'brühe', 'bruhe', 'pesto', 'tomatenmark', 'miso', 'tahin']],
  ['Obst & Gemüse', ['apfel', 'banane', 'birne', 'zitrone', 'limette', 'orange', 'mandarine', 'beere', 'trauben', 'kiwi', 'mango', 'avocado', 'tomate', 'gurke', 'paprika', 'zucchini', 'aubergine', 'karotte', 'möhre', 'kartoffel', 'zwiebel', 'knoblauch', 'ingwer', 'salat', 'spinat', 'rucola', 'kohl', 'brokkoli', 'blumenkohl', 'lauch', 'porree', 'pilz', 'champignon', 'kürbis', 'sellerie', 'spargel', 'bohne', 'erbse', 'radieschen', 'rote bete', 'rote beete', 'fenchel', 'kräuter', 'petersilie', 'basilikum', 'koriander', 'minze', 'schnittlauch', 'dill', 'nektarine', 'pfirsich', 'melone', 'ananas', 'süßkartoffel', 'frühlingszwiebel', 'zitronengras', 'chili', 'mais', 'kohlrabi', 'obst', 'gemüse']],
  ['Kühlregal', ['milch', 'joghurt', 'quark', 'sahne', 'butter', 'käse', 'feta', 'mozzarella', 'parmesan', 'pecorino', 'ricotta', 'frischkäse', 'hüttenkäse', 'skyr', 'schmand', 'crème fraîche', 'ei', 'eier', 'tofu', 'tortellini', 'maultasche', 'gnocchi', 'schupfnudel', 'hummus', 'margarine', 'hafermilch', 'speck', 'schinken', 'wurst', 'würstchen', 'salami', 'kabanos']],
  ['Fleisch & Fisch', ['hähnchen', 'hühnchen', 'huhn', 'pute', 'rind', 'schwein', 'hack', 'schnitzel', 'steak', 'lachs', 'forelle', 'fisch', 'garnele', 'scampi', 'thunfisch', 'bratwurst', 'nürnberger']],
  ['Brot & Backwaren', ['brot', 'brötchen', 'toast', 'baguette', 'brezel', 'croissant', 'wraps', 'tortilla', 'naan', 'fladenbrot', 'knäcke']],
  ['Getränke', ['wasser', 'saft', 'bier', 'wein', 'sekt', 'cola', 'limo', 'kaffee', 'tee', 'kakao', 'schorle']],
  ['Süßes & Snacks', ['schokolade', 'keks', 'oreo', 'chips', 'gummibär', 'm und m', 'm&m', 'riegel', 'nutella', 'bonbon', 'cracker', 'salzstangen', 'popcorn']],
  ['Vorrat & Trockenes', ['nudel', 'pasta', 'spaghetti', 'penne', 'reis', 'quinoa', 'couscous', 'bulgur', 'linse', 'kichererbse', 'mehl', 'zucker', 'hefe', 'backpulver', 'haferflocken', 'müsli', 'öl', 'kokosmilch', 'dose', 'passata', 'tomaten stückig', 'nüsse', 'nuss', 'mandel', 'cashew', 'erdnuss', 'rosinen', 'chiasamen', 'paniermehl', 'semmelbrösel', 'honig', 'marmelade', 'orechiette', 'tortiglioni', 'rotkohl', 'sauerkraut', 'knödel']],
]

/** Erste Kategorie-Schätzung über Stichwörter; "Sonstiges", wenn nichts passt. */
export function kategorieRaten(name: string): Kategorie {
  const n = name.toLowerCase()
  const ganzeWoerter = new Set(n.split(/[^a-zäöüß&]+/))
  for (const [kategorie, worte] of STICHWORTE) {
    // Kurze Stichwörter ("tk", "eis", "ei") nur als ganzes Wort, sonst als Teilwort ("tomate" in "cocktailtomaten")
    if (worte.some((w) => (w.length <= 3 ? ganzeWoerter.has(w) : n.includes(w)))) {
      return kategorie
    }
  }
  return 'Sonstiges'
}
