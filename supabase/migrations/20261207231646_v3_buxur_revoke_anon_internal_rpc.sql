-- Supabase's default privileges grant EXECUTE to anon. Keep public guest
-- actions available, but make staff/customer RPCs authenticated-only.
revoke execute on function public.v3_buxur_award_stamps(jsonb) from anon;
revoke execute on function public.v3_buxur_dashboard_stats() from anon;
revoke execute on function public.v3_buxur_ensure_customer(text, text) from anon;
revoke execute on function public.v3_buxur_lookup_card(text) from anon;
revoke execute on function public.v3_buxur_redeem_reward(jsonb) from anon;
revoke execute on function public.v3_buxur_request_redemption(bigint) from anon;
revoke execute on function public.v3_buxur_reverse_stamp(bigint, text, text) from anon;
revoke execute on function public.v3_buxur_set_order_status(bigint, text, text) from anon;
revoke execute on function public.v3_buxur_set_reservation_status(bigint, text, text) from anon;
