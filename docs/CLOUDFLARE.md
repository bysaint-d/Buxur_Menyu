# Cloudflare preview

`chaimood.pages.dev` and `miyav.pages.dev` were not modified.

The public preview is https://buxur-dev.pages.dev.

The app is an OpenNext bundle. Pages cannot run the Durable Object exports in that bundle, so the deploy copies `.open-next` into `pages-out` and removes those three exports from `_worker.js` before `wrangler pages deploy`. Static files, including `public/menu`, are served from the Pages asset directory.

`wrangler.jsonc` is the Worker config. `wrangler pages deploy` ignores it because it has no `pages_build_output_dir`, and `npm run deploy:cf` would target that Worker. Production stays on the Pages project `buxur-dev`.

Pages production variables are `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`. `SUPABASE_SERVICE_ROLE_KEY` is not set: the local value is empty, and it must stay a server secret, never a `NEXT_PUBLIC_` variable. Staff creation from Personal needs that secret later.

A Workers deploy still needs a workers.dev subdomain at https://dash.cloudflare.com/e9e3b91f7b2d9f2b03e5ab98fb3f60bf/workers/onboarding. The Pages URL above does not depend on that.
