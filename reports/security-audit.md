# Security audit — 2026-12-08

No live Buxur Supabase project is connected in this environment, so RLS was reviewed in SQL and not executed against a database.

## Fixed in this pass

| Severity | Issue | Fix | Test |
| --- | --- | --- | --- |
| Medium | Login `next` could have become an open redirect if it accepted any path | `signIn` only redirects to `/admin_buxur` or `/hesab` | Source check in `tests/catalog.test.mjs` companion `tests/security-static.test.mjs` |
| Low | Missing baseline security headers | `nosniff`, referrer policy, frame denial, permissions policy, HSTS in `next.config.ts` and `public/_headers` | Header file is part of the Pages upload |
| Low | Password reset was absent | `resetPasswordForEmail` with a fixed redirect to `/hesab`. Success text does not claim a message was delivered if the provider is off | Not run against Auth; no project keys |

## Reviewed, not changed

- Stamp awards, redemptions, orders, and reservations go through `SECURITY DEFINER` functions that check `v3_buxur_staff`, not user-editable metadata.
- Customers have no update grant on loyalty balances.
- Service role is only imported from `src/lib/supabase/admin.ts` (`server-only`).
- QR payloads are `buxur:card:<32 hex>` and `buxur:reward:<token>`, not phone or email.
- Admin routes are outside the public nav and the panel layout requires a staff row.

## Remaining risk

- Content-Security-Policy is not set. Next.js App Router injects scripts; a strict CSP needs nonces and was not added because an untested policy would break the site.
- No application-level rate limit on login, reservation, or stamp calls. Cloudflare can add this later.
- RLS, duplicate stamp rejection, and staff permission denial were not executed with real anon, customer, staff, and owner sessions.
- The Pages deployment has no Supabase secrets, so authenticated flows cannot be proven there.
- Password reset depends on Supabase email being enabled. The UI says to check mail only if delivery is on.
