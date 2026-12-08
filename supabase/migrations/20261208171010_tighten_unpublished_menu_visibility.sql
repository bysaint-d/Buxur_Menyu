drop policy if exists v3_buxur_products_read on public.v3_buxur_products;
create policy v3_buxur_products_read on public.v3_buxur_products
for select to anon, authenticated
using (
  exists (
    select 1
    from public.v3_buxur_categories as category
    where category.id = category_id
      and (
        category.is_published
        or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
      )
  )
);

drop policy if exists v3_buxur_variants_read on public.v3_buxur_product_variants;
create policy v3_buxur_variants_read on public.v3_buxur_product_variants
for select to anon, authenticated
using (
  exists (
    select 1
    from public.v3_buxur_products as product
    join public.v3_buxur_categories as category on category.id = product.category_id
    where product.id = product_id
      and (
        category.is_published
        or (select public.v3_buxur_staff_role()) in ('owner', 'manager')
      )
  )
);

revoke all on function public.rls_auto_enable() from public, anon, authenticated;
