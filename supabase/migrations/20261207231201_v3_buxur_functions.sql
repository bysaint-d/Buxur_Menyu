-- Buxur Lounge V3: server-side operations.
-- Stamp balances, orders, and reservations change only through these functions.
-- Role checks read v3_buxur_staff. They do not trust editable profile claims.

create or replace function public.v3_buxur_staff_role()
returns text
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select s.role
  from public.v3_buxur_staff as s
  where s.user_id = (select auth.uid())
    and s.is_active
  limit 1
$$;

revoke all on function public.v3_buxur_staff_role() from public, anon;
grant execute on function public.v3_buxur_staff_role() to authenticated, service_role;

create or replace function public.v3_buxur_covers_used(p_date date, p_time time, p_duration integer)
returns integer
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select coalesce(sum(r.guests), 0)::integer
  from public.v3_buxur_reservations as r
  where r.reserved_on = p_date
    and r.status in ('pending', 'confirmed', 'arrived')
    and r.slot_time < (p_time + make_interval(mins => p_duration))
    and p_time < (r.slot_time + make_interval(mins => p_duration))
$$;

revoke all on function public.v3_buxur_covers_used(date, time, integer) from public, anon, authenticated;

create or replace function public.v3_buxur_place_order(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_name text := btrim(p->>'customer_name');
  v_phone text := btrim(p->>'phone');
  v_type text := btrim(p->>'order_type');
  v_table text := nullif(btrim(coalesce(p->>'table_number', '')), '');
  v_notes text := nullif(btrim(coalesce(p->>'notes', '')), '');
  v_key text := nullif(btrim(coalesce(p->>'idempotency_key', '')), '');
  v_item jsonb;
  v_product public.v3_buxur_products%rowtype;
  v_variant_id bigint;
  v_variant_name text;
  v_price numeric(10, 2);
  v_qty integer;
  v_order_id bigint;
  v_code text;
  v_total numeric(10, 2) := 0;
  v_enabled boolean;
  v_existing public.v3_buxur_orders%rowtype;
  v_needs_variant boolean;
begin
  if v_key is not null then
    if char_length(v_key) > 80 then
      raise exception 'invalid items';
    end if;
    select * into v_existing from public.v3_buxur_orders where idempotency_key = v_key;
    if found then
      return jsonb_build_object(
        'ok', true, 'id', v_existing.id, 'code', v_existing.public_code,
        'total', v_existing.total, 'status', v_existing.status, 'replayed', true
      );
    end if;
  end if;

  if coalesce((select orders_enabled from public.v3_buxur_restaurant_settings where id = 1), false) is not true then
    raise exception 'orders disabled';
  end if;
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid name';
  end if;
  if v_phone is null or char_length(regexp_replace(v_phone, '\D', '', 'g')) < 7 or char_length(v_phone) > 24 then
    raise exception 'invalid phone';
  end if;
  if v_notes is not null and char_length(v_notes) > 500 then
    raise exception 'notes too long';
  end if;
  if v_table is not null and char_length(v_table) > 12 then
    raise exception 'table number required';
  end if;

  select (elem->>'enabled')::boolean into v_enabled
  from public.v3_buxur_restaurant_settings as s
  cross join lateral jsonb_array_elements(s.order_types) as elem
  where s.id = 1 and elem->>'id' = v_type;

  if coalesce(v_enabled, false) is not true then
    raise exception 'order type disabled';
  end if;
  if v_type = 'table' and v_table is null then
    raise exception 'table number required';
  end if;
  if jsonb_typeof(p->'items') <> 'array'
    or jsonb_array_length(p->'items') < 1
    or jsonb_array_length(p->'items') > 40 then
    raise exception 'invalid items';
  end if;

  v_code := upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));
  insert into public.v3_buxur_orders (
    public_code, customer_name, phone, order_type, table_number, notes, status, subtotal, total, idempotency_key
  ) values (
    v_code, v_name, v_phone, v_type, v_table, v_notes, 'pending', 0, 0, v_key
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p->'items') as item(value)
  loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'invalid quantity';
    end if;
    select * into v_product from public.v3_buxur_products where id = (v_item->>'product_id')::bigint;
    if not found or v_product.is_available is not true then
      raise exception 'unavailable product';
    end if;
    if not exists (
      select 1 from public.v3_buxur_categories as c
      where c.id = v_product.category_id and c.is_published
    ) then
      raise exception 'unavailable product';
    end if;

    select exists (
      select 1 from public.v3_buxur_product_variants as variant
      where variant.product_id = v_product.id and variant.is_available
    ) into v_needs_variant;

    v_variant_id := null;
    v_variant_name := null;
    if v_needs_variant then
      if nullif(v_item->>'variant_id', '') is null then
        raise exception 'variant required';
      end if;
      select variant.id, variant.name_az, variant.price
        into v_variant_id, v_variant_name, v_price
      from public.v3_buxur_product_variants as variant
      where variant.id = (v_item->>'variant_id')::bigint
        and variant.product_id = v_product.id
        and variant.is_available;
      if not found then
        raise exception 'invalid variant';
      end if;
    else
      if v_product.price is null then
        raise exception 'product has no price';
      end if;
      v_price := v_product.price;
    end if;

    insert into public.v3_buxur_order_items (
      order_id, product_id, variant_id, name_snapshot, variant_snapshot, unit_price, quantity, line_total
    ) values (
      v_order_id, v_product.id, v_variant_id, v_product.name_az, v_variant_name, v_price, v_qty, v_price * v_qty
    );
    v_total := v_total + (v_price * v_qty);
  end loop;

  update public.v3_buxur_orders
  set subtotal = v_total, total = v_total
  where id = v_order_id;

  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'order.create', 'order', v_order_id::text, jsonb_build_object('code', v_code, 'total', v_total));

  return jsonb_build_object(
    'ok', true, 'id', v_order_id, 'code', v_code, 'total', v_total, 'status', 'pending', 'replayed', false
  );
exception
  when unique_violation then
    select * into v_existing from public.v3_buxur_orders where idempotency_key = v_key;
    if found then
      return jsonb_build_object(
        'ok', true, 'id', v_existing.id, 'code', v_existing.public_code,
        'total', v_existing.total, 'status', v_existing.status, 'replayed', true
      );
    end if;
    raise;
end;
$$;

create or replace function public.v3_buxur_list_slots(p_date date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.v3_buxur_reservation_settings%rowtype;
  v_hours jsonb;
  v_dow integer;
  v_open time;
  v_close time;
  v_time time;
  v_used integer;
  v_slots jsonb := '[]'::jsonb;
begin
  if p_date is null then
    raise exception 'date in past';
  end if;
  select * into v_settings from public.v3_buxur_reservation_settings where id = 1;
  if not exists (select 1 from public.v3_buxur_restaurant_settings where id = 1 and reservations_enabled) then
    return '[]'::jsonb;
  end if;
  if p_date < (now() at time zone 'Asia/Baku')::date then
    return '[]'::jsonb;
  end if;
  v_dow := extract(dow from p_date)::integer;
  if not (v_dow = any (v_settings.open_days)) then
    return '[]'::jsonb;
  end if;
  if exists (select 1 from public.v3_buxur_blocked_dates where blocked_on = p_date) then
    return '[]'::jsonb;
  end if;

  select item into v_hours
  from public.v3_buxur_restaurant_settings as s
  cross join lateral jsonb_array_elements(s.hours) as item
  where s.id = 1 and (item->>'dow')::integer = v_dow
  limit 1;

  if v_hours is null or coalesce((v_hours->>'closed')::boolean, false) then
    return '[]'::jsonb;
  end if;
  v_open := (v_hours->>'open')::time;
  v_close := (v_hours->>'close')::time;
  if v_close <= v_open then
    return '[]'::jsonb;
  end if;

  for v_time in
    select gs::time
    from generate_series(
      p_date + v_open,
      (p_date + v_close) - interval '1 minute',
      make_interval(mins => v_settings.slot_minutes)
    ) as gs
  loop
    if exists (
      select 1 from public.v3_buxur_blocked_slots
      where blocked_on = p_date and slot_time = v_time
    ) then
      continue;
    end if;
    if ((p_date + v_time) at time zone 'Asia/Baku')
      < now() + make_interval(mins => v_settings.lead_time_minutes) then
      continue;
    end if;
    v_used := public.v3_buxur_covers_used(p_date, v_time, v_settings.duration_minutes);
    if v_settings.max_covers_per_slot - v_used > 0 then
      v_slots := v_slots || jsonb_build_array(jsonb_build_object(
        'time', to_char(v_time, 'HH24:MI'),
        'remaining', v_settings.max_covers_per_slot - v_used
      ));
    end if;
  end loop;

  return v_slots;
end;
$$;

create or replace function public.v3_buxur_create_reservation(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_date date := (p->>'date')::date;
  v_time time := (p->>'time')::time;
  v_guests integer := (p->>'guests')::integer;
  v_name text := btrim(p->>'customer_name');
  v_phone text := btrim(p->>'phone');
  v_note text := nullif(btrim(coalesce(p->>'note', '')), '');
  v_key text := nullif(btrim(coalesce(p->>'idempotency_key', '')), '');
  v_settings public.v3_buxur_reservation_settings%rowtype;
  v_hours jsonb;
  v_dow integer;
  v_used integer;
  v_id bigint;
  v_code text;
  v_existing public.v3_buxur_reservations%rowtype;
  v_open boolean;
begin
  if v_key is not null then
    select * into v_existing from public.v3_buxur_reservations where idempotency_key = v_key;
    if found then
      return jsonb_build_object(
        'ok', true, 'id', v_existing.id, 'code', v_existing.public_code,
        'status', v_existing.status, 'replayed', true
      );
    end if;
  end if;

  select reservations_enabled into v_open from public.v3_buxur_restaurant_settings where id = 1;
  if coalesce(v_open, false) is not true then
    raise exception 'reservations disabled';
  end if;
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid name';
  end if;
  if v_phone is null or char_length(regexp_replace(v_phone, '\D', '', 'g')) < 7 then
    raise exception 'invalid phone';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'notes too long';
  end if;
  if v_guests is null or v_guests < 1 then
    raise exception 'too many guests';
  end if;

  select * into v_settings from public.v3_buxur_reservation_settings where id = 1;
  if v_guests > v_settings.max_guests then
    raise exception 'too many guests';
  end if;
  if v_date < (now() at time zone 'Asia/Baku')::date then
    raise exception 'date in past';
  end if;
  if v_date > (now() at time zone 'Asia/Baku')::date + 120 then
    raise exception 'date in past';
  end if;
  v_dow := extract(dow from v_date)::integer;
  if not (v_dow = any (v_settings.open_days)) then
    raise exception 'closed day';
  end if;
  if exists (select 1 from public.v3_buxur_blocked_dates where blocked_on = v_date) then
    raise exception 'blocked date';
  end if;
  if exists (
    select 1 from public.v3_buxur_blocked_slots where blocked_on = v_date and slot_time = v_time
  ) then
    raise exception 'blocked slot';
  end if;

  select item into v_hours
  from public.v3_buxur_restaurant_settings as s
  cross join lateral jsonb_array_elements(s.hours) as item
  where s.id = 1 and (item->>'dow')::integer = v_dow
  limit 1;
  if v_hours is null or coalesce((v_hours->>'closed')::boolean, false) then
    raise exception 'closed day';
  end if;
  if v_time < (v_hours->>'open')::time or v_time >= (v_hours->>'close')::time then
    raise exception 'blocked slot';
  end if;
  if ((v_date + v_time) at time zone 'Asia/Baku')
    < now() + make_interval(mins => v_settings.lead_time_minutes) then
    raise exception 'inside lead time';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('buxur-reservation-' || v_date::text, 0::bigint));
  v_used := public.v3_buxur_covers_used(v_date, v_time, v_settings.duration_minutes);
  if v_used + v_guests > v_settings.max_covers_per_slot then
    raise exception 'slot full';
  end if;

  v_code := upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));
  insert into public.v3_buxur_reservations (
    public_code, reserved_on, slot_time, guests, customer_name, phone, note, status, idempotency_key
  ) values (
    v_code, v_date, v_time, v_guests, v_name, v_phone, v_note, 'pending', v_key
  ) returning id into v_id;

  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'reservation.create', 'reservation', v_id::text, jsonb_build_object('code', v_code));

  return jsonb_build_object('ok', true, 'id', v_id, 'code', v_code, 'status', 'pending', 'replayed', false);
exception
  when unique_violation then
    select * into v_existing from public.v3_buxur_reservations where idempotency_key = v_key;
    if found then
      return jsonb_build_object(
        'ok', true, 'id', v_existing.id, 'code', v_existing.public_code,
        'status', v_existing.status, 'replayed', true
      );
    end if;
    raise;
end;
$$;

create or replace function public.v3_buxur_cancel_reservation(p_code text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.v3_buxur_reservations%rowtype;
  v_settings public.v3_buxur_reservation_settings%rowtype;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  select * into v_settings from public.v3_buxur_reservation_settings where id = 1;
  select * into v_row from public.v3_buxur_reservations where public_code = upper(btrim(coalesce(p_code, '')));
  if not found
    or regexp_replace(v_row.phone, '\D', '', 'g') <> v_phone
    or v_row.status not in ('pending', 'confirmed')
    or ((v_row.reserved_on + v_row.slot_time) at time zone 'Asia/Baku')
      < now() + make_interval(hours => v_settings.cancellation_hours) then
    raise exception 'reservation not cancellable';
  end if;
  update public.v3_buxur_reservations set status = 'cancelled' where id = v_row.id;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'reservation.cancel', 'reservation', v_row.id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'id', v_row.id, 'status', 'cancelled');
end;
$$;

create or replace function public.v3_buxur_set_order_status(p_id bigint, p_status text, p_notes text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  if coalesce(public.v3_buxur_staff_role(), '') not in ('owner', 'manager', 'staff') then
    raise exception 'not staff';
  end if;
  if p_status not in ('pending', 'accepted', 'preparing', 'ready', 'completed', 'rejected', 'cancelled') then
    raise exception 'invalid status';
  end if;
  update public.v3_buxur_orders
  set status = p_status,
      internal_notes = case when p_notes is null then internal_notes else left(p_notes, 1000) end
  where id = p_id
  returning id into v_id;
  if v_id is null then
    raise exception 'not found';
  end if;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'order.status', 'order', p_id::text, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'id', v_id, 'status', p_status);
end;
$$;

create or replace function public.v3_buxur_set_reservation_status(p_id bigint, p_status text, p_notes text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  if coalesce(public.v3_buxur_staff_role(), '') not in ('owner', 'manager', 'staff') then
    raise exception 'not staff';
  end if;
  if p_status not in ('pending', 'confirmed', 'rejected', 'cancelled', 'arrived', 'completed', 'no_show') then
    raise exception 'invalid status';
  end if;
  update public.v3_buxur_reservations
  set status = p_status,
      internal_notes = case when p_notes is null then internal_notes else left(p_notes, 1000) end
  where id = p_id
  returning id into v_id;
  if v_id is null then
    raise exception 'not found';
  end if;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'reservation.status', 'reservation', p_id::text, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'id', v_id, 'status', p_status);
end;
$$;

create or replace function public.v3_buxur_ensure_customer(p_name text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_email text := nullif(auth.jwt() ->> 'email', '');
  v_customer_id bigint;
  v_code text;
  v_balance integer;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid name';
  end if;
  if char_length(regexp_replace(v_phone, '\D', '', 'g')) < 7 then
    raise exception 'invalid phone';
  end if;

  insert into public.v3_buxur_customers (user_id, name, phone, email)
  values (v_uid, v_name, v_phone, v_email)
  on conflict (user_id) do update
    set name = excluded.name,
        phone = excluded.phone,
        email = excluded.email
  returning id into v_customer_id;

  insert into public.v3_buxur_loyalty_cards (customer_id, public_code)
  values (v_customer_id, encode(extensions.gen_random_bytes(16), 'hex'))
  on conflict (customer_id) do nothing;

  select public_code, stamp_balance into v_code, v_balance
  from public.v3_buxur_loyalty_cards
  where customer_id = v_customer_id;

  return jsonb_build_object('ok', true, 'card_code', v_code, 'stamp_balance', v_balance);
exception
  when unique_violation then
    raise exception 'phone taken';
end;
$$;

create or replace function public.v3_buxur_lookup_card(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card public.v3_buxur_loyalty_cards%rowtype;
  v_name text;
  v_campaign public.v3_buxur_loyalty_campaigns%rowtype;
  v_rewards jsonb;
  v_campaign_json jsonb := null;
  v_today date := (now() at time zone 'Asia/Baku')::date;
begin
  if coalesce(public.v3_buxur_staff_role(), '') not in ('owner', 'manager', 'staff') then
    raise exception 'not staff';
  end if;
  select * into v_card
  from public.v3_buxur_loyalty_cards
  where public_code = lower(btrim(coalesce(p_code, '')));
  if not found then
    raise exception 'invalid card';
  end if;
  select c.name into v_name
  from public.v3_buxur_customers as c
  where c.id = v_card.customer_id;

  select * into v_campaign
  from public.v3_buxur_loyalty_campaigns
  where is_active
    and (starts_on is null or starts_on <= v_today)
    and (ends_on is null or ends_on >= v_today)
  limit 1;
  if found then
    v_campaign_json := jsonb_build_object(
      'id', v_campaign.id,
      'title', v_campaign.title,
      'is_example', v_campaign.is_example,
      'stamps_required', v_campaign.stamps_required,
      'min_purchase', v_campaign.min_purchase,
      'stamps_per_qualifying', v_campaign.stamps_per_qualifying,
      'max_stamps_per_transaction', v_campaign.max_stamps_per_transaction,
      'award_mode', v_campaign.award_mode,
      'reward_title', v_campaign.reward_title,
      'eligible_category_ids', to_jsonb(v_campaign.eligible_category_ids)
    );
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.title,
    'status', r.status,
    'expires_at', r.expires_at
  ) order by r.id), '[]'::jsonb)
  into v_rewards
  from public.v3_buxur_rewards as r
  where r.card_id = v_card.id
    and r.status in ('unlocked', 'redemption_pending');

  return jsonb_build_object(
    'ok', true,
    'card_id', v_card.id,
    'public_code', v_card.public_code,
    'customer_name', v_name,
    'stamp_balance', v_card.stamp_balance,
    'campaign', v_campaign_json,
    'open_rewards', v_rewards
  );
end;
$$;

create or replace function public.v3_buxur_award_stamps(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role text := public.v3_buxur_staff_role();
  v_code text := lower(btrim(coalesce(p->>'code', '')));
  v_amount numeric(10, 2) := (p->>'amount')::numeric;
  v_ref text := nullif(btrim(coalesce(p->>'purchase_ref', '')), '');
  v_key text := nullif(btrim(coalesce(p->>'idempotency_key', '')), '');
  v_category bigint := nullif(p->>'category_id', '')::bigint;
  v_card public.v3_buxur_loyalty_cards%rowtype;
  v_campaign public.v3_buxur_loyalty_campaigns%rowtype;
  v_today date := (now() at time zone 'Asia/Baku')::date;
  v_stamps integer;
  v_balance integer;
  v_unlocked integer := 0;
  v_tx_id bigint;
  v_existing public.v3_buxur_stamp_transactions%rowtype;
begin
  if coalesce(v_role, '') not in ('owner', 'manager', 'staff') then
    raise exception 'not staff';
  end if;
  if v_key is null or char_length(v_key) > 80 then
    raise exception 'invalid items';
  end if;
  select * into v_existing from public.v3_buxur_stamp_transactions where idempotency_key = v_key;
  if found then
    select stamp_balance into v_balance from public.v3_buxur_loyalty_cards where id = v_existing.card_id;
    return jsonb_build_object(
      'ok', true, 'replayed', true, 'stamps', v_existing.stamps,
      'stamp_balance', v_balance, 'transaction_id', v_existing.id
    );
  end if;
  if v_amount is null or v_amount < 0 then
    raise exception 'invalid amount';
  end if;

  select * into v_card from public.v3_buxur_loyalty_cards where public_code = v_code for update;
  if not found then
    raise exception 'invalid card';
  end if;
  select * into v_campaign
  from public.v3_buxur_loyalty_campaigns
  where is_active
    and (starts_on is null or starts_on <= v_today)
    and (ends_on is null or ends_on >= v_today)
  limit 1;
  if not found then
    raise exception 'no active campaign';
  end if;
  if v_amount < v_campaign.min_purchase then
    raise exception 'purchase below minimum';
  end if;
  if cardinality(v_campaign.eligible_category_ids) > 0
    and (v_category is null or not v_category = any (v_campaign.eligible_category_ids)) then
    raise exception 'category not eligible';
  end if;
  if v_campaign.award_mode = 'per_visit' and exists (
    select 1 from public.v3_buxur_stamp_transactions as tx
    where tx.card_id = v_card.id
      and tx.campaign_id = v_campaign.id
      and tx.stamps > 0
      and (tx.created_at at time zone 'Asia/Baku')::date = v_today
  ) then
    raise exception 'already stamped this visit';
  end if;

  v_stamps := least(v_campaign.stamps_per_qualifying, v_campaign.max_stamps_per_transaction);
  if v_stamps < 1 then
    raise exception 'invalid stamp amount';
  end if;

  insert into public.v3_buxur_stamp_transactions (
    card_id, campaign_id, staff_user_id, stamps, purchase_amount, purchase_ref, reason, idempotency_key
  ) values (
    v_card.id, v_campaign.id, (select auth.uid()), v_stamps, v_amount, v_ref, 'award', v_key
  ) returning id into v_tx_id;

  v_balance := v_card.stamp_balance + v_stamps;
  while v_balance >= v_campaign.stamps_required loop
    v_balance := v_balance - v_campaign.stamps_required;
    insert into public.v3_buxur_rewards (card_id, campaign_id, title, description, status, expires_at)
    values (
      v_card.id, v_campaign.id, v_campaign.reward_title, v_campaign.reward_description, 'unlocked',
      now() + make_interval(days => v_campaign.reward_valid_days)
    );
    v_unlocked := v_unlocked + 1;
  end loop;

  update public.v3_buxur_loyalty_cards set stamp_balance = v_balance where id = v_card.id;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values (
    (select auth.uid()), 'stamp.award', 'loyalty_card', v_card.id::text,
    jsonb_build_object('stamps', v_stamps, 'transaction_id', v_tx_id, 'unlocked', v_unlocked)
  );

  return jsonb_build_object(
    'ok', true, 'replayed', false, 'stamps', v_stamps, 'stamp_balance', v_balance,
    'rewards_unlocked', v_unlocked, 'transaction_id', v_tx_id
  );
exception
  when unique_violation then
    select * into v_existing from public.v3_buxur_stamp_transactions where idempotency_key = v_key;
    if found then
      select stamp_balance into v_balance from public.v3_buxur_loyalty_cards where id = v_existing.card_id;
      return jsonb_build_object(
        'ok', true, 'replayed', true, 'stamps', v_existing.stamps,
        'stamp_balance', v_balance, 'transaction_id', v_existing.id
      );
    end if;
    raise exception 'duplicate purchase reference';
end;
$$;

create or replace function public.v3_buxur_reverse_stamp(p_id bigint, p_reason text, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.v3_buxur_staff_role();
  v_tx public.v3_buxur_stamp_transactions%rowtype;
  v_card public.v3_buxur_loyalty_cards%rowtype;
  v_balance integer;
  v_new_id bigint;
begin
  if coalesce(v_role, '') not in ('owner', 'manager') then
    raise exception 'not manager';
  end if;
  if p_key is null or char_length(btrim(p_key)) < 8 then
    raise exception 'invalid items';
  end if;
  if exists (select 1 from public.v3_buxur_stamp_transactions where idempotency_key = p_key) then
    return jsonb_build_object('ok', true, 'replayed', true);
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'invalid name';
  end if;
  if exists (select 1 from public.v3_buxur_stamp_transactions where reverses_id = p_id) then
    raise exception 'already reversed';
  end if;

  select * into v_tx from public.v3_buxur_stamp_transactions where id = p_id for update;
  if not found or v_tx.stamps < 0 then
    raise exception 'not found';
  end if;
  select * into v_card from public.v3_buxur_loyalty_cards where id = v_tx.card_id for update;
  if v_card.stamp_balance - v_tx.stamps < 0 then
    raise exception 'negative balance';
  end if;
  v_balance := v_card.stamp_balance - v_tx.stamps;
  insert into public.v3_buxur_stamp_transactions (
    card_id, campaign_id, staff_user_id, stamps, purchase_amount, purchase_ref, reason, idempotency_key, reverses_id
  ) values (
    v_tx.card_id, v_tx.campaign_id, (select auth.uid()), -v_tx.stamps, v_tx.purchase_amount,
    null, left(btrim(p_reason), 300), p_key, v_tx.id
  ) returning id into v_new_id;
  update public.v3_buxur_loyalty_cards set stamp_balance = v_balance where id = v_card.id;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values (
    (select auth.uid()), 'stamp.reverse', 'stamp_transaction', v_tx.id::text,
    jsonb_build_object('reversal_id', v_new_id, 'reason', left(btrim(p_reason), 300))
  );
  return jsonb_build_object('ok', true, 'stamp_balance', v_balance, 'transaction_id', v_new_id, 'replayed', false);
end;
$$;

create or replace function public.v3_buxur_request_redemption(p_reward_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_reward public.v3_buxur_rewards%rowtype;
  v_token text;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select r.* into v_reward
  from public.v3_buxur_rewards as r
  join public.v3_buxur_loyalty_cards as card on card.id = r.card_id
  join public.v3_buxur_customers as customer on customer.id = card.customer_id
  where r.id = p_reward_id
    and customer.user_id = (select auth.uid())
  for update of r;
  if not found then
    raise exception 'reward not redeemable';
  end if;
  if v_reward.expires_at is not null and v_reward.expires_at < now() and v_reward.status <> 'redeemed' then
    update public.v3_buxur_rewards
    set status = 'expired', redemption_token = null, token_expires_at = null
    where id = v_reward.id;
    raise exception 'reward expired';
  end if;
  if v_reward.status = 'redeemed' then
    raise exception 'already redeemed';
  end if;
  if v_reward.status not in ('unlocked', 'redemption_pending') then
    raise exception 'reward not redeemable';
  end if;
  if v_reward.status = 'redemption_pending'
    and v_reward.token_expires_at is not null
    and v_reward.token_expires_at > now()
    and v_reward.redemption_token is not null then
    return jsonb_build_object(
      'ok', true,
      'token', v_reward.redemption_token,
      'expires_at', v_reward.token_expires_at
    );
  end if;

  v_token := encode(extensions.gen_random_bytes(18), 'hex');
  update public.v3_buxur_rewards
  set status = 'redemption_pending',
      redemption_token = v_token,
      token_expires_at = now() + interval '15 minutes'
  where id = v_reward.id;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'reward.request', 'reward', v_reward.id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'token', v_token, 'expires_at', now() + interval '15 minutes');
end;
$$;

create or replace function public.v3_buxur_redeem_reward(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := lower(btrim(coalesce(p->>'token', '')));
  v_key text := nullif(btrim(coalesce(p->>'idempotency_key', '')), '');
  v_reward public.v3_buxur_rewards%rowtype;
  v_existing public.v3_buxur_reward_redemptions%rowtype;
begin
  if coalesce(public.v3_buxur_staff_role(), '') not in ('owner', 'manager', 'staff') then
    raise exception 'not staff';
  end if;
  if v_key is null then
    raise exception 'invalid items';
  end if;
  select * into v_existing from public.v3_buxur_reward_redemptions where idempotency_key = v_key;
  if found then
    return jsonb_build_object('ok', true, 'replayed', true, 'reward_id', v_existing.reward_id);
  end if;

  select * into v_reward from public.v3_buxur_rewards where redemption_token = v_token for update;
  if not found then
    raise exception 'invalid token';
  end if;
  if v_reward.status = 'redeemed' then
    raise exception 'already redeemed';
  end if;
  if v_reward.status <> 'redemption_pending' then
    raise exception 'reward not redeemable';
  end if;
  if v_reward.token_expires_at is null or v_reward.token_expires_at < now() then
    update public.v3_buxur_rewards
    set status = 'unlocked', redemption_token = null, token_expires_at = null
    where id = v_reward.id;
    raise exception 'token expired';
  end if;
  if v_reward.expires_at is not null and v_reward.expires_at < now() then
    update public.v3_buxur_rewards
    set status = 'expired', redemption_token = null, token_expires_at = null
    where id = v_reward.id;
    raise exception 'reward expired';
  end if;

  update public.v3_buxur_rewards
  set status = 'redeemed',
      redeemed_at = now(),
      redeemed_by = (select auth.uid()),
      redemption_token = null,
      token_expires_at = null
  where id = v_reward.id;
  insert into public.v3_buxur_reward_redemptions (reward_id, card_id, staff_user_id, idempotency_key)
  values (v_reward.id, v_reward.card_id, (select auth.uid()), v_key);
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values ((select auth.uid()), 'reward.redeem', 'reward', v_reward.id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'replayed', false, 'reward_id', v_reward.id, 'title', v_reward.title);
exception
  when unique_violation then
    raise exception 'already redeemed';
end;
$$;

create or replace function public.v3_buxur_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.v3_buxur_staff_role();
  v_today date := (now() at time zone 'Asia/Baku')::date;
  v_recent jsonb := '[]'::jsonb;
begin
  if coalesce(v_role, '') not in ('owner', 'manager', 'staff') then
    raise exception 'not staff';
  end if;
  if v_role in ('owner', 'manager') then
    select coalesce(jsonb_agg(jsonb_build_object(
      'action', row.action,
      'entity', row.entity,
      'entity_id', row.entity_id,
      'created_at', row.created_at
    ) order by row.created_at desc), '[]'::jsonb)
    into v_recent
    from (
      select action, entity, entity_id, created_at
      from public.v3_buxur_audit_logs
      order by created_at desc
      limit 8
    ) as row;
  end if;

  return jsonb_build_object(
    'orders_today', (
      select count(*) from public.v3_buxur_orders
      where (created_at at time zone 'Asia/Baku')::date = v_today
    ),
    'orders_pending', (select count(*) from public.v3_buxur_orders where status = 'pending'),
    'reservations_today', (select count(*) from public.v3_buxur_reservations where reserved_on = v_today),
    'reservations_pending', (select count(*) from public.v3_buxur_reservations where status = 'pending'),
    'loyalty_customers', (select count(*) from public.v3_buxur_loyalty_cards),
    'stamps_awarded', (
      select coalesce(sum(stamps), 0) from public.v3_buxur_stamp_transactions where stamps > 0
    ),
    'rewards_redeemed', (select count(*) from public.v3_buxur_rewards where status = 'redeemed'),
    'recent', v_recent
  );
end;
$$;

revoke all on function public.v3_buxur_place_order(jsonb) from public;
revoke all on function public.v3_buxur_list_slots(date) from public;
revoke all on function public.v3_buxur_create_reservation(jsonb) from public;
revoke all on function public.v3_buxur_cancel_reservation(text, text) from public;
revoke all on function public.v3_buxur_set_order_status(bigint, text, text) from public;
revoke all on function public.v3_buxur_set_reservation_status(bigint, text, text) from public;
revoke all on function public.v3_buxur_ensure_customer(text, text) from public;
revoke all on function public.v3_buxur_lookup_card(text) from public;
revoke all on function public.v3_buxur_award_stamps(jsonb) from public;
revoke all on function public.v3_buxur_reverse_stamp(bigint, text, text) from public;
revoke all on function public.v3_buxur_request_redemption(bigint) from public;
revoke all on function public.v3_buxur_redeem_reward(jsonb) from public;
revoke all on function public.v3_buxur_dashboard_stats() from public;

grant execute on function public.v3_buxur_place_order(jsonb) to anon, authenticated, service_role;
grant execute on function public.v3_buxur_list_slots(date) to anon, authenticated, service_role;
grant execute on function public.v3_buxur_create_reservation(jsonb) to anon, authenticated, service_role;
grant execute on function public.v3_buxur_cancel_reservation(text, text) to anon, authenticated, service_role;
grant execute on function public.v3_buxur_set_order_status(bigint, text, text) to authenticated, service_role;
grant execute on function public.v3_buxur_set_reservation_status(bigint, text, text) to authenticated, service_role;
grant execute on function public.v3_buxur_ensure_customer(text, text) to authenticated, service_role;
grant execute on function public.v3_buxur_lookup_card(text) to authenticated, service_role;
grant execute on function public.v3_buxur_award_stamps(jsonb) to authenticated, service_role;
grant execute on function public.v3_buxur_reverse_stamp(bigint, text, text) to authenticated, service_role;
grant execute on function public.v3_buxur_request_redemption(bigint) to authenticated, service_role;
grant execute on function public.v3_buxur_redeem_reward(jsonb) to authenticated, service_role;
grant execute on function public.v3_buxur_dashboard_stats() to authenticated, service_role;
