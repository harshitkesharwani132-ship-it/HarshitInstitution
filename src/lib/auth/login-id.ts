import { randomUUID } from "crypto";

/** Institute IDs: 3-32 chars, letters/digits, then . _ - allowed. Matches the DB check constraint. */
const LOGIN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/;

export function isValidLoginId(value: unknown): value is string {
  return typeof value === "string" && LOGIN_ID_PATTERN.test(value);
}

/** Lookup key (the DB stores lower(login_id) in login_id_key). */
export function loginIdKey(value: string): string {
  return value.trim().toLowerCase();
}

const DOMAIN = process.env.AUTH_INTERNAL_EMAIL_DOMAIN || "accounts.harshit-institution.example";

/** Private Auth email for accounts that have no real email. Never shown to users. */
export function makeInternalEmail(): string {
  return `acct-${randomUUID()}@${DOMAIN}`;
}

export function isInternalEmail(email: string): boolean {
  return email.toLowerCase().endsWith(`@${DOMAIN}`);
}

/** Used to keep timing similar when an ID does not exist. */
export const DUMMY_EMAIL = `nobody@${DOMAIN}`;
