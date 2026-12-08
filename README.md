# BUXUR LOUNGE V3

Independent Buxur restaurant platform in this folder. Its Supabase schema and credentials are used only by Buxur V3; the ChaiMood V1/V2 pages do not connect to the Buxur data.

The public site follows the Cafe Milch guest-page pattern that was inspected at <https://wueprey.com/cafe-milch>: warm paper background, cover and mark, stamp-card row, two-column action tiles, and a menu with search, photo/list toggle, and category chips. Branding, copy, and the menu are Buxur Lounge only.

## What works without Supabase

Browsing the full supplied menu, search, product details, variants, and the cart. Checkout, reservations, accounts, stamps, and admin writes return a clear "not connected" error. They do not invent a saved order.

## What needs the new Supabase project

See `docs/SETUP.md`. After migrations, seed, and an owner row:

- table orders with server-side prices
- reservations with overlap checks
- customer email/password accounts and a personal stamp card QR
- staff login, camera or manual stamp scanner, reward redemption
- owner, manager, and staff permissions
- menu, image, order, reservation, campaign, site, and translation management

## Commands

```bash
npm test
npm run dev
npm run build
```

Product names and prices live in `src/data/menu.mjs`. Image coverage is in `reports/image-coverage.md`.
