-- Выполни один раз в Supabase: SQL Editor -> New query -> вставить -> Run.
-- ВАЖНО: замени ТВОЯ_ПОЧТА@example.com (4 раза) на почту, которой войдёшь в админку.

create table if not exists matches (
  id          bigint generated always as identity primary key,
  round       int  not null,
  home        text not null,
  away        text not null,
  kickoff     timestamptz not null,                 -- начало матча
  created_at  timestamptz not null default now(),   -- время фиксации прогноза СТАВИТ СЕРВЕР
  picks       jsonb not null default '[]',
  imgs        jsonb not null default '[]',
  result      text check (result ~ '^[0-9]+-[0-9]+$'),
  has_imgs    boolean generated always as (jsonb_array_length(imgs) > 0) stored
);

-- После сохранения нельзя менять прогноз, время и команды; счёт нельзя ввести до начала матча.
create or replace function lock_fields() returns trigger language plpgsql as $$
begin
  if new.round <> old.round or new.home <> old.home or new.away <> old.away
     or new.kickoff <> old.kickoff or new.picks <> old.picks or new.created_at <> old.created_at then
    raise exception 'Прогноз нельзя изменить после сохранения';
  end if;
  if new.result is distinct from old.result and now() < old.kickoff then
    raise exception 'Счёт можно ввести только после начала матча';
  end if;
  return new;
end $$;
drop trigger if exists lock_fields on matches;
create trigger lock_fields before update on matches for each row execute function lock_fields();

alter table matches enable row level security;
grant select on matches to anon, authenticated;
grant insert, update, delete on matches to authenticated;

create policy "все читают" on matches for select using (true);
-- Добавлять прогноз можно только до начала матча:
create policy "админ добавляет" on matches for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'ТВОЯ_ПОЧТА@example.com' and kickoff > now());
create policy "админ обновляет" on matches for update to authenticated
  using ((auth.jwt() ->> 'email') = 'ТВОЯ_ПОЧТА@example.com')
  with check ((auth.jwt() ->> 'email') = 'ТВОЯ_ПОЧТА@example.com');
-- Удалять (исправить опечатку) можно только до начала матча:
create policy "админ удаляет" on matches for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'ТВОЯ_ПОЧТА@example.com' and kickoff > now());

-- Три прогноза, уже сделанные 12 декабря (время фиксации примерное, как в чате):
insert into matches (round, home, away, kickoff, created_at, picks, imgs) values
(16,'Леванте','Алавес','2026-12-12 15:00:00+02','2026-12-12 00:04:00+00',
 $j$[{"t":"btts","v":"yes","why":"Леванте почти всегда и забивает, и пропускает, к тому же играет дома. Алавес тоже забивает и пропускает в последних матчах, поэтому обе команды забьют."}]$j$,
 $j$[{"src":"img/levante.png","cap":"Последние матчи Леванте"},{"src":"img/alaves.png","cap":"Последние матчи Алавеса"}]$j$),
(16,'Малага','Барселона','2026-12-12 19:30:00+02','2026-12-12 00:04:00+00',
 $j$[{"t":"combo","legs":[{"t":"btts","v":"yes"},{"t":"total","v":"over","line":2.5}],"why":"Малага в последних матчах забивает и создаёт много моментов, но и пропускает. Барселона забивает много голов и почти всегда пропускает из-за высокого блока: это даёт сопернику опасные контратаки и выходы 1 в 1. К тому же Малага играет дома."}]$j$,
 $j$[{"src":"img/malaga.png","cap":"Последние матчи Малаги"},{"src":"img/barcelona.png","cap":"Последние матчи Барселоны"}]$j$),
(16,'Бетис','Расинг','2026-12-12 22:00:00+02','2026-12-12 00:04:00+00',
 $j$[{"t":"combo","legs":[{"t":"1x2","v":"1"},{"t":"total","v":"under","line":5.5}],"why":"Бетис идёт на 4 месте, Расинг на 10, и Бетис играет дома. Расинг в гостях играет заметно хуже, чем дома, а против сильных команд ему не удаётся создавать много моментов. Поэтому жду победу Бетиса, но очень много голов в матче не жду."}]$j$,
 '[]');
