import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../../..");
if (process.env.DATABASE_URL === undefined && process.loadEnvFile) {
  process.loadEnvFile(resolve(repositoryRoot, ".env"));
}

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
const mailpitBase = process.env.MAILPIT_API_URL ?? "http://127.0.0.1:8025/api/v1";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2000 });
const addresses = Array.from({ length: 4 }, () => "t04-" + randomUUID() + "@example.invalid");
const messages = new Set();
const syntheticCandidate = "Relevo-" + randomBytes(48).toString("base64url") + "!1";

async function requestCode(email) {
  const response = await fetch(apiBase + "/accounts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  });
  assert.equal(response.status, 202);
  const body = await response.json();
  assert.equal(typeof body.challengeId, "string");
  return body.challengeId;
}

async function getLatestCode(email) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const response = await fetch(mailpitBase + "/messages?start=0&limit=50");
    assert.equal(response.status, 200);
    const mailbox = await response.json();
    const matching = mailbox.messages.find((message) =>
      message.To?.some((recipient) => recipient.Address?.toLowerCase() === email)
    );
    if (matching) {
      messages.add(matching.ID);
      const messageResponse = await fetch(mailpitBase + "/message/" + encodeURIComponent(matching.ID));
      assert.equal(messageResponse.status, 200);
      const message = await messageResponse.json();
      const code = /\b(\d{8})\b/.exec(message.Text ?? "")?.[1];
      if (code) return code;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error("No verification message reached the local mailbox.");
}

async function verify(email, challengeId, code, password = syntheticCandidate) {
  return fetch(apiBase + "/accounts/verification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, challengeId, code, password })
  });
}

async function sessionRequest(path, method, cookie) {
  return fetch(apiBase + path, {
    method,
    headers: cookie ? { Cookie: cookie } : undefined
  });
}

try {
  const email = addresses[0];
  const firstChallenge = await requestCode(email);
  const firstCode = await getLatestCode(email);
  const firstStoredChallenge = await pool.query(
    "SELECT code_digest FROM registration_challenges WHERE id = $1",
    [firstChallenge]
  );
  assert.equal(firstStoredChallenge.rowCount, 1);
  assert.notEqual(firstStoredChallenge.rows[0].code_digest.trim(), firstCode);
  const replacementChallenge = await requestCode(email);
  const replacementCode = await getLatestCode(email);

  assert.notEqual(replacementChallenge, firstChallenge);
  assert.equal((await verify(email, firstChallenge, firstCode)).status, 400);
  assert.equal((await verify(email, replacementChallenge, replacementCode, "short")).status, 400);

  const verified = await verify(email, replacementChallenge, replacementCode);
  assert.equal(verified.status, 204);
  const initialSetCookie = verified.headers.get("set-cookie") ?? "";
  assert.match(initialSetCookie, /HttpOnly/i);
  assert.match(initialSetCookie, /SameSite=Lax/i);
  assert.match(initialSetCookie, /Path=\/api\/v1/i);
  const initialCookie = initialSetCookie.split(";")[0];
  assert.match(initialCookie ?? "", /^pasa_sesion=/);
  const current = await sessionRequest("/sessions/current", "GET", initialCookie);
  assert.equal(current.status, 200);
  assert.equal((await current.json()).email, email);

  const storedAccount = await pool.query(
    "SELECT password_hash FROM accounts WHERE email = $1",
    [email]
  );
  assert.match(storedAccount.rows[0].password_hash, /^\$argon2id\$/);
  assert.notEqual(storedAccount.rows[0].password_hash, syntheticCandidate);
  const sessionToken = decodeURIComponent(initialCookie.slice("pasa_sesion=".length));
  const storedSession = await pool.query(
    `SELECT token_hash FROM account_sessions
     WHERE account_id = (SELECT id FROM accounts WHERE email = $1)`,
    [email]
  );
  const expectedTokenHash = createHash("sha256").update(sessionToken, "utf8").digest("hex");
  assert.ok(storedSession.rows.some((row) => row.token_hash.trim() === expectedTokenHash));
  assert.ok(storedSession.rows.every((row) => row.token_hash.trim() !== sessionToken));

  const duplicateMessagesBefore = (await (await fetch(mailpitBase + "/messages?start=0&limit=50")).json())
    .messages_count;
  assert.equal(await requestCode(email).then((id) => typeof id), "string");
  const duplicateMessagesAfter = (await (await fetch(mailpitBase + "/messages?start=0&limit=50")).json())
    .messages_count;
  assert.equal(duplicateMessagesAfter, duplicateMessagesBefore);

  const loginRejected = await fetch(apiBase + "/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: syntheticCandidate + "wrong" })
  });
  assert.equal(loginRejected.status, 401);
  const login = await fetch(apiBase + "/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: syntheticCandidate })
  });
  assert.equal(login.status, 204);
  const loginCookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.match(loginCookie ?? "", /^pasa_sesion=/);
  assert.equal((await sessionRequest("/sessions/current", "DELETE", loginCookie)).status, 204);
  assert.equal((await sessionRequest("/sessions/current", "GET", loginCookie)).status, 401);

  const attemptsEmail = addresses[1];
  const attemptsChallenge = await requestCode(attemptsEmail);
  const actualCode = await getLatestCode(attemptsEmail);
  const wrongCode = actualCode === "00000000" ? "00000001" : "00000000";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal((await verify(attemptsEmail, attemptsChallenge, wrongCode)).status, 400);
  }
  assert.equal((await verify(attemptsEmail, attemptsChallenge, actualCode)).status, 400);

  const expiredEmail = addresses[2];
  const expiredChallenge = await requestCode(expiredEmail);
  const expiredCode = await getLatestCode(expiredEmail);
  await pool.query(
    "UPDATE registration_challenges SET expires_at = now() - interval '1 second' WHERE id = $1",
    [expiredChallenge]
  );
  assert.equal((await verify(expiredEmail, expiredChallenge, expiredCode)).status, 400);

  const invalidEmail = addresses[3];
  const invalidPasswordChallenge = await requestCode(invalidEmail);
  const invalidPasswordCode = await getLatestCode(invalidEmail);
  assert.equal((await verify(invalidEmail, invalidPasswordChallenge, invalidPasswordCode, "Password123456!")).status, 400);
  assert.equal((await verify(invalidEmail, invalidPasswordChallenge, invalidPasswordCode, "short")).status, 400);
  assert.equal((await verify(invalidEmail, invalidPasswordChallenge, invalidPasswordCode)).status, 204);

  const accountRows = await pool.query("SELECT count(*)::int AS count FROM accounts WHERE email = ANY($1)", [
    [email, invalidEmail]
  ]);
  assert.equal(accountRows.rows[0].count, 2);
  process.stdout.write(
    "Registration verified: resend replacement, 10-minute expiry, 5 attempts, password hash, login and session revocation.\n"
  );
} catch {
  process.stderr.write("Registration verification failed. Check the API, database and local mailbox.\n");
  process.exitCode = 1;
} finally {
  await pool
    .query("DELETE FROM accounts WHERE email = ANY($1)", [addresses])
    .catch(() => {});
  await pool
    .query("DELETE FROM registration_challenges WHERE email = ANY($1)", [addresses])
    .catch(() => {});
  await fetch(mailpitBase + "/messages", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ IDs: Array.from(messages) })
  }).catch(() => {});
  await pool.end();
}
