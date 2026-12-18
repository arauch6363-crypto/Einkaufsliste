# Einrichtung

Einmalig etwa 30 Minuten. Ihr braucht ein Supabase-Konto (kostenlos), ein Google-Cloud-Projekt für die
Anmeldung (kostenlos), einen Claude-API-Schlüssel (Abrechnung nach Verbrauch) und ein Hosting für die
Web-App (z. B. Vercel oder Netlify, kostenlos).

## 1. Supabase-Projekt

1. Auf supabase.com ein Projekt anlegen (Region Frankfurt).
2. Im **SQL Editor** den Inhalt von `supabase/migrations/0001_schema.sql` ausführen.
3. Eure zwei Google-Adressen freischalten:
   ```sql
   insert into erlaubte_nutzer (email) values ('andreas@…', 'maike@…');
   ```
4. Unter **Project Settings → API** die *Project URL* und den *anon public key* notieren.

## 2. Google-Anmeldung

1. In der Google Cloud Console einen OAuth-Client vom Typ „Webanwendung“ anlegen.
   Als *Autorisierte Weiterleitungs-URI* die Callback-URL aus Supabase eintragen
   (**Authentication → Providers → Google**, dort angezeigt).
2. Client-ID und Secret in Supabase unter **Authentication → Providers → Google** eintragen und aktivieren.
3. Unter **Authentication → URL Configuration** die Adresse der App (Schritt 4) als *Site URL* eintragen.

## 3. Rezept-Import (Claude)

1. Auf platform.claude.com einen API-Schlüssel anlegen.
2. Mit der Supabase-CLI:
   ```bash
   supabase link --project-ref <projekt-id>
   ```
   ```bash
   supabase secrets set ANTHROPIC_API_KEY=<schlüssel>
   ```
   ```bash
   supabase functions deploy rezept-import
   ```

Ein Foto oder ein Link ohne strukturierte Rezeptdaten kostet grob 1 bis 3 Cent. Links mit Rezeptdaten
(z. B. Chefkoch) werden ohne KI gelesen und kosten nichts.

## 4. Web-App veröffentlichen

Bei Vercel oder Netlify das Repository verbinden. Als Basisverzeichnis `app` wählen, Build-Befehl
`npm run build`, Ausgabeordner `dist`. Diese Umgebungsvariablen setzen:

- `VITE_SUPABASE_URL`: die Project URL
- `VITE_SUPABASE_ANON_KEY`: der anon public key

Danach die Adresse auf beiden Handys öffnen, anmelden und über „Zum Home-Bildschirm“ installieren.

## 5. Gerichte aus FamilyWall übernehmen

In der App unter **Mehr → Gerichte übernehmen**. Die Liste steht in `app/src/data/gerichte-familywall.json`.
Was ihr nicht mehr braucht, löscht ihr danach in der App.
