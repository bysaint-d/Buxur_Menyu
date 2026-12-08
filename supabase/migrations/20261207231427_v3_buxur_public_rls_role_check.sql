-- Public read policies invoke the helper to distinguish anonymous visitors
-- from staff. The helper returns NULL when auth.uid() is NULL, so exposing
-- execute to anon does not reveal staff rows or role information.
grant execute on function public.v3_buxur_staff_role() to anon;
