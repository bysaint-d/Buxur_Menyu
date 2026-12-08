import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("sign-in redirect is not an open redirect", () => {
  const source = readFileSync(new URL("../src/lib/actions/guest.ts", import.meta.url), "utf8");
  assert.match(source, /if \(next === "admin"\) return "\/admin_buxur"/);
  assert.match(source, /return "\/hesab"/);
  assert.doesNotMatch(source, /redirect\(input\.next\)/);
});

test("security headers are configured for Pages and Next", () => {
  const headers = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  for (const name of ["X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options", "Permissions-Policy"]) {
    assert.match(headers, new RegExp(name));
    assert.match(config, new RegExp(name));
  }
});

test("loyalty adjustments and account orders stay authorized and auditable", () => {
  const migration = readFileSync(new URL("../supabase/migrations/20261208175735_v3_buxur_stamp_management.sql", import.meta.url), "utf8");
  assert.match(migration, /v3_buxur_adjust_stamps/);
  assert.match(migration, /not in \('owner', 'manager'\)/);
  assert.match(migration, /where is_active and \(starts_on is null or starts_on <= v_today\)/);
  assert.match(migration, /stamp\.adjust/);
  assert.match(migration, /v3_buxur_audit_logs/);
  assert.match(migration, /customer_id = \(select id from public\.v3_buxur_customers/);
  assert.match(migration, /v3_buxur_orders_link_customer/);
  assert.doesNotMatch(migration, /grant execute on function public\.v3_buxur_adjust_stamps\(jsonb\) to anon/);
});
