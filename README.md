# Einkauf & Gerichte

Gemeinsame Einkaufsliste und Gerichte-Sammlung für Andreas und Maike, als Web-App fürs Handy (PWA).
Begriffe stehen in [CONTEXT.md](CONTEXT.md), Grundsatzentscheidungen in [docs/adr](docs/adr).

## Was Phase 1 kann

- **Einkaufsliste**: eine Liste, sortiert nach Kategorien in eurer Ladenreihenfolge. Gleiche Produkte werden
  zusammengefasst („200 g + 3 Stk“), jeder Artikel zeigt, woher seine Mengen kommen.
- **Eingabe per Text oder Sprache** in einem Feld: „Nasi goreng für 4, zwei Avocados, Milch und Müllbeutel“.
  Gerichte werden erkannt, ihre Zutaten umgerechnet und eingetragen. Vorher gibt es eine Vorschau.
- **Vorräte** (Salz, Öl …) einmal markieren: Sie kommen bei Rezepten nur als Rückfrage.
- **Gerichte** mit Quelle (Kochbuch und Seite oder Link), optionalem Kochtag, Rezept (Zutaten und Zubereitung).
- **Rezept-Import** per Foto (Kochbuchseite) oder Link (Chefkoch, Blogs, Instagram) über Claude.
- **Live und offline**: Abhaken erscheint sofort beim anderen. Im Laden ohne Netz geht alles weiter und
  wird später übertragen.
- **Einkauf abschließen** räumt die abgehakten Artikel weg und speichert sie als Einkaufshistorie für spätere Vorschläge.

Ohne Server-Zugangsdaten läuft die App im **Demo-Modus**: Alles bleibt dann im Browser, ohne Teilen und ohne Foto- oder Link-Import.

## Lokal starten

```bash
cd app && npm install && npm run dev
```

```bash
cd app && npm test
```

## Einrichtung für den echten Betrieb

Siehe [docs/EINRICHTUNG.md](docs/EINRICHTUNG.md).
