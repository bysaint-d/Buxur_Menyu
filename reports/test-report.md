# Test report

Date: 2026-12-07. Database credentials were not in the environment, so nothing was executed against Supabase.

## Passed locally

`npm test` covers:

- 25 categories and 162 products, unique within each category
- Exact prices including Kükü 5.5, paxlava 10.5 / 8.5, espresso 3.5, Turkish coffee 4.5, Leanardo 15, Salmon steyk 35, Clab sendviç 12, Mango / Marakuya 8
- Sezar salat has no single price; variants are Toyuq 14 and Krevet 17; the label is `14 / 17 AZN`
- Empty descriptions (none were supplied)
- Stamp calculation uses campaign minimum, per-purchase count, and max per transaction
- Slot builder skips a blocked time, applies overlap, and returns remaining covers
- QR parser accepts `buxur:card:` and `buxur:reward:` tokens and rejects a JSON phone payload
- Migrations enable and force RLS, grant the menu to the API, and do not grant anon select on orders
- `SUPABASE_SERVICE_ROLE_KEY` is not referenced from client components; the admin client imports `server-only`

## Production build and browser

`npx next build` completed on Next.js 16.5.1. The production server was opened in a browser:

- Phone width 390 and desktop width 1440 had no horizontal overflow
- Homepage shows the Buxur address, phone, unconfirmed hours, empty gallery, and no active campaign
- Sezar opens a detail panel, the add button stays disabled until Toyuq or Krevet is chosen, and Toyuq at 14 AZN can be added
- Checkout with a name, phone, and table returns “Supabase qoşulmayıb. Əməliyyat saxlanılmadı.”
- A reservation date returns the same not-connected error. No reservation was stored
- Loyalty explains that SMS verification is not set up and offers email and password
- English language switch updates the navigation
- `/admin_buxur/login` is not linked from the public nav, states that login does not work until Supabase is configured, and does not show the public menu bar

## Not verified against a live database

- Applying migrations and the storage bucket
- RLS with real anon, customer, staff, manager, and owner sessions
- Duplicate stamp and redemption requests
- Camera scanning and flashlight on a phone
- Production build browser console and network tab (checked after the local production build in the same change, without a connected project)

## Not claimed

- Product photographs. All 162 are `missing`. See `reports/image-coverage.md`.
- SMS, WhatsApp, or email delivery of orders, reservations, or stamps.
- Online payment.
- Confirmed opening hours. The seed schedule is a placeholder until an owner confirms it.
