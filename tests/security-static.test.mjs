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
