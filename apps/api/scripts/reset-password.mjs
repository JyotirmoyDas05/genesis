#!/usr/bin/env node
/**
 * Local-only password reset from the command line.
 *
 * Use this when the web app/API is not running, or when you only have shell
 * access to the machine that owns the PostgreSQL cluster. It performs the same
 * work as `POST /api/auth/reset-password`: hash a new password, save it, clear
 * the account lock, and revoke every outstanding refresh token.
 *
 * Usage (run through tsx so the API's `hashPassword` can be imported):
 *   pnpm user:reset-password <username-or-email> [newPassword]
 *
 * With no `newPassword`, a random one is generated and printed.
 *
 * There is no email/SMTP step by design — this deployment is local. Anyone
 * with shell access to the database can already change any row, so this script
 * does not add an attack surface the way the HTTP route does.
 */
import { existsSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { hashPassword } from "../src/lib/password.js";

const { Client } = pg;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/** Same loader as `scripts/dev.mjs`: `.env.local` wins over `.env`. */
function loadEnvFile(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key] !== undefined) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      const comment = value.indexOf(" #");
      if (comment >= 0) value = value.slice(0, comment).trim();
    }
    process.env[key] = value;
  }
}

loadEnvFile(path.join(repoRoot, ".env.local"));
loadEnvFile(path.join(repoRoot, ".env"));

const connectionString =
  process.env.DATABASE_URL ??
  process.env.DB_URL ??
  "postgresql://student@127.0.0.1:55432/student_genesis";

function describeConnection(url) {
  try {
    const parsed = new URL(url);
    const database = parsed.pathname.replace(/^\//, "") || "(default)";
    const user = parsed.username || "(default)";
    return `${parsed.hostname}:${parsed.port || "5432"}/${database} as ${user}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

function generatePassword() {
  return randomBytes(9).toString("base64url");
}

const [, , identifier, providedPassword] = process.argv;

if (!identifier) {
  console.error("Usage: pnpm user:reset-password <username-or-email> [newPassword]");
  process.exit(1);
}

const newPassword = providedPassword || generatePassword();
const client = new Client({ connectionString });

try {
  await client.connect();

  const found = await client.query(
    `SELECT id, username, email
       FROM users
      WHERE lower(username) = lower($1) OR lower(email) = lower($1)
      LIMIT 1`,
    [identifier],
  );

  const user = found.rows[0];
  if (!user) {
    console.error(`[reset] No account found for "${identifier}" on ${describeConnection(connectionString)}`);
    process.exitCode = 1;
  } else {
    await client.query(
      `UPDATE users
          SET password = $1,
              account_locked = false,
              updated_at = now(),
              updated_by = $2
        WHERE id = $3`,
      [hashPassword(newPassword), user.username, user.id],
    );

    const revoked = await client.query(
      `UPDATE refresh_tokens
          SET revoked = true,
              updated_at = now(),
              updated_by = 'reset-cli'
        WHERE user_id = $1 AND revoked = false`,
      [user.id],
    );

    console.log(`[reset] Database: ${describeConnection(connectionString)}`);
    console.log(`[reset] Account:  ${user.username} (${user.email})`);
    console.log(`[reset] Password: ${newPassword}`);
    console.log(`[reset] Sessions revoked: ${revoked.rowCount ?? 0}`);
    console.log("[reset] The account is unlocked. Sign in with the password above.");
  }
} catch (error) {
  console.error(`[reset] Failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
