alter table public.v3_buxur_orders
  add column if not exists customer_id bigint references public.v3_buxur_customers (id) on delete set null;
create index if not exists v3_buxur_orders_customer_idx on public.v3_buxur_orders (customer_id, created_at desc);

create or replace function public.v3_buxur_link_customer_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    select id into new.customer_id from public.v3_buxur_customers
    where user_id = auth.uid() and phone = new.phone;
    if new.customer_id is null then raise exception 'customer phone mismatch'; end if;
  end if;
  return new;
end;
$$;
revoke all on function public.v3_buxur_link_customer_order() from public, anon, authenticated;
drop trigger if exists v3_buxur_orders_link_customer on public.v3_buxur_orders;
create trigger v3_buxur_orders_link_customer before insert on public.v3_buxur_orders
for each row execute function public.v3_buxur_link_customer_order();

drop policy if exists v3_buxur_orders_read on public.v3_buxur_orders;
create policy v3_buxur_orders_read on public.v3_buxur_orders
for select to authenticated
using (
  (select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff')
  or customer_id = (select id from public.v3_buxur_customers where user_id = (select auth.uid()))
);

drop policy if exists v3_buxur_order_items_read on public.v3_buxur_order_items;
create policy v3_buxur_order_items_read on public.v3_buxur_order_items
for select to authenticated
using (
  (select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff')
  or exists (select 1 from public.v3_buxur_orders where id = order_id)
);

create or replace function public.v3_buxur_adjust_stamps(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role text := public.v3_buxur_staff_role();
  v_code text := lower(btrim(coalesce(p->>'code', '')));
  v_amount integer := (p->>'amount')::integer;
  v_reason text := btrim(coalesce(p->>'reason', ''));
  v_key text := nullif(btrim(coalesce(p->>'idempotency_key', '')), '');
  v_card public.v3_buxur_loyalty_cards%rowtype;
  v_campaign public.v3_buxur_loyalty_campaigns%rowtype;
  v_existing public.v3_buxur_stamp_transactions%rowtype;
  v_balance integer;
  v_unlocked integer := 0;
  v_tx_id bigint;
  v_today date := (now() at time zone 'Asia/Baku')::date;
begin
  if coalesce(v_role, '') not in ('owner', 'manager') then
    raise exception 'not manager';
  end if;
  if v_key is null or char_length(v_key) > 80 then raise exception 'invalid items'; end if;
  select * into v_existing from public.v3_buxur_stamp_transactions where idempotency_key = v_key;
  if found then
    select stamp_balance into v_balance from public.v3_buxur_loyalty_cards where id = v_existing.card_id;
    return jsonb_build_object('ok', true, 'replayed', true, 'stamps', v_existing.stamps, 'stamp_balance', v_balance, 'transaction_id', v_existing.id);
  end if;
  if v_amount is null or v_amount = 0 or abs(v_amount) > 20 then raise exception 'invalid stamp amount'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 300 then raise exception 'invalid reason'; end if;
  select * into v_card from public.v3_buxur_loyalty_cards where public_code = v_code for update;
  if not found then raise exception 'invalid card'; end if;
  v_balance := v_card.stamp_balance + v_amount;
  if v_balance < 0 then raise exception 'negative balance'; end if;

  if v_amount > 0 then
    select * into v_campaign from public.v3_buxur_loyalty_campaigns
    where is_active and (starts_on is null or starts_on <= v_today) and (ends_on is null or ends_on >= v_today)
    limit 1;
    if not found then raise exception 'no active campaign'; end if;
    while v_balance >= v_campaign.stamps_required loop
      v_balance := v_balance - v_campaign.stamps_required;
      insert into public.v3_buxur_rewards (card_id, campaign_id, title, description, status, expires_at)
      values (v_card.id, v_campaign.id, v_campaign.reward_title, v_campaign.reward_description, 'unlocked', now() + make_interval(days => v_campaign.reward_valid_days));
      v_unlocked := v_unlocked + 1;
    end loop;
  end if;

  insert into public.v3_buxur_stamp_transactions (card_id, campaign_id, staff_user_id, stamps, reason, idempotency_key)
  values (v_card.id, case when v_amount > 0 then v_campaign.id else null end, auth.uid(), v_amount, v_reason, v_key)
  returning id into v_tx_id;
  update public.v3_buxur_loyalty_cards set stamp_balance = v_balance where id = v_card.id;
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values (auth.uid(), 'stamp.adjust', 'loyalty_card', v_card.id::text,
    jsonb_build_object('stamps', v_amount, 'balance', v_balance, 'reason', v_reason, 'transaction_id', v_tx_id, 'rewards_unlocked', v_unlocked));
  return jsonb_build_object('ok', true, 'replayed', false, 'stamps', v_amount, 'stamp_balance', v_balance, 'rewards_unlocked', v_unlocked, 'transaction_id', v_tx_id);
end;
$$;

revoke all on function public.v3_buxur_adjust_stamps(jsonb) from public, anon;
grant execute on function public.v3_buxur_adjust_stamps(jsonb) to authenticated, service_role;

create or replace function public.v3_buxur_audit_campaign_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.v3_buxur_audit_logs (actor_user_id, action, entity, entity_id, detail)
  values (
    auth.uid(),
    case when tg_op = 'INSERT' then 'campaign.create' when tg_op = 'DELETE' then 'campaign.delete' else 'campaign.update' end,
    'loyalty_campaign',
    coalesce(new.id, old.id)::text,
    jsonb_build_object('operation', tg_op, 'title', coalesce(new.title, old.title), 'active', coalesce(new.is_active, old.is_active))
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.v3_buxur_audit_campaign_change() from public, anon, authenticated;
drop trigger if exists v3_buxur_campaigns_audit on public.v3_buxur_loyalty_campaigns;
create trigger v3_buxur_campaigns_audit
after insert or update or delete on public.v3_buxur_loyalty_campaigns
for each row execute function public.v3_buxur_audit_campaign_change();
