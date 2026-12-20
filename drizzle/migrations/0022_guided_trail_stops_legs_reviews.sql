create table public.trail_stops (
  id uuid primary key default gen_random_uuid(),
  trail_slug text not null check (trail_slug ~ '^[a-z0-9-]{3,80}$'),
  day_number smallint not null default 1 check (day_number between 1 and 30),
  stop_order integer not null check (stop_order > 0),
  stop_type text not null check (stop_type in ('monument','eat','shop','stay','transport','arrival','departure')),
  name text not null check (char_length(name) between 1 and 160),
  short_story text,
  lat double precision check (lat is null or (lat between -90 and 90)),
  lng double precision check (lng is null or (lng between -180 and 180)),
  cost_note text,
  open_days text,
  best_time text,
  nearest_metro text,
  wheelchair_access text not null default 'unknown' check (wheelchair_access in ('yes','no','partial','unknown')),
  safety_notes text,
  photo_url text,
  verified_by_research boolean not null default false,
  budget_tier text check (budget_tier is null or budget_tier in ('free','low','mid','premium')),
  fssai_seen boolean not null default false,
  hygiene_notes text,
  diet_options text[] not null default '{}' check (diet_options <@ array['veg','non-veg','jain']::text[]),
  allergen_notes text,
  craft_type text,
  handmade_note text,
  fair_price_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trail_stops_trail_order_idx on public.trail_stops (trail_slug, stop_order);

create table public.trail_legs (
  id uuid primary key default gen_random_uuid(),
  from_stop_id uuid not null unique references public.trail_stops(id) on delete cascade,
  mode text check (mode is null or mode in ('walk','metro','bus','auto','cab')),
  duration_note text,
  cost_note text,
  route_note text,
  safety_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trail_stop_reviews (
  id uuid primary key default gen_random_uuid(),
  stop_id uuid not null references public.trail_stops(id) on delete cascade,
  user_id uuid not null,
  rating smallint not null check (rating between 1 and 5),
  review text check (review is null or char_length(review) <= 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stop_id, user_id)
);
create index trail_stop_reviews_user_idx on public.trail_stop_reviews (user_id);
create index trail_stop_reviews_status_idx on public.trail_stop_reviews (status, created_at);

create table public.flight_clicks (
  id uuid primary key default gen_random_uuid(),
  trail_slug text not null check (trail_slug ~ '^[a-z0-9-]{3,80}$'),
  direction text not null check (direction in ('arrival','departure')),
  created_at timestamptz not null default now()
);

alter table public.trail_stops enable row level security;
alter table public.trail_legs enable row level security;
alter table public.trail_stop_reviews enable row level security;
alter table public.flight_clicks enable row level security;

revoke all on public.trail_stops, public.trail_legs, public.flight_clicks, public.trail_stop_reviews from anon, authenticated;
grant all on public.trail_stops, public.trail_legs, public.flight_clicks, public.trail_stop_reviews to service_role;
grant select, insert, update on public.trail_stop_reviews to authenticated;

create policy trail_stop_reviews_owner_select on public.trail_stop_reviews
  for select to authenticated using (user_id = (select auth.uid()));
create policy trail_stop_reviews_owner_insert on public.trail_stop_reviews
  for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending');
create policy trail_stop_reviews_owner_update on public.trail_stop_reviews
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and status = 'pending');

create function public.trail_stop_rating_summary(_trail_slug text)
returns table(stop_id uuid, rating_count integer, average numeric)
language sql stable set search_path = public as $$
  select s.id, count(r.id)::integer,
         case when count(r.id) >= 3 then round(avg(r.rating)::numeric, 1) end
  from public.trail_stops s
  left join public.trail_stop_reviews r on r.stop_id = s.id and r.status = 'approved'
  where s.trail_slug = _trail_slug
  group by s.id
$$;
revoke execute on function public.trail_stop_rating_summary(text) from public, anon, authenticated;
grant execute on function public.trail_stop_rating_summary(text) to service_role;

with seeded as (
  insert into public.trail_stops (trail_slug, day_number, stop_order, stop_type, name) values
    ('hidden-delhi-arrival-to-departure', 1, 1, 'arrival', 'IGI Airport (DEL)'),
    ('hidden-delhi-arrival-to-departure', 1, 2, 'transport', 'Airport Express metro'),
    ('hidden-delhi-arrival-to-departure', 1, 3, 'monument', 'Khirki Masjid'),
    ('hidden-delhi-arrival-to-departure', 1, 4, 'monument', 'Begumpur Masjid'),
    ('hidden-delhi-arrival-to-departure', 1, 5, 'monument', 'Bijay Mandal'),
    ('hidden-delhi-arrival-to-departure', 1, 6, 'monument', 'Lal Gumbad'),
    ('hidden-delhi-arrival-to-departure', 1, 7, 'eat', 'Lunch spot (TBD)'),
    ('hidden-delhi-arrival-to-departure', 1, 8, 'shop', 'Dilli Haat INA'),
    ('hidden-delhi-arrival-to-departure', 1, 9, 'eat', 'Dinner spot (TBD)'),
    ('hidden-delhi-arrival-to-departure', 2, 10, 'eat', 'Lakhori at Haveli Dharampura'),
    ('hidden-delhi-arrival-to-departure', 2, 11, 'shop', 'Artisan shop in Old Delhi (TBD)'),
    ('hidden-delhi-arrival-to-departure', 2, 12, 'monument', 'Monument (TBD)'),
    ('hidden-delhi-arrival-to-departure', 2, 13, 'shop', 'State emporium on Janpath (TBD)'),
    ('hidden-delhi-arrival-to-departure', 2, 14, 'departure', 'IGI Airport (DEL)')
  returning id, stop_order
)
insert into public.trail_legs (from_stop_id)
select id from seeded where stop_order < 14;