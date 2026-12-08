-- Explicit grants: new Supabase projects do not expose tables until GRANT.
-- RLS decides which rows those grants can see.

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'v3_buxur_restaurant_settings',
    'v3_buxur_gallery',
    'v3_buxur_categories',
    'v3_buxur_products',
    'v3_buxur_product_variants',
    'v3_buxur_orders',
    'v3_buxur_order_items',
    'v3_buxur_reservation_settings',
    'v3_buxur_blocked_dates',
    'v3_buxur_blocked_slots',
    'v3_buxur_reservations',
    'v3_buxur_customers',
    'v3_buxur_staff',
    'v3_buxur_loyalty_cards',
    'v3_buxur_loyalty_campaigns',
    'v3_buxur_rewards',
    'v3_buxur_stamp_transactions',
    'v3_buxur_reward_redemptions',
    'v3_buxur_audit_logs',
    'v3_buxur_translations'
  ]
  loop
    execute format('alter table public.%I enable row level security', v_table);
    execute format('alter table public.%I force row level security', v_table);
    execute format('revoke all on table public.%I from public, anon, authenticated', v_table);
    execute format('grant all on table public.%I to service_role', v_table);
  end loop;
end $$;

grant select on public.v3_buxur_restaurant_settings, public.v3_buxur_gallery, public.v3_buxur_categories,
  public.v3_buxur_products, public.v3_buxur_product_variants, public.v3_buxur_translations,
  public.v3_buxur_loyalty_campaigns
to anon, authenticated;

grant select, update on public.v3_buxur_restaurant_settings to authenticated;
grant select, insert, update, delete on public.v3_buxur_gallery to authenticated;
grant select, insert, update, delete on public.v3_buxur_categories to authenticated;
grant select, insert, update, delete on public.v3_buxur_products to authenticated;
grant select, insert, update, delete on public.v3_buxur_product_variants to authenticated;
grant select, insert, update, delete on public.v3_buxur_translations to authenticated;
grant select, insert, update, delete on public.v3_buxur_loyalty_campaigns to authenticated;
grant select, update on public.v3_buxur_reservation_settings to authenticated;
grant select, insert, delete on public.v3_buxur_blocked_dates to authenticated;
grant select, insert, delete on public.v3_buxur_blocked_slots to authenticated;
grant select on public.v3_buxur_orders to authenticated;
grant select on public.v3_buxur_order_items to authenticated;
grant select on public.v3_buxur_reservations to authenticated;
grant select, update on public.v3_buxur_customers to authenticated;
grant select, insert, update on public.v3_buxur_staff to authenticated;
grant select on public.v3_buxur_loyalty_cards to authenticated;
grant select on public.v3_buxur_rewards to authenticated;
grant select on public.v3_buxur_stamp_transactions to authenticated;
grant select on public.v3_buxur_reward_redemptions to authenticated;
grant select on public.v3_buxur_audit_logs to authenticated;

grant usage, select on sequence
  public.v3_buxur_gallery_id_seq,
  public.v3_buxur_categories_id_seq,
  public.v3_buxur_products_id_seq,
  public.v3_buxur_product_variants_id_seq,
  public.v3_buxur_blocked_dates_id_seq,
  public.v3_buxur_blocked_slots_id_seq,
  public.v3_buxur_staff_id_seq,
  public.v3_buxur_loyalty_campaigns_id_seq,
  public.v3_buxur_translations_id_seq
to authenticated, service_role;

create policy v3_buxur_settings_read on public.v3_buxur_restaurant_settings
for select to anon, authenticated
using (true);

create policy v3_buxur_settings_update on public.v3_buxur_restaurant_settings
for update to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_gallery_read on public.v3_buxur_gallery
for select to anon, authenticated
using (true);

create policy v3_buxur_gallery_write on public.v3_buxur_gallery
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_categories_read on public.v3_buxur_categories
for select to anon, authenticated
using (
  is_published
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_categories_write on public.v3_buxur_categories
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_products_read on public.v3_buxur_products
for select to anon, authenticated
using (
  exists (
    select 1 from public.v3_buxur_categories as category
    where category.id = category_id
  )
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_products_write on public.v3_buxur_products
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_variants_read on public.v3_buxur_product_variants
for select to anon, authenticated
using (
  exists (
    select 1 from public.v3_buxur_products as product
    where product.id = product_id
  )
);

create policy v3_buxur_variants_write on public.v3_buxur_product_variants
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_orders_read on public.v3_buxur_orders
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff'));

create policy v3_buxur_order_items_read on public.v3_buxur_order_items
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff'));

create policy v3_buxur_res_settings_read on public.v3_buxur_reservation_settings
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff'));

create policy v3_buxur_res_settings_update on public.v3_buxur_reservation_settings
for update to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_blocked_dates_read on public.v3_buxur_blocked_dates
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff'));

create policy v3_buxur_blocked_dates_write on public.v3_buxur_blocked_dates
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_blocked_slots_read on public.v3_buxur_blocked_slots
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff'));

create policy v3_buxur_blocked_slots_write on public.v3_buxur_blocked_slots
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_reservations_read on public.v3_buxur_reservations
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager', 'staff'));

create policy v3_buxur_customers_read on public.v3_buxur_customers
for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_customers_update on public.v3_buxur_customers
for update to authenticated
using (
  user_id = (select auth.uid())
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
)
with check (
  user_id = (select auth.uid())
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_staff_read on public.v3_buxur_staff
for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_staff_insert on public.v3_buxur_staff
for insert to authenticated
with check ((select public.v3_buxur_staff_role()) = 'owner');

create policy v3_buxur_staff_update on public.v3_buxur_staff
for update to authenticated
using ((select public.v3_buxur_staff_role()) = 'owner')
with check ((select public.v3_buxur_staff_role()) = 'owner');

create policy v3_buxur_cards_read on public.v3_buxur_loyalty_cards
for select to authenticated
using (
  exists (
    select 1 from public.v3_buxur_customers as customer
    where customer.id = customer_id
      and customer.user_id = (select auth.uid())
  )
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_campaigns_read on public.v3_buxur_loyalty_campaigns
for select to anon, authenticated
using (
  is_active
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_campaigns_write on public.v3_buxur_loyalty_campaigns
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_rewards_read on public.v3_buxur_rewards
for select to authenticated
using (
  exists (
    select 1
    from public.v3_buxur_loyalty_cards as card
    join public.v3_buxur_customers as customer on customer.id = card.customer_id
    where card.id = card_id
      and customer.user_id = (select auth.uid())
  )
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_stamps_read on public.v3_buxur_stamp_transactions
for select to authenticated
using (
  exists (
    select 1
    from public.v3_buxur_loyalty_cards as card
    join public.v3_buxur_customers as customer on customer.id = card.customer_id
    where card.id = card_id
      and customer.user_id = (select auth.uid())
  )
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_redemptions_read on public.v3_buxur_reward_redemptions
for select to authenticated
using (
  exists (
    select 1
    from public.v3_buxur_loyalty_cards as card
    join public.v3_buxur_customers as customer on customer.id = card.customer_id
    where card.id = card_id
      and customer.user_id = (select auth.uid())
  )
  or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
);

create policy v3_buxur_audit_read on public.v3_buxur_audit_logs
for select to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

create policy v3_buxur_translations_read on public.v3_buxur_translations
for select to anon, authenticated
using (true);

create policy v3_buxur_translations_write on public.v3_buxur_translations
for all to authenticated
using ((select public.v3_buxur_staff_role()) in ('owner', 'manager'))
with check ((select public.v3_buxur_staff_role()) in ('owner', 'manager'));

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute 'drop policy if exists v3_buxur_assets_read on storage.objects';
    execute 'drop policy if exists v3_buxur_assets_insert on storage.objects';
    execute 'drop policy if exists v3_buxur_assets_update on storage.objects';
    execute 'drop policy if exists v3_buxur_assets_delete on storage.objects';
    execute $policy$
      create policy v3_buxur_assets_read on storage.objects
      for select to anon, authenticated
      using (bucket_id = 'v3-buxur-assets')
    $policy$;
    execute $policy$
      create policy v3_buxur_assets_insert on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'v3-buxur-assets'
        and (select public.v3_buxur_staff_role()) in ('owner', 'manager')
      )
    $policy$;
    execute $policy$
      create policy v3_buxur_assets_update on storage.objects
      for update to authenticated
      using (
        bucket_id = 'v3-buxur-assets'
        and (select public.v3_buxur_staff_role()) in ('owner', 'manager')
      )
      with check (
        bucket_id = 'v3-buxur-assets'
        and (select public.v3_buxur_staff_role()) in ('owner', 'manager')
      )
    $policy$;
    execute $policy$
      create policy v3_buxur_assets_delete on storage.objects
      for delete to authenticated
      using (
        bucket_id = 'v3-buxur-assets'
        and (select public.v3_buxur_staff_role()) in ('owner', 'manager')
      )
    $policy$;
  end if;
end $$;
