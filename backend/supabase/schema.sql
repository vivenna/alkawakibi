-- Supabase-Schema für das Kontaktformular der Website alkawakibi.org
-- Im SQL-Editor von Supabase einmal komplett ausführen. Mehrfaches Ausführen
-- schadet nicht.
--
-- Sicherheitsmodell: Das Apps Script schreibt mit dem "publishable key"
-- (Rolle anon). Diese Rolle darf ausschließlich neue Zeilen EINFÜGEN – lesen,
-- ändern oder löschen kann sie nichts. Selbst wenn der Schlüssel bekannt
-- würde, könnte niemand die gespeicherten Anfragen abrufen.
-- Gelesen wird nur im Supabase-Dashboard.

create table if not exists public.kontaktanfragen (
    id           bigint generated always as identity primary key,
    erstellt_am  timestamptz  not null default now(),
    name         text         not null check (char_length(name)      between 2 and 120),
    email        text         not null check (char_length(email)     between 5 and 160),
    telefon      text                  check (char_length(telefon)   <= 60),
    betreff      text         not null check (char_length(betreff)   <= 80),
    nachricht    text         not null check (char_length(nachricht) between 10 and 5000),
    einwilligung boolean      not null check (einwilligung),
    quelle       text                  check (char_length(quelle)     <= 120),
    user_agent   text                  check (char_length(user_agent) <= 300),
    status       text         not null default 'neu'
                 check (status in ('neu', 'in_bearbeitung', 'erledigt', 'spam'))
);

comment on table public.kontaktanfragen is
    'Nachrichten aus dem Kontaktformular der Vereinswebsite.';

create index if not exists kontaktanfragen_erstellt_am_idx
    on public.kontaktanfragen (erstellt_am desc);
create index if not exists kontaktanfragen_status_idx
    on public.kontaktanfragen (status);

-- Rechte: zuerst alles entziehen, dann gezielt nur das Nötige erlauben.
alter table public.kontaktanfragen enable row level security;
revoke all on public.kontaktanfragen from anon, authenticated;
grant insert (name, email, telefon, betreff, nachricht, einwilligung, quelle, user_agent)
    on public.kontaktanfragen to anon;

drop policy if exists "Formular darf einfuegen" on public.kontaktanfragen;
create policy "Formular darf einfuegen"
    on public.kontaktanfragen
    for insert
    to anon
    with check (status = 'neu');

-- Wachhalten: Kostenlose Supabase-Projekte werden nach einer Woche ohne
-- Datenbankzugriff pausiert. Das Apps Script ruft diese Funktion deshalb
-- täglich auf (siehe Funktion "zeitplanEinrichten" im Skript).
create or replace function public.kontakt_lebenszeichen()
returns integer
language sql
stable
set search_path = ''
as $$ select 1 $$;

revoke all on function public.kontakt_lebenszeichen() from public;
grant execute on function public.kontakt_lebenszeichen() to anon;

-- Aufräumhilfe: Anfragen, die seit über zwei Jahren erledigt oder Spam sind,
-- entfernen. Bei Bedarf im SQL-Editor ausführen:
--   select public.kontaktanfragen_aufraeumen();
create or replace function public.kontaktanfragen_aufraeumen()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare geloescht integer;
begin
    delete from public.kontaktanfragen
     where status in ('erledigt', 'spam')
       and erstellt_am < now() - interval '2 years';
    get diagnostics geloescht = row_count;
    return geloescht;
end;
$$;

revoke all on function public.kontaktanfragen_aufraeumen() from public, anon, authenticated;
