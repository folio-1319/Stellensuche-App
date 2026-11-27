-- Stellenradar Version 2: mehrere Suchprofile, Unterlagen, KI-Chat
-- Nach schema.sql einmal im SQL Editor ausführen. Kann gefahrlos wiederholt werden.

-- Person: Zusammenfassung aus dem Chat (für die KI)
alter table public.profiles add column if not exists ueber_mich text not null default '';

-- Mehrere Suchprofile (Karrierewege) pro Person ---------------------------------
create table if not exists public.suchprofile (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name          text not null,
  beschreibung  text not null default '',      -- worum es in diesem Karriereweg geht
  begruendung   text not null default '',      -- warum er zur Person passt
  ort           text not null default '',
  umkreis_km    integer not null default 50 check (umkreis_km between 0 and 200),
  remote        boolean not null default false,
  begriffe      text[] not null default '{}',
  gehalt_ziel   integer,
  ausschluesse  text[] not null default '{}',
  aktiv         boolean not null default true,
  erstellt_am   timestamptz not null default now()
);
create index if not exists suchprofile_user_idx on public.suchprofile (user_id);

-- Bestehendes Einzelprofil als erstes Suchprofil übernehmen
insert into public.suchprofile (user_id, name, ort, umkreis_km, remote, begriffe, gehalt_ziel, ausschluesse)
select p.user_id, 'Mein Suchprofil', p.ort, p.umkreis_km, p.remote, p.begriffe, p.gehalt_ziel, p.ausschluesse
from public.profiles p
where cardinality(p.begriffe) > 0
  and not exists (select 1 from public.suchprofile s where s.user_id = p.user_id);

alter table public.funde add column if not exists suchprofil_id uuid references public.suchprofile(id) on delete set null;

-- Hochgeladene Unterlagen ---------------------------------------------------------
create table if not exists public.dokumente (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade default auth.uid(),
  art            text not null default 'sonstiges' check (art in ('lebenslauf','anschreiben','zeugnis','sonstiges')),
  dateiname      text not null,
  pfad           text not null,                -- Pfad im Storage-Bucket "unterlagen"
  groesse        integer not null default 0,
  text           text,                         -- erkannter Text für die KI
  hochgeladen_am timestamptz not null default now()
);
create index if not exists dokumente_user_idx on public.dokumente (user_id);

-- Chatverlauf mit dem Karriere-Assistenten ------------------------------------------
create table if not exists public.chat_nachrichten (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  rolle       text not null check (rolle in ('user','assistant')),
  inhalt      text not null,
  vorschlaege jsonb,                           -- vorgeschlagene Karrierewege, falls vorhanden
  erstellt_am timestamptz not null default now()
);
create index if not exists chat_user_idx on public.chat_nachrichten (user_id, id);

-- Row Level Security ----------------------------------------------------------------
alter table public.suchprofile      enable row level security;
alter table public.dokumente        enable row level security;
alter table public.chat_nachrichten enable row level security;

drop policy if exists "eigene Zeilen" on public.suchprofile;
create policy "eigene Zeilen" on public.suchprofile for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "eigene Zeilen" on public.dokumente;
create policy "eigene Zeilen" on public.dokumente for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "eigene Zeilen" on public.chat_nachrichten;
create policy "eigene Zeilen" on public.chat_nachrichten for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.suchprofile, public.dokumente, public.chat_nachrichten to authenticated;

-- Speicher für die Dateien: privater Bucket, jede Person nur ihr eigener Ordner ------
insert into storage.buckets (id, name, public, file_size_limit)
values ('unterlagen', 'unterlagen', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "unterlagen eigene lesen" on storage.objects;
create policy "unterlagen eigene lesen" on storage.objects for select to authenticated
  using (bucket_id = 'unterlagen' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "unterlagen eigene anlegen" on storage.objects;
create policy "unterlagen eigene anlegen" on storage.objects for insert to authenticated
  with check (bucket_id = 'unterlagen' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "unterlagen eigene loeschen" on storage.objects;
create policy "unterlagen eigene loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'unterlagen' and (storage.foldername(name))[1] = (select auth.uid())::text);
