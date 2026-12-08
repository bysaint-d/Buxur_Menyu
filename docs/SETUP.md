# Buxur Lounge V3 setup

The Buxur V3 app is connected to the Supabase project selected for Buxur (`Menu_V1`). ChaiMood's website does not use the Buxur tables or credentials.

## 1. Environment

`v3.Buxur/.env.local` is configured for local development. It is git-ignored and contains only the project URL and publishable key. Add the server key locally if the owner needs to create staff accounts from the admin panel.

- `NEXT_PUBLIC_SUPABASE_URL` — Buxur's Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Buxur's publishable key
- `SUPABASE_SERVICE_ROLE_KEY` — server only, required to create staff logins
- `NEXT_PUBLIC_SITE_URL` — the real public origin before printing table QR codes

The service-role key is read only in `src/lib/supabase/admin.ts`, which imports `server-only`. Never use it as a `NEXT_PUBLIC_` variable or commit it.

## 2. Database

These database migrations and the menu seed have already been applied to the Buxur Supabase project:

1. `supabase/migrations/20261207231151_v3_buxur_schema.sql`
2. `supabase/migrations/20261207231201_v3_buxur_functions.sql`
3. `supabase/migrations/20261207231205_v3_buxur_rls.sql`
4. `supabase/migrations/20261207231208_v3_buxur_image_focus.sql`
5. `supabase/migrations/20261207231427_v3_buxur_public_rls_role_check.sql`
6. `supabase/migrations/20261207231646_v3_buxur_revoke_anon_internal_rpc.sql`
7. `supabase/migrations/20261208175721_realtime_public_menu_updates.sql`
8. `supabase/migrations/20261208175728_tighten_unpublished_menu_visibility.sql`
9. `supabase/migrations/20261208175735_v3_buxur_stamp_management.sql`
10. `supabase/seed/menu.sql`

Project ref: `rydqasnrkfwiuqltyizo`. The seed currently contains 25 categories and 162 products. RLS is enabled on all 20 Buxur tables. The `v3-buxur-assets` Storage bucket is public for image reads, with manager/owner-only writes. The public role-check helper is callable for RLS evaluation; staff/customer-only RPCs are restricted to signed-in users. A live anonymous menu request succeeds.

If another environment needs the schema, with the Supabase CLI logged in and linked to this project:

```bash
npx supabase link --project-ref YOUR_NEW_PROJECT_REF
npx supabase db push
```

`db push` applies migrations. Then run `supabase/seed/menu.sql` once in the SQL editor.

The schema creates the public bucket `v3-buxur-assets`.

## 3. Auth

Phone OTP is not implemented. Do not expect an SMS.

For customer accounts, email and password are the working method. In Authentication → Providers, email should be enabled. If "Confirm email" is on, the stamp card is created when the confirmation link returns to `/auth/callback`. Password reset uses the same callback and then `/hesab/sifre`. In Authentication → URL configuration, allow `http://localhost:3210/**` and `https://buxur-dev.pages.dev/**`. The app does not claim a message was delivered if Supabase returns an error.

For production, set the public URL and publishable key in the chosen runtime, and add `SUPABASE_SERVICE_ROLE_KEY` as a server secret if admin staff creation is needed. The existing Pages deployment currently returns 404; see [Cloudflare deployment status](CLOUDFLARE.md) before publishing. In Supabase Authentication → URL configuration, allow `http://localhost:3210/**` and the final production origin.

For Google login, configure Google as an OAuth provider in Supabase Authentication → Providers: create a Google OAuth client, add Supabase's callback URL shown by the provider setup to the Google OAuth client's Authorized redirect URIs, then enable the provider and add its client ID and secret in Supabase. Add `http://localhost:3210/auth/callback` and `https://buxur-dev.pages.dev/auth/callback` to the Supabase redirect URL allow list (and the final production hostname when selected). The application requests provider login and asks new Google customers for a phone number before creating their loyalty card. No placeholder OAuth secrets are configured in code.

### Test accounts

After the schema is applied and `SUPABASE_SERVICE_ROLE_KEY` is available in a local server environment, run `npm run provision:test-users` from this app directory. It creates `admin.test@example.com` as an owner and `customer.test@example.com` with a customer profile and stamp card, using unique random passwords. It refuses to touch either email if it already exists, rolls back newly created users if setup fails, and writes credentials only to the ignored `.local-test-accounts.txt`. Keep the service key out of browser variables and remove the accounts and file when QA is over.

## 4. First owner

1. In the Supabase dashboard, create one user with email and password. Confirm the email if confirmation is required.
2. Copy that user's UUID.
3. Run:

```sql
insert into public.v3_buxur_staff (user_id, name, role, is_active)
values ('PASTE-USER-UUID', 'Sahibkar', 'owner', true);
```

4. Open `/admin_buxur` and sign in with that email. There is no public link to this page.
5. Create manager and staff accounts from Personal. Each person gets a separate login. The password is not shown again.

Do not put the role in user metadata. The `v3_buxur_staff` row is the authorization source.

## 5. Before opening the doors

- Confirm opening hours and tick "Saatları təsdiqlə". Until then the site says hours are not confirmed.
- The owner confirmed the restaurant is open 24/7. The seeded schedule is 00:00–23:59 every day, and the site shows 7/24.
- The example loyalty campaign is inactive. Write the real rule before staff award stamps.
- Upload product photos. See `reports/image-coverage.md`. Nothing is marked photographed.
- Orders are table service only. Payment is at the table. No gateway, SMS, or WhatsApp receipt is sent.
- Set `NEXT_PUBLIC_SITE_URL` to the production origin, then print `/qr`.

## 6. Local commands

```bash
npm install
npm test
npm run dev
npm run build
```

`npm run seed:sql` regenerates `supabase/seed/menu.sql` and the image report from `src/data/menu.mjs`.
