alter table public.v3_buxur_products
  add column if not exists image_focus text not null default '50% 50%';

update public.v3_buxur_restaurant_settings
set instagram = 'https://www.instagram.com/buxur.lounge/'
where id = 1 and instagram = '';
