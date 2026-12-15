-- One-off data load for the first upcoming events. Not a migration: it only
-- inserts rows and is safe to run twice (events with the same title and start
-- date in the same group are skipped).
--
-- Run in the Supabase SQL Editor AFTER all migrations. It assigns the events to
-- the owner of the oldest group. Check the two lines marked CHECK first.

do $$
declare
  v_group uuid;
  v_owner uuid;
begin
  -- CHECK: the oldest group and its owner.
  select g.id, m.user_id into v_group, v_owner
  from public.groups g
  join public.group_members m on m.group_id = g.id and m.role = 'owner'
  order by g.created_at asc
  limit 1;

  if v_group is null then
    raise exception 'No group found. Create the group in the app first.';
  end if;

  insert into public.events
    (group_id, title, description, location_text, location_url, cover_image, status, start_date, end_date, created_by)
  select v_group, v.title, v.description, v.location_text, v.location_url, v.cover_image,
         'confirmed', v.start_date::date, v.end_date::date, v_owner
  from (values
    ('Skitrip',
     'Ungefähres Programm und Unterkunft stehen schon fest, damit Wünsche und Ideen noch eingebracht werden können. Packliste und Anreiseplan kommen noch.',
     'Mountain Residence Riesgut - Sound of Music',
     'https://www.booking.com/Share-RSvFT0', '/events/skitrip.svg',
     '2026-12-17', '2026-12-20'),
    ('Originals Weihnachtsfeier',
     'Mit Punsch und Dinner. Bitte final abstimmen.',
     null, null, '/events/weihnachtsfeier.svg', '2026-12-23', '2026-12-23'),
    ('Bastelstunde für unsere Raupe',
     '', null, null, '/events/bastelstunde.svg', '2026-12-30', '2026-12-30'),
    ('Silvesterlauf und Hausi',
     'Silvesterlauf und anschließend Hausi. Details folgen.',
     'Casa Elli P.', null, '/events/silvester.svg', '2026-12-31', '2026-12-31')
  ) as v(title, description, location_text, location_url, cover_image, start_date, end_date)
  where not exists (
    select 1 from public.events e
    where e.group_id = v_group and e.title = v.title and e.start_date = v.start_date::date
  );

  -- Events created by an earlier run of this script get their cover image too.
  update public.events e set cover_image = c.img
  from (values
    ('Skitrip', '/events/skitrip.svg'),
    ('Originals Weihnachtsfeier', '/events/weihnachtsfeier.svg'),
    ('Bastelstunde für unsere Raupe', '/events/bastelstunde.svg'),
    ('Silvesterlauf und Hausi', '/events/silvester.svg')
  ) as c(title, img)
  where e.group_id = v_group and e.title = c.title and e.cover_image is null;

  -- Daily programme of the ski trip (only if it has none yet).
  insert into public.event_program_items (event_id, group_id, day, position, title, description, is_alternative)
  select e.id, e.group_id, p.day::date, p.pos, p.title, p.descr, p.alt
  from public.events e
  cross join (values
    ('2026-12-17', 0, 'Anreise und Skifahren in Flachau', 'Weiterfahrt zur Unterkunft und diese beziehen. Kochen, Essen und Abend im Chalet.', false),
    ('2026-12-18', 0, 'Chilliger Vormittag im Chalet', '', false),
    ('2026-12-18', 1, 'Rodeln bei der Flitzerköpfelbahn', 'Früher Nachmittag. Essen gehen beim Heimfahren.', false),
    ('2026-12-19', 0, 'Skifahren, z. B. Hochkönig', 'Abends Kochen.', false),
    ('2026-12-19', 1, 'Spa Nachmittag im Chalet', 'Alternativprogramm zum Skifahren.', true),
    ('2026-12-20', 0, 'Salzburg Christkindlmarkt und gemeinsamer Ausklang', '', false)
  ) as p(day, pos, title, descr, alt)
  where e.group_id = v_group and e.title = 'Skitrip' and e.start_date = '2026-12-17'
    and not exists (select 1 from public.event_program_items i where i.event_id = e.id);
end $$;
