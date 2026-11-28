// One-time, server-side owner setup. Run from your own machine (never in the browser):
//   OWNER_EMAIL=you@real-domain.com npm run create-owner
//   (optional: OWNER_LOGIN_ID, default "owner"; OWNER_FULL_NAME, default "Institute Owner")
// Reads SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL from .env.local.
// The password is generated and printed once (or taken from OWNER_INITIAL_PASSWORD).
// Nothing is written to disk; the owner must change the password at first sign in.
import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const loginId = (process.env.OWNER_LOGIN_ID ?? "owner").trim(); // default owner ID is "owner"
const fullName = (process.env.OWNER_FULL_NAME ?? "Institute Owner").trim();
const email = (process.env.OWNER_EMAIL ?? "").trim();

if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/.test(loginId)) throw new Error("OWNER_LOGIN_ID must be 3-32 chars (letters, digits, . _ -)");
if (!fullName) throw new Error("Set OWNER_FULL_NAME");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Set a real OWNER_EMAIL (used for email password reset)");

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const generated = Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]).join("");
const password = process.env.OWNER_INITIAL_PASSWORD || generated;
if (password.length < 8) throw new Error("OWNER_INITIAL_PASSWORD must be at least 8 characters");

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: existing } = await admin.from("profiles").select("id").eq("role", "owner").limit(1);
if (existing?.length && process.env.ALLOW_ADDITIONAL_OWNER !== "yes") {
  throw new Error("An owner already exists. Set ALLOW_ADDITIONAL_OWNER=yes to add another.");
}

const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) throw new Error(`Could not create the Auth user: ${created.error.message}`);

const { error } = await admin.from("profiles").insert({
  id: created.data.user.id,
  login_id: loginId,
  full_name: fullName,
  email,
  role: "owner",
  account_status: "active",
  must_change_password: true,
});
if (error) {
  await admin.auth.admin.deleteUser(created.data.user.id);
  throw new Error(`Could not create the owner profile (rolled back): ${error.message}`);
}

console.log(`Owner created. ID: ${loginId}`);
if (!process.env.OWNER_INITIAL_PASSWORD) console.log(`Temporary password (shown once): ${password}`);
console.log("Sign in at /teacher/owner/login. You will be asked to choose a new password.");
