-- Stellenradar: Datenbankschema für Supabase (Postgres)
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen.
-- Jede Zeile gehört genau einer Person (user_id = auth.uid()), abgesichert per Row Level Security.

create extension if not exists pgcrypto;

-- Suchprofil, eins pro Person -----------------------------------------------
create table if not exists public.profiles (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  ort           text not null default '',
  umkreis_km    integer not null default 50 check (umkreis_km between 0 and 200),
  remote        boolean not null default false,
  begriffe      text[] not null default '{}',
  gehalt_ziel   integer,                       -- Jahresbrutto in Euro
  ausschluesse  text[] not null default '{}',
  beschreibung  text not null default '',      -- nur für die KI-Auswertung
  aktualisiert_am timestamptz not null default now()
);

-- Treffer bzw. Merkliste -----------------------------------------------------
create table if not exists public.funde (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade default auth.uid(),
  quelle            text not null default 'arbeitsagentur',
  ref               text,                      -- Referenznummer der Quelle
  titel             text not null,
  firma             text not null default '',
  ort               text not null default '',
  link              text,
  gehalt            text,
  gehalt_geschaetzt boolean not null default false,
  info              jsonb not null default '{}'::jsonb,
  rang              integer not null default 0,
  status            text not null default 'neu'
                    check (status in ('neu','gemerkt','interessant','beworben','ausgeblendet')),
  gefunden_am       timestamptz not null default now(),
  notiz             text not null default '',
  passung           smallint check (passung between 0 and 5),
  reiz              smallint check (reiz between 0 and 5),
  -- Schlüssel für die Duplikatprüfung: Titel + Firma, normalisiert (wird von der App gesetzt)
  dedupe_key        text not null
);

create unique index if not exists funde_user_ref_uq  on public.funde (user_id, quelle, ref) where ref is not null;
create unique index if not exists funde_user_link_uq on public.funde (user_id, link) where link is not null;
create unique index if not exists funde_user_key_uq  on public.funde (user_id, dedupe_key);
create index if not exists funde_user_status_idx on public.funde (user_id, status);

-- Nachschlagewerk: aufbereiteter Volltext je interessanter Stelle --------------
create table if not exists public.nachschlag (
  fund_id              uuid primary key references public.funde(id) on delete cascade,
  user_id              uuid not null references auth.users(id) on delete cascade default auth.uid(),
  thema                text,
  beschreibung         text,
  aufgaben             text[] not null default '{}',
  anforderungen        text[] not null default '{}',
  benefits             text[] not null default '{}',
  gehalt_einschaetzung text,
  phrasen              text[] not null default '{}',
  skills               text[] not null default '{}',
  luecken              text[] not null default '{}',
  einschaetzung        text,
  volltext             text,
  stand                timestamptz not null default now(),
  ki_ausgewertet       boolean not null default false,
  ki_fehler            text
);

-- Row Level Security ---------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.funde      enable row level security;
alter table public.nachschlag enable row level security;

drop policy if exists "eigene Zeilen" on public.profiles;
create policy "eigene Zeilen" on public.profiles
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "eigene Zeilen" on public.funde;
create policy "eigene Zeilen" on public.funde
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "eigene Zeilen" on public.nachschlag;
create policy "eigene Zeilen" on public.nachschlag
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.funde f where f.id = fund_id and f.user_id = (select auth.uid()))
  );

-- KI-Tageslimit ----------------------------------------------------------------
-- Nutzer dürfen ihren Zähler nur lesen. Gebucht wird ausschließlich über die
-- Funktion ki_verbrauch_buchen(), das Limit steht in app_config (nur Admin).
create table if not exists public.app_config (
  schluessel text primary key,
  wert       text not null
);
insert into public.app_config (schluessel, wert) values ('ki_tageslimit', '10')
  on conflict (schluessel) do nothing;
alter table public.app_config enable row level security;   -- keine Policy: nur Admin

create table if not exists public.ki_nutzung (
  user_id uuid not null references auth.users(id) on delete cascade,
  tag     date not null default (now() at time zone 'Europe/Berlin')::date,
  anzahl  integer not null default 0,
  primary key (user_id, tag)
);
alter table public.ki_nutzung enable row level security;
drop policy if exists "eigenen Zähler lesen" on public.ki_nutzung;
create policy "eigenen Zähler lesen" on public.ki_nutzung
  for select to authenticated using (user_id = (select auth.uid()));

-- Bucht eine KI-Auswertung für die angemeldete Person.
-- Gibt true zurück, wenn das Tageslimit noch nicht erreicht war.
create or replace function public.ki_verbrauch_buchen()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  heute   date := (now() at time zone 'Europe/Berlin')::date;
  grenze  integer;
  neu     integer;
begin
  if uid is null then
    return false;
  end if;
  select wert::integer into grenze from app_config where schluessel = 'ki_tageslimit';
  grenze := coalesce(grenze, 10);

  insert into ki_nutzung (user_id, tag, anzahl) values (uid, heute, 1)
  on conflict (user_id, tag) do update set anzahl = ki_nutzung.anzahl + 1
    where ki_nutzung.anzahl < grenze
  returning anzahl into neu;

  return neu is not null;
end;
$$;

revoke all on function public.ki_verbrauch_buchen() from public, anon;
grant execute on function public.ki_verbrauch_buchen() to authenticated;

-- Rechte für angemeldete Nutzer (neuere Supabase-Projekte vergeben sie nicht automatisch).
-- Welche Zeilen jemand sieht, regelt weiterhin Row Level Security.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.funde, public.nachschlag to authenticated;
grant select on public.ki_nutzung to authenticated;
