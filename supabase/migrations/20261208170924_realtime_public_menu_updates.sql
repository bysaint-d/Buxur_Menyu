do $migration$
declare
  v_table text;
begin
  foreach v_table in array array[
    'v3_buxur_categories',
    'v3_buxur_products',
    'v3_buxur_product_variants',
    'v3_buxur_restaurant_settings',
    'v3_buxur_gallery',
    'v3_buxur_loyalty_campaigns',
    'v3_buxur_translations'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$migration$;
