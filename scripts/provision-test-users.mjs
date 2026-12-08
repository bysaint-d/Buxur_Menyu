import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const output = ".local-test-accounts.txt";
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_SERVICE_ROLE_KEY before provisioning.");
if (existsSync(output)) throw new Error(`${output} already exists. Review it before provisioning another set of accounts.`);

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const emails = ["admin.test@example.com", "customer.test@example.com"];
const existingUsers = [];
for (let page = 1; ; page += 1) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  existingUsers.push(...data.users);
  if (data.users.length < 1000) break;
}
if (existingUsers.some((user) => emails.includes(user.email?.toLowerCase() ?? ""))) {
  throw new Error("A requested test email already exists. No existing user was changed; resolve the conflict manually first.");
}

const password = () => randomBytes(32).toString("base64url");
const adminPassword = password();
const customerPassword = password();
const created = [];
try {
  const { data: adminResult, error: adminError } = await admin.auth.admin.createUser({ email: emails[0], password: adminPassword, email_confirm: true });
  if (adminError || !adminResult.user) throw adminError ?? new Error("Could not create test admin.");
  created.push(adminResult.user.id);
  const { error: staffError } = await admin.from("v3_buxur_staff").insert({ user_id: adminResult.user.id, name: "Test Admin", role: "owner", is_active: true });
  if (staffError) throw staffError;

  const { data: customerResult, error: customerError } = await admin.auth.admin.createUser({
    email: emails[1], password: customerPassword, email_confirm: true,
    user_metadata: { name: "Test Customer", phone: `+994000${randomBytes(4).readUInt32BE(0) % 10000000}` },
  });
  if (customerError || !customerResult.user) throw customerError ?? new Error("Could not create test customer.");
  created.push(customerResult.user.id);
  const phone = String(customerResult.user.user_metadata.phone);
  const { data: customer, error: profileError } = await admin.from("v3_buxur_customers").insert({
    user_id: customerResult.user.id, name: "Test Customer", phone, email: emails[1],
  }).select("id").single();
  if (profileError || !customer) throw profileError ?? new Error("Could not create test customer profile.");
  const { error: cardError } = await admin.from("v3_buxur_loyalty_cards").insert({ customer_id: customer.id, public_code: randomBytes(16).toString("hex"), stamp_balance: 0 });
  if (cardError) throw cardError;

  writeFileSync(output, [
    "BUXUR TEST ACCOUNTS — LOCAL ONLY",
    `Admin: ${emails[0]}`,
    `Admin password: ${adminPassword}`,
    `Customer: ${emails[1]}`,
    `Customer password: ${customerPassword}`,
    "Delete these accounts and this file after QA.",
    "",
  ].join("\n"), { encoding: "utf8", flag: "wx", mode: 0o600 });
} catch (error) {
  for (const userId of created.reverse()) await admin.auth.admin.deleteUser(userId);
  throw error;
}
