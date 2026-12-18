# Web-App (PWA) mit Supabase als Backend

Die App ist eine installierbare Web-App statt einer nativen App, damit sie ohne App-Store auf allen Handys läuft und trotzdem die Kamera und das Mikrofon nutzen kann. Als Backend dient Supabase, weil es Echtzeit-Abgleich (beide sehen Abhaken sofort), Google-Anmeldung mit Freigabe nur für zwei Adressen und eine Postgres-Datenbank im kostenlosen Tarif bietet. Offline-Betrieb der Einkaufsliste übernimmt die App selbst. Das Extrahieren von Rezepten aus Fotos, Links und Text erledigt die Claude API über eine Serverfunktion, damit der API-Schlüssel nicht im Browser liegt.

## Verworfene Alternativen

- **Firebase**: ähnlich geeignet, aber dokumentenbasiert. Das Aggregieren von Anteilen und die Auswertungen für Vorschläge lassen sich in SQL einfacher ausdrücken.
- **Eigener Server**: mehr Betriebsaufwand für zwei Nutzer, ohne Vorteil.
