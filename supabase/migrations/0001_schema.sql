-- Familien-Organizer: Einkaufsliste und Gerichte (Phase 1)

-- Wer die App benutzen darf. Nach dem Anlegen die zwei Google-Adressen eintragen:
--   insert into erlaubte_nutzer (email) values ('...'), ('...');
create table erlaubte_nutzer (
  email text primary key
);
alter table erlaubte_nutzer enable row level security; -- keine Policy: nur per SQL-Editor änderbar

create function ist_haushalt() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from erlaubte_nutzer where lower(email) = lower(auth.jwt() ->> 'email'))
$$;

create table gericht (
  id uuid primary key,
  name text not null,
  quelle_url text,
  quelle_buch text,
  quelle_seite text,
  kochtag date,
  portionen int,
  zutaten jsonb not null default '[]',
  zubereitung text,
  notiz text,
  erstellt_am timestamptz not null default now(),
  geloescht boolean not null default false
);

create table anteil (
  id uuid primary key,
  produkt_key text not null,
  name text not null,
  menge numeric,
  einheit text,
  kategorie text not null default 'Sonstiges',
  gericht_id uuid references gericht(id) on delete set null,
  gericht_name text,
  portionen int,
  abgehakt boolean not null default false,
  abgeschlossen_am timestamptz,
  erstellt_am timestamptz not null default now()
);
create index anteil_offen on anteil (produkt_key) where abgeschlossen_am is null;

-- Was die App über ein Produkt gelernt hat: eure Kategorie-Korrektur und ob es ein Vorrat ist.
create table produkt (
  key text primary key,
  kategorie text,
  vorrat boolean not null default false
);

create table einstellung (
  key text primary key,
  wert jsonb not null
);

do $$
declare t text;
begin
  foreach t in array array['gericht', 'anteil', 'produkt', 'einstellung'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy haushalt on %I for all using (ist_haushalt()) with check (ist_haushalt())', t);
    execute format('alter publication supabase_realtime add table %I', t);
  end loop;
end $$;
