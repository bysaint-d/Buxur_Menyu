-- Buxur Lounge V3 schema.
-- Apply only to the new Buxur Supabase project.
-- Do not run this against a Chai Mood database.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.v3_buxur_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.v3_buxur_touch_updated_at() from public, anon;
grant execute on function public.v3_buxur_touch_updated_at() to authenticated, service_role;

create table public.v3_buxur_restaurant_settings (
  id smallint primary key default 1,
  name text not null,
  description text not null default '',
  address text not null,
  phone text not null,
  instagram text not null default 'https://www.instagram.com/buxur.lounge/',
  whatsapp text not null default '',
  map_url text not null default '',
  logo_path text,
  cover_path text,
  currency text not null default 'AZN',
  default_language text not null default 'az',
  colors jsonb not null default '{}'::jsonb,
  typography text not null default 'inter',
  footer_text text not null default '',
  hours jsonb not null default '[]'::jsonb,
  hours_confirmed boolean not null default false,
  homepage jsonb not null default '{}'::jsonb,
  order_types jsonb not null default '[]'::jsonb,
  orders_enabled boolean not null default true,
  reservations_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_settings_singleton check (id = 1),
  constraint v3_buxur_settings_lang check (default_language in ('az', 'en', 'ru')),
  constraint v3_buxur_settings_type check (typography in ('inter', 'serif')),
  constraint v3_buxur_settings_currency check (currency = 'AZN')
);

create table public.v3_buxur_gallery (
  id bigint generated always as identity primary key,
  path text not null,
  alt text not null default '',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.v3_buxur_categories (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name_az text not null,
  name_en text,
  name_ru text,
  sort integer not null,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.v3_buxur_products (
  id bigint generated always as identity primary key,
  category_id bigint not null references public.v3_buxur_categories (id) on delete restrict,
  slug text not null unique,
  name_az text not null,
  name_en text,
  name_ru text,
  description_az text not null default '',
  description_en text,
  description_ru text,
  price numeric(10, 2),
  currency text not null default 'AZN',
  image_path text,
  image_status text not null default 'missing',
  image_focus text not null default '50% 50%',
  is_available boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_products_image_status check (image_status in ('ready', 'pending', 'missing')),
  constraint v3_buxur_products_price_nonneg check (price is null or price >= 0),
  constraint v3_buxur_products_currency check (currency = 'AZN')
);

create table public.v3_buxur_product_variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.v3_buxur_products (id) on delete cascade,
  name_az text not null,
  name_en text,
  name_ru text,
  price numeric(10, 2) not null,
  is_available boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_variants_price_nonneg check (price >= 0),
  unique (product_id, name_az)
);

create table public.v3_buxur_orders (
  id bigint generated always as identity primary key,
  public_code text not null unique,
  customer_name text not null,
  phone text not null,
  order_type text not null,
  table_number text,
  notes text,
  status text not null default 'pending',
  subtotal numeric(10, 2) not null default 0,
  total numeric(10, 2) not null default 0,
  internal_notes text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_orders_status check (
    status in ('pending', 'accepted', 'preparing', 'ready', 'completed', 'rejected', 'cancelled')
  ),
  constraint v3_buxur_orders_money check (subtotal >= 0 and total >= 0)
);

create unique index v3_buxur_orders_idempotency_uidx
  on public.v3_buxur_orders (idempotency_key)
  where idempotency_key is not null;

create table public.v3_buxur_order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.v3_buxur_orders (id) on delete cascade,
  product_id bigint references public.v3_buxur_products (id) on delete restrict,
  variant_id bigint references public.v3_buxur_product_variants (id) on delete restrict,
  name_snapshot text not null,
  variant_snapshot text,
  unit_price numeric(10, 2) not null,
  quantity integer not null,
  line_total numeric(10, 2) not null,
  constraint v3_buxur_order_items_qty check (quantity between 1 and 20),
  constraint v3_buxur_order_items_price check (unit_price >= 0 and line_total >= 0)
);

create table public.v3_buxur_reservation_settings (
  id smallint primary key default 1,
  duration_minutes integer not null default 90,
  max_guests integer not null default 12,
  max_covers_per_slot integer not null default 40,
  lead_time_minutes integer not null default 60,
  cancellation_hours integer not null default 2,
  slot_minutes integer not null default 30,
  open_days integer[] not null default '{0,1,2,3,4,5,6}',
  updated_at timestamptz not null default now(),
  constraint v3_buxur_res_settings_one check (id = 1),
  constraint v3_buxur_res_settings_positive check (
    duration_minutes between 30 and 300
    and max_guests between 1 and 100
    and max_covers_per_slot between 1 and 500
    and lead_time_minutes between 0 and 10080
    and cancellation_hours between 0 and 168
    and slot_minutes in (15, 30, 60)
  )
);

create table public.v3_buxur_blocked_dates (
  id bigint generated always as identity primary key,
  blocked_on date not null unique,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create table public.v3_buxur_blocked_slots (
  id bigint generated always as identity primary key,
  blocked_on date not null,
  slot_time time not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (blocked_on, slot_time)
);

create table public.v3_buxur_reservations (
  id bigint generated always as identity primary key,
  public_code text not null unique,
  reserved_on date not null,
  slot_time time not null,
  guests integer not null,
  customer_name text not null,
  phone text not null,
  note text,
  status text not null default 'pending',
  internal_notes text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_reservations_status check (
    status in ('pending', 'confirmed', 'rejected', 'cancelled', 'arrived', 'completed', 'no_show')
  ),
  constraint v3_buxur_reservations_guests check (guests between 1 and 100)
);

create unique index v3_buxur_reservations_idempotency_uidx
  on public.v3_buxur_reservations (idempotency_key)
  where idempotency_key is not null;

create table public.v3_buxur_customers (
  id bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index v3_buxur_customers_phone_uidx
  on public.v3_buxur_customers (phone)
  where phone <> '';

create table public.v3_buxur_staff (
  id bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null,
  role text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_staff_role check (role in ('owner', 'manager', 'staff'))
);

create table public.v3_buxur_loyalty_cards (
  id bigint generated always as identity primary key,
  customer_id bigint not null unique references public.v3_buxur_customers (id) on delete cascade,
  public_code text not null unique,
  stamp_balance integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_cards_balance check (stamp_balance >= 0),
  constraint v3_buxur_cards_code check (public_code ~ '^[a-f0-9]{32}$')
);

create table public.v3_buxur_loyalty_campaigns (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null default '',
  stamps_required integer not null,
  min_purchase numeric(10, 2) not null default 0,
  stamps_per_qualifying integer not null default 1,
  award_mode text not null default 'per_purchase',
  max_stamps_per_transaction integer not null default 1,
  reward_title text not null,
  reward_description text not null default '',
  reward_image_path text,
  reward_valid_days integer not null default 30,
  starts_on date,
  ends_on date,
  is_active boolean not null default false,
  is_example boolean not null default false,
  eligible_category_ids bigint[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint v3_buxur_campaign_stamps check (stamps_required between 1 and 50),
  constraint v3_buxur_campaign_min check (min_purchase >= 0),
  constraint v3_buxur_campaign_per check (stamps_per_qualifying between 1 and 20),
  constraint v3_buxur_campaign_max check (max_stamps_per_transaction between 1 and 20),
  constraint v3_buxur_campaign_mode check (award_mode in ('per_purchase', 'per_visit')),
  constraint v3_buxur_campaign_valid check (reward_valid_days between 1 and 365),
  constraint v3_buxur_campaign_dates check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create unique index v3_buxur_one_active_campaign
  on public.v3_buxur_loyalty_campaigns ((is_active))
  where is_active;

create table public.v3_buxur_rewards (
  id bigint generated always as identity primary key,
  card_id bigint not null references public.v3_buxur_loyalty_cards (id) on delete cascade,
  campaign_id bigint references public.v3_buxur_loyalty_campaigns (id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'unlocked',
  unlocked_at timestamptz not null default now(),
  expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by uuid,
  redemption_token text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint v3_buxur_rewards_status check (status in ('unlocked', 'redemption_pending', 'redeemed', 'expired'))
);

create unique index v3_buxur_rewards_token_uidx
  on public.v3_buxur_rewards (redemption_token)
  where redemption_token is not null;

create table public.v3_buxur_stamp_transactions (
  id bigint generated always as identity primary key,
  card_id bigint not null references public.v3_buxur_loyalty_cards (id) on delete cascade,
  campaign_id bigint references public.v3_buxur_loyalty_campaigns (id) on delete set null,
  staff_user_id uuid not null,
  stamps integer not null,
  purchase_amount numeric(10, 2),
  purchase_ref text,
  reason text not null default '',
  idempotency_key text not null unique,
  reverses_id bigint references public.v3_buxur_stamp_transactions (id),
  created_at timestamptz not null default now(),
  constraint v3_buxur_stamps_nonzero check (stamps <> 0)
);

create unique index v3_buxur_stamp_purchase_ref_uidx
  on public.v3_buxur_stamp_transactions (card_id, purchase_ref)
  where purchase_ref is not null and stamps > 0;

create table public.v3_buxur_reward_redemptions (
  id bigint generated always as identity primary key,
  reward_id bigint not null unique references public.v3_buxur_rewards (id) on delete restrict,
  card_id bigint not null references public.v3_buxur_loyalty_cards (id) on delete cascade,
  staff_user_id uuid not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table public.v3_buxur_audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.v3_buxur_translations (
  id bigint generated always as identity primary key,
  namespace text not null default 'ui',
  key text not null,
  az text,
  en text,
  ru text,
  updated_at timestamptz not null default now(),
  unique (namespace, key)
);

create index v3_buxur_products_category_sort_idx on public.v3_buxur_products (category_id, sort);
create index v3_buxur_variants_product_sort_idx on public.v3_buxur_product_variants (product_id, sort);
create index v3_buxur_order_items_order_idx on public.v3_buxur_order_items (order_id);
create index v3_buxur_order_items_product_idx on public.v3_buxur_order_items (product_id);
create index v3_buxur_order_items_variant_idx on public.v3_buxur_order_items (variant_id);
create index v3_buxur_orders_created_idx on public.v3_buxur_orders (created_at desc);
create index v3_buxur_orders_status_idx on public.v3_buxur_orders (status);
create index v3_buxur_reservations_slot_idx on public.v3_buxur_reservations (reserved_on, slot_time);
create index v3_buxur_reservations_status_idx on public.v3_buxur_reservations (status);
create index v3_buxur_reservations_phone_idx on public.v3_buxur_reservations (phone);
create index v3_buxur_blocked_slots_idx on public.v3_buxur_blocked_slots (blocked_on, slot_time);
create index v3_buxur_rewards_card_idx on public.v3_buxur_rewards (card_id);
create index v3_buxur_rewards_campaign_idx on public.v3_buxur_rewards (campaign_id);
create index v3_buxur_stamps_card_idx on public.v3_buxur_stamp_transactions (card_id, created_at desc);
create index v3_buxur_stamps_campaign_idx on public.v3_buxur_stamp_transactions (campaign_id);
create index v3_buxur_stamps_reverses_idx on public.v3_buxur_stamp_transactions (reverses_id);
create index v3_buxur_redemptions_card_idx on public.v3_buxur_reward_redemptions (card_id);
create index v3_buxur_audit_created_idx on public.v3_buxur_audit_logs (created_at desc);
create index v3_buxur_gallery_sort_idx on public.v3_buxur_gallery (sort);
create index v3_buxur_customers_user_idx on public.v3_buxur_customers (user_id);
create index v3_buxur_staff_user_idx on public.v3_buxur_staff (user_id);

create trigger v3_buxur_settings_touch before update on public.v3_buxur_restaurant_settings
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_categories_touch before update on public.v3_buxur_categories
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_products_touch before update on public.v3_buxur_products
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_variants_touch before update on public.v3_buxur_product_variants
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_orders_touch before update on public.v3_buxur_orders
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_res_settings_touch before update on public.v3_buxur_reservation_settings
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_reservations_touch before update on public.v3_buxur_reservations
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_customers_touch before update on public.v3_buxur_customers
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_staff_touch before update on public.v3_buxur_staff
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_cards_touch before update on public.v3_buxur_loyalty_cards
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_campaigns_touch before update on public.v3_buxur_loyalty_campaigns
  for each row execute function public.v3_buxur_touch_updated_at();
create trigger v3_buxur_translations_touch before update on public.v3_buxur_translations
  for each row execute function public.v3_buxur_touch_updated_at();

create or replace function public.v3_buxur_staff_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.role = 'owner' and (new.role <> 'owner' or new.is_active = false) then
    if (
      select count(*)
      from public.v3_buxur_staff
      where role = 'owner' and is_active and id <> old.id
    ) = 0 then
      raise exception 'last owner';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.v3_buxur_staff_guard() from public, anon;
grant execute on function public.v3_buxur_staff_guard() to authenticated, service_role;

create trigger v3_buxur_staff_guard before update on public.v3_buxur_staff
  for each row execute function public.v3_buxur_staff_guard();

create or replace function public.v3_buxur_customers_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id is immutable';
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  return new;
end;
$$;

revoke all on function public.v3_buxur_customers_guard() from public, anon;
grant execute on function public.v3_buxur_customers_guard() to authenticated, service_role;

create trigger v3_buxur_customers_guard before update on public.v3_buxur_customers
  for each row execute function public.v3_buxur_customers_guard();

insert into public.v3_buxur_restaurant_settings (
  id, name, description, address, phone, instagram, whatsapp, map_url, currency, default_language,
  colors, typography, footer_text, hours, hours_confirmed, homepage, order_types,
  orders_enabled, reservations_enabled
) values (
  1,
  'BUXUR LOUNGE',
  '',
  'İzzəddin Həsənoğlu küçəsi 14, Bakı, Azərbaycan',
  '+994 50 488 96 96',
  'https://www.instagram.com/buxur.lounge/',
  '994504889696',
  'https://www.google.com/maps/search/?api=1&query=%C4%B0zz%C9%99ddin+H%C9%99s%C9%99no%C4%9Flu+k%C3%BC%C3%A7%C9%99si+14+Bak%C4%B1',
  'AZN',
  'az',
  '{"bg":"#f6ead8","ink":"#2b1d12","brand":"#7a4a24","surface":"#f9f0e4","muted":"#5c4f43"}'::jsonb,
  'inter',
  'BUXUR LOUNGE',
  '[
    {"dow":0,"open":"00:00","close":"23:59","closed":false},
    {"dow":1,"open":"00:00","close":"23:59","closed":false},
    {"dow":2,"open":"00:00","close":"23:59","closed":false},
    {"dow":3,"open":"00:00","close":"23:59","closed":false},
    {"dow":4,"open":"00:00","close":"23:59","closed":false},
    {"dow":5,"open":"00:00","close":"23:59","closed":false},
    {"dow":6,"open":"00:00","close":"23:59","closed":false}
  ]'::jsonb,
  true,
  '{"intro":"","show_intro":true,"show_featured":true,"show_reservation":true,"show_loyalty":true,"show_gallery":true,"show_contact":true,"featured_slugs":[]}'::jsonb,
  '[{"id":"table","enabled":true,"label_az":"Masada","label_en":"At the table","label_ru":"За столом"}]'::jsonb,
  true,
  true
);

insert into public.v3_buxur_reservation_settings (id) values (1);

insert into public.v3_buxur_loyalty_campaigns (
  title, description, stamps_required, min_purchase, stamps_per_qualifying, award_mode,
  max_stamps_per_transaction, reward_title, reward_description, reward_valid_days,
  is_active, is_example
) values (
  'Nümunə kampaniya',
  'Bu sətir nümunədir və aktiv deyil. Real qaydanı admin paneldən yazın. 8 ştamp = pulsuz içki qaydası tətbiq olunmur.',
  8,
  10,
  1,
  'per_purchase',
  1,
  'Nümunə mükafat',
  'Nümunə mükafat. Kampaniya sönülüdür və müştəriyə verilmir.',
  30,
  false,
  true
);

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public)
    values ('v3-buxur-assets', 'v3-buxur-assets', true)
    on conflict (id) do nothing;
  end if;
end $$;
