# Cloudflare deployment status

The project is `buxur-dev`. Its current Pages production URL, `https://buxur-dev.pages.dev`, returned HTTP 404 during this review. The latest available deployment preview URL also returned HTTP 404. Neither `chaimood.pages.dev` nor `miyav.pages.dev` was changed.

## Current state

This application uses server-rendered Next.js routes and Supabase auth, so it needs a full-stack runtime. Cloudflare's supported OpenNext path deploys to Workers. Cloudflare Pages' Next.js guide supports static exports, which do not provide the server features this app uses. The local `preview:pages` command builds an experimental compatibility output for inspection; it is not a supported production deployment route.

The Cloudflare Pages project is Git-connected. Cloudflare does not allow a Git-integrated project to switch to Direct Upload. The current checkout has no Git commit or remote, so there is no repository path available here to update the Pages source. Do not run the former `deploy:cf` command: it would target a Worker, not the existing Pages project. No production deployment was made.

To publish this full-stack app, connect a Git repository to a Cloudflare Workers project using OpenNext and configure its build/deploy pipeline, then point the production hostname at that Worker. Alternatively, create a separate Pages project only if the application is changed to a static export and its server-side features are redesigned. Keep the existing Pages project untouched until the replacement is verified.

## Environment variables

The runtime needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`. `SUPABASE_SERVICE_ROLE_KEY` is required for server-side staff creation and test-user provisioning. Store it as a server secret; never expose it as a `NEXT_PUBLIC_` variable or commit it. The local value was empty during this review.

## Local preview

```bash
npm run preview:cf
npm run preview:pages
```

`preview:cf` runs the OpenNext Worker preview. `preview:pages` produces the experimental Pages compatibility bundle and serves it locally for route/layout checks. Neither command deploys production.
