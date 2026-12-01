import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { Pool } from "pg";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../../..");
const require = createRequire(import.meta.url);
const sharp = require("sharp");
if (process.env.DATABASE_URL === undefined && process.loadEnvFile) {
  process.loadEnvFile(resolve(repositoryRoot, ".env"));
}
const photoDirectory = resolve(repositoryRoot, process.env.PHOTO_STORAGE_PATH ?? ".data/photos");

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
const mailpitBase = process.env.MAILPIT_API_URL ?? "http://127.0.0.1:8025/api/v1";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2000 });
const addresses = Array.from({ length: 7 }, () => "t04-" + randomUUID() + "@example.invalid");
const syntheticEmails = [...addresses];
const messages = new Set();
const photoIdsForCleanup = new Set();
const abuseInvitationIdsForCleanup = new Set();
const syntheticCandidate = "Relevo-" + randomBytes(48).toString("base64url") + "!1";

function codeForTotp(secret, counter = Math.floor(Date.now() / 30_000)) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0; let value = 0; const bytes = [];
  for (const char of secret) {
    value = (value << 5) | alphabet.indexOf(char); bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  const message = Buffer.alloc(8); message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", Buffer.from(bytes)).update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary = ((digest[offset] & 127) << 24) | ((digest[offset + 1] & 255) << 16) | ((digest[offset + 2] & 255) << 8) | (digest[offset + 3] & 255);
  return String(binary % 1_000_000).padStart(6, "0");
}
function encodeBase32ForTest(bytes) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0; let value = 0; let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { output += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}
function syntheticPassword() { return randomBytes(48).toString("base64url") + "!a1"; }
function keyedDigestForTest(value, purpose) {
  const keyId = process.env.APP_ACTIVE_ENCRYPTION_KEY_ID;
  const keys = JSON.parse(process.env.APP_ENCRYPTION_KEYS_JSON ?? "{}");
  const key = Buffer.from(keys[keyId] ?? "", "base64");
  assert.equal(key.length, 32, "The local abuse verification requires the configured synthetic encryption key.");
  const purposeKey = createHmac("sha256", key).update("pasa-el-testigo:key-derivation:v1:" + purpose, "utf8").digest();
  return createHmac("sha256", purposeKey).update(value, "utf8").digest("hex");
}
assert.equal(codeForTotp(encodeBase32ForTest(Buffer.from("1234567890".repeat(2))), 1), "287082");

function cookiePair(response, name) {
  const cookie = response.headers.getSetCookie().find((item) => item.startsWith(name + "="));
  return cookie?.split(";")[0] ?? "";
}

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

async function getLatestCode(email, subject = "") {
  const message = await getLatestMessage(email, subject);
  const code = /\b(\d{8})\b/.exec(message.Text ?? "")?.[1];
  if (!code) throw new Error("The local mailbox message did not contain a verification code.");
  return code;
}

async function getLatestMessage(email, subject = "", timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const response = await fetch(mailpitBase + "/messages?start=0&limit=50");
    assert.equal(response.status, 200);
    const mailbox = await response.json();
    const matching = mailbox.messages.filter((message) =>
      message.To?.some((recipient) => recipient.Address?.toLowerCase() === email)
    );
    for (const candidate of matching) {
      const matching = candidate;
      messages.add(matching.ID);
      const messageResponse = await fetch(mailpitBase + "/message/" + encodeURIComponent(matching.ID));
      assert.equal(messageResponse.status, 200);
      const message = await messageResponse.json();
      if (!subject || message.Subject?.includes(subject)) return message;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error("No verification message reached the local mailbox.");
}

async function getLinkToken(email, subject, route) {
  const message = await getLatestMessage(email, subject);
  const link = (message.Text ?? "").split(/\s+/).find((part) => part.includes(route + "?token=") || part.includes(route + "#token="));
  assert.ok(link, `Expected a ${route} link in the local mailbox.`);
  const url = new URL(link);
  return url.searchParams.get("token") ?? new URLSearchParams(url.hash.slice(1)).get("token");
}

function getInvitationLinkToken(link) {
  const url = new URL(link);
  assert.equal(url.pathname, "/invitacion");
  assert.equal(url.search, "");
  const token = new URLSearchParams(url.hash.slice(1)).get("token");
  assert.match(token ?? "", /^[A-Za-z0-9_-]{40,64}$/);
  return token;
}

async function mailboxMessageCount() {
  const response = await fetch(mailpitBase + "/messages?start=0&limit=50");
  assert.equal(response.status, 200);
  return (await response.json()).messages_count;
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

async function requestInvitationChallenge(token, email) {
  return fetch(apiBase + "/invitations/challenge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, ...(email ? { email } : {}) })
  });
}

async function verifyInvitationCode(token, challengeId, code) {
  return fetch(apiBase + "/invitations/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, challengeId, code })
  });
}

async function invitationRequest(path, method, cookie, body) {
  return fetch(apiBase + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
}

async function verifyAccountAuthenticators(cookie, email) {
  const methodsResponse = await fetch(apiBase + "/accounts/auth-methods", { headers: { Cookie: cookie } });
  assert.equal(methodsResponse.status, 200);
  const methods = await methodsResponse.json();
  assert.equal(methods.password, true);
  assert.deepEqual(methods.passkeys, []);
  assert.equal(methods.reauthenticationRequired, false);

  assert.equal((await fetch(apiBase + "/accounts/reauth/password", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ password: syntheticCandidate + "incorrecto" })
  })).status, 401);
  assert.equal((await fetch(apiBase + "/accounts/reauth/password", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ password: syntheticCandidate })
  })).status, 204);

  const registrationOptions = await fetch(apiBase + "/accounts/passkeys/register/options", { method: "POST", headers: { Cookie: cookie } });
  assert.equal(registrationOptions.status, 201);
  const registrationFlow = await registrationOptions.json();
  assert.equal(registrationFlow.options.authenticatorSelection.residentKey, "required");
  assert.equal(registrationFlow.options.authenticatorSelection.userVerification, "required");
  const invalidAssertion = await fetch(apiBase + "/accounts/passkeys/register/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ flowId: registrationFlow.flowId, response: {} })
  });
  assert.equal(invalidAssertion.status, 400);
  const replayedAssertion = await fetch(apiBase + "/accounts/passkeys/register/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ flowId: registrationFlow.flowId, response: {} })
  });
  assert.equal(replayedAssertion.status, 401);
  assert.equal((await fetch(apiBase + "/accounts/passkeys/reauth/options", { method: "POST", headers: { Cookie: cookie } })).status, 409);
  const googleAvailability = await fetch(apiBase + "/accounts/google/availability").then((response) => response.json());
  assert.equal(typeof googleAvailability.available, "boolean");

  const totpSetupResponse = await fetch(apiBase + "/accounts/totp/setup", { method: "POST", headers: { Cookie: cookie } });
  assert.equal(totpSetupResponse.status, 201);
  const totpSetup = await totpSetupResponse.json();
  assert.match(totpSetup.otpauthUrl, /^otpauth:\/\/totp\//);
  const repeatedSetup = await fetch(apiBase + "/accounts/totp/setup", { method: "POST", headers: { Cookie: cookie } }).then((response) => response.json());
  assert.equal(repeatedSetup.secret, totpSetup.secret);
  const counter = Math.floor(Date.now() / 30_000);
  const validTotp = codeForTotp(totpSetup.secret, counter);
  const acceptedCodes = new Set([counter - 1, counter, counter + 1].map((step) => codeForTotp(totpSetup.secret, step)));
  let invalidTotp = "000000";
  while (acceptedCodes.has(invalidTotp)) invalidTotp = String((Number(invalidTotp) + 1) % 1_000_000).padStart(6, "0");
  assert.equal((await fetch(apiBase + "/accounts/totp/enable", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ code: invalidTotp })
  })).status, 401);
  const enabledTotpResponse = await fetch(apiBase + "/accounts/totp/enable", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ code: validTotp })
  });
  assert.equal(enabledTotpResponse.status, 201);
  const recoveryCodes = (await enabledTotpResponse.json()).recoveryCodes;
  assert.equal(recoveryCodes.length, 10);
  const enabledStatus = await fetch(apiBase + "/accounts/totp", { headers: { Cookie: cookie } }).then((response) => response.json());
  assert.equal(enabledStatus.enabled, true);
  assert.equal(enabledStatus.recoveryCodesRemaining, 10);
  const enableNotice = await getLatestMessage((await fetch(apiBase + "/sessions/current", { headers: { Cookie: cookie } }).then((response) => response.json())).email, "Cambio de seguridad en tu cuenta");
  assert.equal(enableNotice.Subject, "Cambio de seguridad en tu cuenta");
  assert.equal(JSON.stringify(enableNotice).includes(recoveryCodes[0]), false);

  const noticeCountBeforeRecovery = await mailboxMessageCount();
  const firstMfaLogins = await Promise.all(Array.from({ length: 2 }, () => fetch(apiBase + "/sessions", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate })
  })));
  assert.deepEqual(firstMfaLogins.map((response) => response.status), [202, 202]);
  assert.equal(cookiePair(firstMfaLogins[0], "pasa_sesion"), "");
  const firstMfaCookies = firstMfaLogins.map((response) => cookiePair(response, "pasa_mfa"));
  assert.ok(firstMfaCookies.every((value) => value.startsWith("pasa_mfa=")));
  const concurrentRecoveryAttempts = await Promise.all(firstMfaCookies.map((mfaCookie) => fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: mfaCookie }, body: JSON.stringify({ code: recoveryCodes[0] })
  })));
  assert.deepEqual(concurrentRecoveryAttempts.map((response) => response.status).sort(), [204, 401]);
  const recoveredIndex = concurrentRecoveryAttempts.findIndex((response) => response.status === 204);
  const recoveredLogin = concurrentRecoveryAttempts[recoveredIndex];
  assert.equal(recoveredLogin.status, 204);
  assert.equal(await mailboxMessageCount(), noticeCountBeforeRecovery + 1);
  const recoveryNotice = await getLatestMessage(email, "Cambio de seguridad en tu cuenta");
  assert.equal(JSON.stringify(recoveryNotice).includes(recoveryCodes[0]), false);
  const recoveredSessionCookie = cookiePair(recoveredLogin, "pasa_sesion");
  assert.match(recoveredSessionCookie, /^pasa_sesion=/);
  assert.equal((await fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: firstMfaCookies[recoveredIndex] }, body: JSON.stringify({ code: recoveryCodes[0] })
  })).status, 401);

  const secondMfaLogin = await fetch(apiBase + "/sessions", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate })
  });
  assert.equal(secondMfaLogin.status, 202);
  const secondMfaCookie = cookiePair(secondMfaLogin, "pasa_mfa");
  assert.equal((await fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: secondMfaCookie }, body: JSON.stringify({ code: recoveryCodes[0] })
  })).status, 401);
  const limitedMfaLogin = await fetch(apiBase + "/sessions", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate })
  });
  assert.equal(limitedMfaLogin.status, 202);
  const limitedMfaCookie = cookiePair(limitedMfaLogin, "pasa_mfa");
  const failedMfaAttempts = await Promise.all(Array.from({ length: 5 }, () => fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: limitedMfaCookie }, body: JSON.stringify({ code: "NO-ES-UN-CODIGO" })
  })));
  assert.deepEqual(failedMfaAttempts.map((response) => response.status), [401, 401, 401, 401, 401]);
  const lockedFactor = await pool.query("SELECT locked_until > now() AS locked FROM account_totp_factors WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [email]);
  assert.equal(lockedFactor.rows[0].locked, true);
  await pool.query("UPDATE account_totp_factors SET failed_attempts = 0, locked_until = NULL WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [email]);
  const freshMfaLogin = await fetch(apiBase + "/sessions", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate })
  });
  assert.equal(freshMfaLogin.status, 202);
  const freshMfaCookie = cookiePair(freshMfaLogin, "pasa_mfa");
  const futureTotp = codeForTotp(totpSetup.secret, counter + 1);
  const totpLogin = await fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: freshMfaCookie }, body: JSON.stringify({ code: futureTotp })
  });
  assert.equal(totpLogin.status, 204);
  const finalMfaLogin = await fetch(apiBase + "/sessions", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate })
  });
  assert.equal(finalMfaLogin.status, 202);
  const finalMfaCookie = cookiePair(finalMfaLogin, "pasa_mfa");
  assert.equal((await fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: finalMfaCookie }, body: JSON.stringify({ code: futureTotp })
  })).status, 401);
  const recoveryLogin = await fetch(apiBase + "/accounts/mfa/verify", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: finalMfaCookie }, body: JSON.stringify({ code: recoveryCodes[1] })
  });
  assert.equal(recoveryLogin.status, 204);
  const finalSessionCookie = cookiePair(recoveryLogin, "pasa_sesion");
  assert.equal((await fetch(apiBase + "/accounts/totp", { headers: { Cookie: finalSessionCookie } }).then((response) => response.json())).recoveryCodesRemaining, 8);
  const sessionTokenForReauth = decodeURIComponent(finalSessionCookie.slice("pasa_sesion=".length));
  await pool.query("UPDATE account_sessions SET reauthenticated_at = now() - interval '10 minutes' WHERE token_hash = $1", [createHash("sha256").update(sessionTokenForReauth, "utf8").digest("hex")]);
  assert.equal((await fetch(apiBase + "/accounts/totp", { method: "DELETE", headers: { Cookie: finalSessionCookie } })).status, 409);
  const passwordReauthWithTotp = await fetch(apiBase + "/accounts/reauth/password", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: finalSessionCookie }, body: JSON.stringify({ password: syntheticCandidate })
  });
  assert.equal(passwordReauthWithTotp.status, 409);
  assert.equal((await passwordReauthWithTotp.json()).code, "TOTP_REAUTH_REQUIRED");
  const lastAcceptedFactor = await pool.query("SELECT last_counter::text FROM account_totp_factors WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [email]);
  const nextCounter = Number(lastAcceptedFactor.rows[0].last_counter) + 1;
  while (Math.floor(Date.now() / 30_000) < nextCounter) {
    await new Promise((resolveWait) => setTimeout(resolveWait, Math.min(1000, nextCounter * 30_000 - Date.now() + 25)));
  }
  const reauthCounter = Math.floor(Date.now() / 30_000);
  const reauthTotpCode = codeForTotp(totpSetup.secret, reauthCounter);
  assert.equal((await fetch(apiBase + "/accounts/reauth/totp", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: finalSessionCookie }, body: JSON.stringify({ code: reauthTotpCode })
  })).status, 204);
  const noticeCountBeforeDisable = await mailboxMessageCount();
  assert.equal((await fetch(apiBase + "/accounts/totp", { method: "DELETE", headers: { Cookie: finalSessionCookie } })).status, 200);
  assert.equal(await mailboxMessageCount(), noticeCountBeforeDisable + 1);
  const disableNotice = await getLatestMessage(email, "Cambio de seguridad en tu cuenta");
  assert.equal(JSON.stringify(disableNotice).includes(totpSetup.secret), false);
  const disabledStatus = await fetch(apiBase + "/accounts/totp", { headers: { Cookie: finalSessionCookie } }).then((response) => response.json());
  assert.equal(disabledStatus.enabled, false);
  assert.equal(disabledStatus.recoveryCodesRemaining, 0);
  return finalSessionCookie;

  const passwordlessEmail = "google-only-" + randomUUID() + "@example.invalid";
  syntheticEmails.push(passwordlessEmail);
  const account = await pool.query(
    "INSERT INTO accounts (email, password_hash, verified_at) VALUES ($1, NULL, now()) RETURNING id", [passwordlessEmail]
  );
  const accountId = account.rows[0].id;
  await pool.query("INSERT INTO account_google_identities (account_id, subject, email_at_link) VALUES ($1, $2, $3)", [accountId, "google-test-" + randomUUID(), passwordlessEmail]);
  const accountSessionToken = randomBytes(32).toString("base64url");
  await pool.query(
    "INSERT INTO account_sessions (account_id, token_hash, expires_at, reauthenticated_at) VALUES ($1, $2, now() + interval '1 hour', now())",
    [accountId, createHash("sha256").update(accountSessionToken, "utf8").digest("hex")]
  );
  const syntheticSessionHeader = "pasa_sesion=" + encodeURIComponent(accountSessionToken);
  const passwordlessMethods = await fetch(apiBase + "/accounts/auth-methods", { headers: { Cookie: syntheticSessionHeader } }).then((response) => response.json());
  assert.equal(passwordlessMethods.password, false);
  assert.equal(passwordlessMethods.google, true);
  assert.equal((await fetch(apiBase + "/accounts/google", { method: "DELETE", headers: { Cookie: syntheticSessionHeader } })).status, 409);

  const fakePasskey = await pool.query(
    `INSERT INTO account_passkeys (account_id, credential_id, public_key, sign_count, device_type, name)
     VALUES ($1, $2, $3, 0, 'multiDevice', 'Passkey sintética') RETURNING id`,
    [accountId, randomBytes(24).toString("base64url"), Buffer.from("public key sintética de prueba")]
  );
  const concurrentRemovalResponses = await Promise.all([
    fetch(apiBase + "/accounts/google", { method: "DELETE", headers: { Cookie: syntheticSessionHeader } }),
    fetch(apiBase + "/accounts/passkeys/" + encodeURIComponent(fakePasskey.rows[0].id), { method: "DELETE", headers: { Cookie: syntheticSessionHeader } })
  ]);
  assert.deepEqual(concurrentRemovalResponses.map((response) => response.status).sort(), [200, 409]);
  const methodsAfterConcurrentRemoval = await fetch(apiBase + "/accounts/auth-methods", { headers: { Cookie: syntheticSessionHeader } }).then((response) => response.json());
  const remainingMethodPath = methodsAfterConcurrentRemoval.google ? "/accounts/google" : "/accounts/passkeys/" + encodeURIComponent(fakePasskey.rows[0].id);
  const lastMethodRemoval = await fetch(apiBase + remainingMethodPath, { method: "DELETE", headers: { Cookie: syntheticSessionHeader } });
  assert.equal(lastMethodRemoval.status, 409);
  assert.equal((await lastMethodRemoval.json()).code, "LAST_AUTH_METHOD");
}

async function verifyCards(cookie) {
  const created = await fetch(apiBase + "/cards", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      subtype: "dog",
      payload: { name: "Lilo", feeding: [], walks: [], leashLocation: "", veterinarians: {} }
    })
  });
  assert.equal(created.status, 201);
  const initial = await created.json();
  assert.equal(initial.payload.name, "Lilo");
  assert.equal(initial.revision, 1);

  const persisted = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), {
    headers: { Cookie: cookie }
  });
  assert.equal(persisted.status, 200);
  assert.equal((await persisted.json()).payload.name, "Lilo");
  const listed = await fetch(apiBase + "/cards", { headers: { Cookie: cookie } });
  assert.equal(listed.status, 200);
  assert.ok((await listed.json()).some((card) => card.id === initial.id && card.name === "Lilo"));

  const detailedPayload = {
    ...initial.payload,
    species: "Perro",
    breed: "Raza sintética",
    feeding: [
      { food: "Pienso ficticio", quantity: 80, unit: "g", time: "08:00", preparation: "", storageLocation: "Armario" },
      { food: "Comida húmeda ficticia", quantity: 120, unit: "g", time: "19:30", preparation: "Añadir agua", storageLocation: "Nevera" }
    ],
    walks: [{ time: "09:00", durationMinutes: 25, notes: "Ruta tranquila" }],
    behavior: { habits: "Descansa después del paseo", avoid: "Ruidos fuertes", response: "Dejarle un espacio tranquilo" },
    things: [{ name: "Transportín sintético", location: "Armario del pasillo" }],
    care: {
      allergies: "Polen sintético", instructions: "Mantener agua disponible",
      medications: [{ name: "Pauta ficticia", dose: "Una medida", when: "Con la cena", notes: "Solo según indicación" }],
      emergency: { situation: "Si respira con dificultad", action: "Llamar al veterinario", contact: "+34 600 000 009" }
    },
    leashLocation: "Cajón de la entrada",
    veterinarians: { trusted: { name: "Clínica ficticia", phone: "+34 600 000 001", address: "Calle de ejemplo", hours: "Lunes a viernes" }, nearby: {} },
    access: {
      entryInstructions: "Llama al telefonillo ficticio",
      code: "CODIGO-SINTETICO-123",
      alarmCode: "ALARMA-SINTETICA-987",
      keyLocation: "Buzón ficticio de pruebas"
    }
  };
  const updated = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: initial.revision, payload: detailedPayload })
  });
  assert.equal(updated.status, 200);
  const current = await updated.json();
  assert.equal(current.revision, 2);
  assert.deepEqual(current.payload.feeding.map((meal) => [meal.quantity, meal.unit, meal.time]), [
    [80, "g", "08:00"], [120, "g", "19:30"]
  ]);
  assert.equal(current.payload.species, "Perro");
  assert.equal(current.payload.breed, "Raza sintética");
  assert.equal(current.payload.behavior.habits, "Descansa después del paseo");
  assert.equal(current.payload.things[0].location, "Armario del pasillo");
  assert.equal(current.payload.care.allergies, "Polen sintético");
  assert.equal(current.payload.care.emergency.action, "Llamar al veterinario");

  const photoFormats = [
    { format: "jpeg", mimeType: "image/jpeg", extension: "jpg" },
    { format: "png", mimeType: "image/png", extension: "png" },
    { format: "webp", mimeType: "image/webp", extension: "webp" }
  ];
  let sharedPhoto;
  for (const format of photoFormats) {
    const image = sharp({ create: { width: 8, height: 6, channels: 3, background: { r: 30, g: 110, b: 90 } } });
    const bytes = await image[format.format]().toBuffer();
    const form = new FormData();
    form.append("photo", new Blob([bytes], { type: format.mimeType }), "synthetic." + format.extension);
    const uploaded = await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo`, {
      method: "POST", headers: { Cookie: cookie }, body: form
    });
    assert.equal(uploaded.status, 201, format.format + ": " + await uploaded.clone().text());
    sharedPhoto = await uploaded.json();
    photoIdsForCleanup.add(sharedPhoto.id);
    assert.equal(sharedPhoto.mimeType, format.mimeType);
    assert.equal(sharedPhoto.width, 8);
    assert.equal(sharedPhoto.height, 6);
    assert.ok(sharedPhoto.sizeBytes > 0 && sharedPhoto.sizeBytes <= 5 * 1024 * 1024);
    const storedPhoto = await readFile(resolve(photoDirectory, sharedPhoto.id + ".enc"));
    assert.equal(storedPhoto.toString("ascii", 0, 4), "PTB1");
    assert.equal(storedPhoto.includes(bytes), false);
    const read = await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo/${encodeURIComponent(sharedPhoto.id)}`, { headers: { Cookie: cookie } });
    assert.equal(read.status, 200);
    assert.equal(read.headers.get("content-type"), format.mimeType);
    const processed = await read.arrayBuffer();
    const processedMetadata = await sharp(Buffer.from(processed)).metadata();
    assert.equal(processedMetadata.exif, undefined);
    assert.equal(processedMetadata.icc, undefined);
  }
  const invalidPhotoForm = new FormData();
  invalidPhotoForm.append("photo", new Blob(["not an image"]), "invalid.png");
  const invalidPhoto = await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo`, {
    method: "POST", headers: { Cookie: cookie }, body: invalidPhotoForm
  });
  assert.equal(invalidPhoto.status, 400);
  const largePhotoForm = new FormData();
  largePhotoForm.append("photo", new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)]), "large.png");
  const largePhoto = await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo`, {
    method: "POST", headers: { Cookie: cookie }, body: largePhotoForm
  });
  assert.equal(largePhoto.status, 413);
  const excessivePixels = await sharp({ create: { width: 7000, height: 6000, channels: 3, background: "#000" } })
    .jpeg({ quality: 5 }).toBuffer();
  const excessivePixelsForm = new FormData();
  excessivePixelsForm.append("photo", new Blob([excessivePixels], { type: "image/jpeg" }), "too-many-pixels.jpg");
  const rejectedPixels = await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo`, {
    method: "POST", headers: { Cookie: cookie }, body: excessivePixelsForm
  });
  assert.equal(rejectedPixels.status, 400);

  const stale = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: initial.revision, payload: detailedPayload })
  });
  assert.equal(stale.status, 409);
  const ciphertext = await pool.query("SELECT payload_ciphertext FROM cards WHERE id = $1", [initial.id]);
  assert.equal(ciphertext.rowCount, 1);
  assert.equal(ciphertext.rows[0].payload_ciphertext.includes("Lilo"), false);
  assert.equal(ciphertext.rows[0].payload_ciphertext.includes("Clínica ficticia"), false);
  assert.equal(ciphertext.rows[0].payload_ciphertext.includes("CODIGO-SINTETICO-123"), false);
  assert.equal((await fetch(apiBase + "/cards")).status, 401);

  const otherEmail = addresses[4];
  const otherAccount = await pool.query(
    `INSERT INTO accounts (email, password_hash, verified_at)
     SELECT $1, password_hash, now() FROM accounts WHERE email = $2 RETURNING id`,
    [otherEmail, addresses[0]]
  );
  assert.equal(otherAccount.rowCount, 1);
  const otherToken = randomBytes(32).toString("base64url");
  const otherTokenHash = createHash("sha256").update(otherToken, "utf8").digest("hex");
  await pool.query(
    "INSERT INTO account_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
    [otherAccount.rows[0].id, otherTokenHash]
  );
  const otherCookie = "pasa_sesion=" + encodeURIComponent(otherToken);
  assert.equal((await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), { headers: { Cookie: otherCookie } })).status, 404);
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo/${encodeURIComponent(sharedPhoto.id)}`, { headers: { Cookie: otherCookie } })).status, 404);
  const forbiddenUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: otherCookie },
    body: JSON.stringify({ revision: current.revision, payload: detailedPayload })
  });
  assert.equal(forbiddenUpdate.status, 404);

  const secondCardResponse = await fetch(apiBase + "/cards", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ subtype: "cat", payload: { name: "Mora", feeding: [], walks: [], leashLocation: "", veterinarians: {} } })
  });
  assert.equal(secondCardResponse.status, 201);
  const secondCard = await secondCardResponse.json();

  const collaboratorEmails = [addresses[5], addresses[6]];
  const collaboratorAccounts = await pool.query(
    `INSERT INTO accounts (email, password_hash, verified_at)
     SELECT requested.email, owner.password_hash, now()
     FROM unnest($1::text[]) AS requested(email)
     CROSS JOIN accounts owner WHERE owner.email = $2
     RETURNING id, email`,
    [collaboratorEmails, addresses[0]]
  );
  assert.equal(collaboratorAccounts.rowCount, 2);
  const collaboratorCookies = [];
  for (const collaborator of collaboratorAccounts.rows) {
    const token = randomBytes(32).toString("base64url");
    await pool.query(
      "INSERT INTO account_sessions (account_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
      [collaborator.id, createHash("sha256").update(token, "utf8").digest("hex")]
    );
    collaboratorCookies.push("pasa_sesion=" + encodeURIComponent(token));
  }
  const [editorCookie, readerCookie] = collaboratorCookies;
  const collaborationPath = (id) => "/cards/" + encodeURIComponent(id) + "/collaborators";
  for (const invalidEmail of [
    "sin-arroba",
    "persona@@example.invalid",
    "persona@ejemplo",
    "persona@.invalid",
    "persona@ejemplo.\ninvalid",
    "persona@" + "a".repeat(10_000) + ".invalid"
  ]) {
    const invalidGrant = await fetch(apiBase + collaborationPath(initial.id), {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ email: invalidEmail, permission: "edit" })
    });
    assert.equal(invalidGrant.status, 400, "Invalid collaborator email should be rejected.");
  }
  const ownerGrantEditor = await fetch(apiBase + collaborationPath(initial.id), {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ email: collaboratorEmails[0], permission: "edit" })
  });
  assert.equal(ownerGrantEditor.status, 201);
  const editorGrant = await ownerGrantEditor.json();
  assert.equal(editorGrant.permission, "edit");
  const ownerGrantReader = await fetch(apiBase + collaborationPath(secondCard.id), {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ email: collaboratorEmails[1], permission: "read" })
  });
  assert.equal(ownerGrantReader.status, 201);
  assert.equal((await ownerGrantReader.json()).permission, "read");
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo/${encodeURIComponent(sharedPhoto.id)}`, { headers: { Cookie: editorCookie } })).status, 200);
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(initial.id)}/photo/${encodeURIComponent(sharedPhoto.id)}`, { headers: { Cookie: readerCookie } })).status, 404);
  const readerPhotoUpload = new FormData();
  readerPhotoUpload.append("photo", new Blob([Buffer.from("invalid")]), "reader.png");
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(secondCard.id)}/photo`, {
    method: "POST", headers: { Cookie: readerCookie }, body: readerPhotoUpload
  })).status, 403);
  const ownerCollaborators = await fetch(apiBase + collaborationPath(initial.id), { headers: { Cookie: cookie } });
  assert.equal(ownerCollaborators.status, 200);
  assert.equal((await ownerCollaborators.json()).length, 1);

  const editorRead = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), { headers: { Cookie: editorCookie } });
  assert.equal(editorRead.status, 200);
  const editorCard = await editorRead.json();
  assert.equal(editorCard.permission, "edit");
  const editorList = await fetch(apiBase + "/cards", { headers: { Cookie: editorCookie } });
  assert.equal(editorList.status, 200);
  assert.deepEqual((await editorList.json()).map((card) => card.id), [initial.id]);
  const editedPayload = { ...editorCard.payload, veterinarians: { ...editorCard.payload.veterinarians, nearby: { ...editorCard.payload.veterinarians.nearby, phone: "+34 600 000 099" } } };
  const editorUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: editorCookie },
    body: JSON.stringify({ revision: editorCard.revision, payload: editedPayload })
  });
  assert.equal(editorUpdate.status, 200);
  const editedCard = await editorUpdate.json();
  assert.equal(editedCard.payload.veterinarians.nearby.phone, "+34 600 000 099");
  assert.equal((await (await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), { headers: { Cookie: cookie } })).json()).payload.veterinarians.nearby.phone, "+34 600 000 099");

  const readerRead = await fetch(apiBase + "/cards/" + encodeURIComponent(secondCard.id), { headers: { Cookie: readerCookie } });
  assert.equal(readerRead.status, 200);
  const readableCard = await readerRead.json();
  assert.equal(readableCard.permission, "read");
  const readerUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(secondCard.id), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: readerCookie },
    body: JSON.stringify({ revision: readableCard.revision, payload: { ...readableCard.payload, name: "No autorizado" } })
  });
  assert.equal(readerUpdate.status, 403);
  assert.equal((await (await fetch(apiBase + "/cards/" + encodeURIComponent(secondCard.id), { headers: { Cookie: cookie } })).json()).payload.name, "Mora");
  assert.equal((await fetch(apiBase + "/cards/" + encodeURIComponent(secondCard.id), { headers: { Cookie: editorCookie } })).status, 404);

  const editorInviteAttempt = await fetch(apiBase + "/handoffs", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: editorCookie },
    body: JSON.stringify({ cardIds: [initial.id], startLocal: "2027-02-01T12:00", endLocal: "2027-02-02T12:00", timeZone: "Europe/Madrid", note: "", recipients: [] })
  });
  assert.equal(editorInviteAttempt.status, 404);
  const editorManagementAttempt = await fetch(apiBase + collaborationPath(initial.id), {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: editorCookie },
    body: JSON.stringify({ email: collaboratorEmails[1], permission: "edit" })
  });
  assert.equal(editorManagementAttempt.status, 404);

  const revokeCollaborator = await fetch(apiBase + collaborationPath(initial.id) + "/" + encodeURIComponent(editorGrant.accountId), {
    method: "DELETE", headers: { Cookie: cookie }
  });
  assert.equal(revokeCollaborator.status, 200);
  assert.equal((await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), { headers: { Cookie: editorCookie } })).status, 404);
  return { cardId: initial.id, otherCookie, photoId: sharedPhoto.id };
}

async function verifyPersonCards(cookie) {
  const adultPayload = {
    name: "Marina Ejemplo",
    preferredName: "Mari",
    profile: {
      routines: [{ activity: "Paseo corto", time: "Después del desayuno", description: "A ritmo tranquilo" }],
      supports: [{ need: "Preparar el abrigo", preferredHelp: "Dejarlo a su alcance", technicalAid: "Bastón", location: "Junto a la puerta" }],
      communication: { preferredMethod: "Conversación", instructions: "Hablar de frente" },
      health: { allergies: "Polen sintético", instructions: "Avisar a la persona responsable", medications: [{ name: "Pauta ficticia", dose: "Una unidad", when: "A las 09:00", instructions: "Según indicación sintética", consult: "Contacto de prueba" }] },
      contact: { name: "Contacto Ejemplo", relationship: "Familiar", phone: "+34 600 000 010", email: "contacto@example.invalid", notes: "Llamar por la tarde" },
      emergency: { situation: "Incidencia ficticia", action: "Llamar al contacto de referencia", contact: "Contacto Ejemplo" }
    }
  };
  const adultResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "person", subtype: "adult", payload: adultPayload })
  });
  assert.equal(adultResponse.status, 201, await adultResponse.clone().text());
  const adult = await adultResponse.json();
  assert.equal(adult.category, "person");
  assert.equal(adult.subtype, "adult");
  assert.equal(adult.payload.profile.health.allergies, "Polen sintético");

  const olderPayload = {
    ...adultPayload,
    name: "Elena Ejemplo",
    profile: {
      ...adultPayload.profile,
      functioning: {
        mobility: { level: 3, note: "Usa el andador en la calle" },
        vision: { level: "unknown", note: "No se ha evaluado" },
        hearing: { level: null, note: "" }
      }
    }
  };
  const olderResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "person", subtype: "older_adult", payload: olderPayload })
  });
  assert.equal(olderResponse.status, 201, await olderResponse.clone().text());
  const older = await olderResponse.json();
  assert.equal(older.category, "person");
  assert.equal(older.subtype, "older_adult");
  assert.equal(older.payload.profile.functioning.mobility.meaning, "Necesita apoyo en determinados desplazamientos habituales.");
  assert.equal(older.payload.profile.functioning.vision.meaning, "No lo sé / no evaluado");
  assert.equal(older.payload.profile.functioning.hearing.level, null);
  assert.equal(older.payload.profile.functioning.hearing.meaning, "");

  const childCreated = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "person", subtype: "child", payload: {
      name: "Alex Ejemplo", preferredName: "Alex", profile: {
        routines: [{ activity: "Piano", time: "Sábado por la mañana", description: "Llevar el cuaderno" }],
        school: { name: "Colegio de Prueba", location: "Calle Ficticia 10", schedule: "Lunes a viernes", handoffInstructions: "Recoger en puerta principal" },
        authorizedContacts: [{ name: "Contacto de prueba", relationship: "Tía", purpose: "Emergencias escolares", phone: "+34 600 000 011", email: "contacto-infantil@example.invalid" }]
      }
    } })
  });
  assert.equal(childCreated.status, 201, await childCreated.clone().text());
  const child = await childCreated.json();
  assert.equal(child.category, "person");
  assert.equal(child.subtype, "child");
  assert.equal(child.payload.profile.routines[0].activity, "Piano");
  assert.equal(child.payload.profile.school.name, "Colegio de Prueba");
  assert.equal(child.payload.profile.authorizedContacts[0].purpose, "Emergencias escolares");

  const invalidCategory = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "pet", subtype: "adult", payload: adultPayload })
  });
  assert.equal(invalidCategory.status, 400);
  const invalidScale = await fetch(apiBase + "/cards/" + encodeURIComponent(older.id), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: older.revision, payload: { ...olderPayload, profile: { ...olderPayload.profile, functioning: { ...olderPayload.profile.functioning, mobility: { level: 6, note: "" } } } } })
  });
  assert.equal(invalidScale.status, 400);
  const storedOlder = await fetch(apiBase + "/cards/" + encodeURIComponent(older.id), { headers: { Cookie: cookie } });
  assert.equal(storedOlder.status, 200);
  assert.equal((await storedOlder.json()).payload.profile.functioning.vision.meaning, "No lo sé / no evaluado");
  const listed = await fetch(apiBase + "/cards", { headers: { Cookie: cookie } });
  assert.equal(listed.status, 200);
  assert.ok((await listed.json()).some((card) => card.id === older.id && card.category === "person"));
  return { adultCardId: adult.id, olderCardId: older.id, childCardId: child.id };
}

async function verifyChildExchanges(cookie, childCardId) {
  const recipientEmails = ["intercambio-a-" + randomUUID() + "@example.invalid", "intercambio-b-" + randomUUID() + "@example.invalid"];
  syntheticEmails.push(...recipientEmails);
  const occurrences = [
    { item: "Mochila del primer viernes", status: "carry", location: "" },
    { item: "Abrigo del segundo viernes", status: "stays", location: "Casa de prueba" }
  ];
  const previews = [];
  for (const [index, item] of occurrences.entries()) {
    const createResponse = await fetch(apiBase + "/handoffs", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        cardIds: [childCardId], startLocal: `2027-04-${String(index + 2).padStart(2, "0")}T09:00`, endLocal: `2027-04-${String(index + 2).padStart(2, "0")}T18:00`,
        timeZone: "Europe/Madrid", note: "Intercambio sintético",
        exchange: { [childCardId]: { note: `Nota del viernes ${index + 1}`, belongings: [item] } },
        recipients: recipientEmails.map((email, recipientIndex) => ({ name: `Persona destinataria ${recipientIndex + 1}`, email }))
      })
    });
    assert.equal(createResponse.status, 201, await createResponse.clone().text());
    const draft = await createResponse.json();
    assert.equal(draft.exchange[childCardId].belongings[0].item, item.item);
    const fieldsResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/fields`, { headers: { Cookie: cookie } });
    assert.equal(fieldsResponse.status, 200);
    const childFields = (await fieldsResponse.json()).find((card) => card.id === childCardId).fields;
    assert.ok(childFields.some((field) => field.path === "profile.routines"));
    assert.ok(childFields.some((field) => field.path === "profile.school"));
    assert.ok(childFields.some((field) => field.path === "exchange.belongings"));
    const selectionsResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/selections`, {
      method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: draft.revision, selections: draft.recipients.map((recipient, recipientIndex) => ({
        recipientId: recipient.id,
        cards: [{ cardId: childCardId, fields: recipientIndex === 0
          ? ["name", "profile.routines", "profile.school", "exchange.belongings", "exchange.note"]
          : ["name", "profile.routines"] }]
      })) })
    });
    assert.equal(selectionsResponse.status, 200, await selectionsResponse.clone().text());
    const updatedDraft = await selectionsResponse.json();
    const previewResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/preview`, {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: updatedDraft.revision, recipientId: draft.recipients[0].id })
    });
    assert.equal(previewResponse.status, 201, await previewResponse.clone().text());
    const preview = await previewResponse.json();
    assert.equal(preview.during.cards[0].payload.profile.routines[0].activity, "Piano");
    assert.equal(preview.during.cards[0].payload.exchange.belongings[0].item, item.item);
    assert.equal(preview.during.cards[0].payload.exchange.note, `Nota del viernes ${index + 1}`);
    const privatePreviewResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/preview`, {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: updatedDraft.revision, recipientId: draft.recipients[1].id })
    });
    assert.equal(privatePreviewResponse.status, 201, await privatePreviewResponse.clone().text());
    const privatePreview = await privatePreviewResponse.json();
    assert.equal(privatePreview.during.cards[0].payload.exchange, undefined);
    const ciphertext = await pool.query("SELECT exchange_ciphertext FROM handoffs WHERE id = $1", [draft.id]);
    assert.equal(ciphertext.rows[0].exchange_ciphertext.includes(item.item), false);
    previews.push({ handoffId: draft.id, item: preview.during.cards[0].payload.exchange.belongings[0].item });
  }
  assert.notEqual(previews[0].handoffId, previews[1].handoffId);
  assert.equal(previews[0].item, "Mochila del primer viernes");
  assert.equal(previews[1].item, "Abrigo del segundo viernes");
}

async function verifySpaceCards(cookie, childCardId) {
  const plantResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "space", subtype: "plant", payload: {
      name: "Balcón de prueba",
      plants: [
        { name: "Albahaca de prueba", location: "Maceta izquierda", care: [{ action: "Regar", amount: 150, unit: "ml", frequency: "Cada dos días" }] },
        { name: "Romero de prueba", location: "Maceta derecha", care: [{ action: "Regar", amount: 60, unit: "ml", frequency: "Cada semana" }] }
      ]
    } })
  });
  assert.equal(plantResponse.status, 201, await plantResponse.clone().text());
  const plant = await plantResponse.json();
  assert.equal(plant.category, "space");
  assert.equal(plant.payload.plants[0].care[0].amount, 150);

  const homeResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "space", subtype: "home", payload: {
      name: "Vivienda de prueba", linkedCards: [plant.id],
      location: { address: "Dirección ficticia 20", arrival: "Timbre de prueba" },
      access: { entryInstructions: "Entrada de prueba", code: "CODIGO-ESPACIO-SINTETICO", alarmCode: "", keyLocation: "Caja de prueba" },
      zones: [{ name: "Balcón", instructions: "Regar las macetas" }, { name: "Dormitorio", instructions: "Zona privada sintética" }]
    } })
  });
  assert.equal(homeResponse.status, 201, await homeResponse.clone().text());
  const home = await homeResponse.json();
  const balconyId = home.payload.zones.find((zone) => zone.name === "Balcón").id;
  const bedroomId = home.payload.zones.find((zone) => zone.name === "Dormitorio").id;

  const invalidLink = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "space", subtype: "home", payload: { name: "Vínculo inválido", linkedCards: [childCardId] } })
  });
  assert.equal(invalidLink.status, 400);

  const recipientEmail = "espacio-" + randomUUID() + "@example.invalid";
  syntheticEmails.push(recipientEmail);
  const created = await fetch(apiBase + "/handoffs", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      cardIds: [home.id], startLocal: "2027-06-01T09:00", endLocal: "2027-06-01T18:00",
      timeZone: "Europe/Madrid", note: "Relevo de espacio ficticio",
      recipients: [{ name: "Cuidadora de prueba", email: recipientEmail }]
    })
  });
  assert.equal(created.status, 201, await created.clone().text());
  const draft = await created.json();
  const fieldsResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/fields", { headers: { Cookie: cookie } });
  assert.equal(fieldsResponse.status, 200);
  const fields = (await fieldsResponse.json()).find((card) => card.id === home.id).fields;
  assert.ok(fields.some((field) => field.path === "zones." + balconyId && field.label === "Zona · Balcón"));
  assert.ok(fields.some((field) => field.path === "zones." + bedroomId && field.label === "Zona · Dormitorio"));
  assert.ok(fields.some((field) => field.path === "access.code" && field.protectedUntilStart));
  assert.equal(fields.some((field) => field.path === "linkedCards"), false);

  const invalidSelection = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/selections", {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: draft.revision, selections: [{ recipientId: draft.recipients[0].id, cards: [{ cardId: home.id, fields: ["feeding.food"] }] }] })
  });
  assert.equal(invalidSelection.status, 400);
  const selected = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/selections", {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: draft.revision, selections: [{ recipientId: draft.recipients[0].id, cards: [{ cardId: home.id, fields: ["name", "zones." + balconyId, "access.code"] }] }] })
  });
  assert.equal(selected.status, 200, await selected.clone().text());
  const current = await selected.json();
  const previewResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/preview", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: current.revision, recipientId: draft.recipients[0].id })
  });
  assert.equal(previewResponse.status, 201, await previewResponse.clone().text());
  const preview = await previewResponse.json();
  assert.deepEqual(preview.before.cards[0].payload.zones.map((zone) => zone.name), ["Balcón"]);
  assert.equal(preview.before.cards[0].payload.access?.code, undefined);
  assert.ok(preview.before.cards[0].withheld.some((field) => field.path === "access.code"));
  assert.deepEqual(preview.during.cards[0].payload.zones.map((zone) => zone.name), ["Balcón"]);
  assert.equal(preview.during.cards[0].payload.access.code, "CODIGO-ESPACIO-SINTETICO");
  assert.equal(preview.during.cards[0].payload.linkedCards, undefined);
  assert.equal(preview.during.cards.length, 1);

  const businessResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "space", subtype: "business", payload: {
      name: "Local de prueba", opening: "Abrir la puerta lateral", closing: "Apagar las luces",
      zones: [{ name: "Almacén", permission: "Solo personal autorizado" }],
      equipment: [{ name: "Termostato", location: "Pasillo", precautions: "No desconectar" }]
    } })
  });
  assert.equal(businessResponse.status, 201, await businessResponse.clone().text());
  const business = await businessResponse.json();
  assert.equal(business.payload.opening, "Abrir la puerta lateral");
  assert.equal(business.payload.closing, "Apagar las luces");
  assert.equal(business.payload.equipment[0].precautions, "No desconectar");
}

async function verifyAssetCardsAndLoans(cookie) {
  const vehicleResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "item", subtype: "vehicle", payload: {
      name: "Coche sintético", vehicleType: "Coche", make: "Marca de prueba", model: "Modelo de prueba", plate: "TEST-001",
      custody: { stayLocation: "Garaje sintético", restrictions: "No mover", care: "Dejar cerrado", contact: "Titular de prueba" },
      driving: { instructions: "Conducir con cuidado", fuelOrCharge: "Eléctrico", refueling: "Devolver con carga suficiente" },
      documents: { registration: { status: "present", location: "Guantera" }, inspection: { status: "unknown", location: "" }, insurance: { status: "absent", location: "" } },
      assistance: { owner: "+34 600 000 020", provider: "+34 600 000 021" }
    } })
  });
  assert.equal(vehicleResponse.status, 201, await vehicleResponse.clone().text());
  const vehicle = await vehicleResponse.json();
  assert.equal(vehicle.category, "item");
  assert.equal(vehicle.subtype, "vehicle");

  const objectResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "item", subtype: "object", payload: {
      name: "Proyector de prueba", components: [{ name: "Cable HDMI sintético", location: "Estuche" }],
      use: { instructions: "Conectar antes de encender", precautions: "No tapar la ventilación", restrictions: "Interior" },
      incident: { action: "Desconectar y avisar", contact: "Titular de prueba" }
    } })
  });
  assert.equal(objectResponse.status, 201, await objectResponse.clone().text());
  const objectCard = await objectResponse.json();
  assert.equal(objectCard.payload.components[0].name, "Cable HDMI sintético");

  const otherResponse = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "item", subtype: "custom", payload: { name: "Recoger paquete de prueba", description: "Paquete de utilería", instructions: "Preguntar por el pedido sintético", list: ["Sobre de prueba"], day: "Viernes", time: "Por la tarde", location: "Mostrador de prueba", precautions: "No abrir", contacts: [{ name: "Recepción de prueba", phone: "+34 600 000 022", purpose: "Recogida" }] } })
  });
  assert.equal(otherResponse.status, 201, await otherResponse.clone().text());
  const other = await otherResponse.json();
  assert.equal(other.category, "item");
  const blankOther = await fetch(apiBase + "/cards", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ category: "item", subtype: "custom", payload: { name: " " } })
  });
  assert.equal(blankOther.status, 400);

  async function createDraft(cardId, detail, label) {
    const email = label + "-" + randomUUID() + "@example.invalid";
    syntheticEmails.push(email);
    const response = await fetch(apiBase + "/handoffs", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ cardIds: [cardId], startLocal: "2027-06-02T09:00", endLocal: "2027-06-02T18:00", timeZone: "Europe/Madrid", note: "Ensayo sintético", recipients: [{ name: "Destinatario de prueba", email }], assetDetails: { [cardId]: detail } })
    });
    assert.equal(response.status, 201, await response.clone().text());
    return await response.json();
  }

  async function selectAndPreview(draft, cardId, fields) {
    const saved = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/selections", {
      method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: draft.revision, selections: [{ recipientId: draft.recipients[0].id, cards: [{ cardId, fields }] }] })
    });
    assert.equal(saved.status, 200, await saved.clone().text());
    const current = await saved.json();
    const previewResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/preview", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: current.revision, recipientId: draft.recipients[0].id })
    });
    assert.equal(previewResponse.status, 201, await previewResponse.clone().text());
    return (await previewResponse.json()).during.cards[0].payload;
  }

  const vehicleUse = (mode) => ({ kind: "vehicle", mode, pickup: { place: "Garaje sintético", time: "09:00", instructions: "Llaves en sobre" }, return: { place: "Garaje sintético", time: "18:00", instructions: "Cerrar" }, condition: { note: "Sin daños descritos", mileage: "12000 km" }, accessories: [{ name: "Cable de carga", location: "Maletero" }] });
  const custodyDraft = await createDraft(vehicle.id, vehicleUse("custody"), "custodia");
  const custodyFields = await (await fetch(apiBase + "/handoffs/" + encodeURIComponent(custodyDraft.id) + "/fields", { headers: { Cookie: cookie } })).json();
  const custodyOptions = custodyFields.find((card) => card.id === vehicle.id).fields;
  assert.equal(custodyOptions.some((field) => field.path.startsWith("documents.")), false);
  const forbiddenCustody = await fetch(apiBase + "/handoffs/" + encodeURIComponent(custodyDraft.id) + "/selections", {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: custodyDraft.revision, selections: [{ recipientId: custodyDraft.recipients[0].id, cards: [{ cardId: vehicle.id, fields: ["name", "documents.registration"] }] }] })
  });
  assert.equal(forbiddenCustody.status, 400);
  const custodyPayload = await selectAndPreview(custodyDraft, vehicle.id, ["name", "occasion.mode", "occasion.pickup", "custody"]);
  assert.equal(custodyPayload.occasion.mode, "custody");
  assert.equal(custodyPayload.documents, undefined);

  const drivingDraft = await createDraft(vehicle.id, vehicleUse("driving"), "conduccion");
  const drivingFields = await (await fetch(apiBase + "/handoffs/" + encodeURIComponent(drivingDraft.id) + "/fields", { headers: { Cookie: cookie } })).json();
  assert.ok(drivingFields.find((card) => card.id === vehicle.id).fields.some((field) => field.path === "documents.registration"));
  const drivingPayload = await selectAndPreview(drivingDraft, vehicle.id, ["name", "occasion.mode", "occasion.return", "documents.registration", "driving"]);
  assert.equal(drivingPayload.occasion.mode, "driving");
  assert.equal(drivingPayload.documents.registration.status, "present");
  assert.equal(drivingPayload.driving.instructions, "Conducir con cuidado");
  const encryptedDetails = await pool.query("SELECT asset_details_ciphertext FROM handoffs WHERE id = $1", [drivingDraft.id]);
  assert.equal(encryptedDetails.rows[0].asset_details_ciphertext.includes("Garaje sintético"), false);

  const objectOccasion = (place) => ({ kind: "object", delivery: { place, time: "10:00", condition: "Sin daños descritos" }, return: { place: "Casa de prueba", time: "18:00", condition: "Conservar componentes" } });
  const firstLoan = await createDraft(objectCard.id, objectOccasion("Primera entrega sintética"), "prestamo-uno");
  const secondLoan = await createDraft(objectCard.id, objectOccasion("Segunda entrega sintética"), "prestamo-dos");
  assert.equal(firstLoan.assetDetails[objectCard.id].delivery.place, "Primera entrega sintética");
  assert.equal(secondLoan.assetDetails[objectCard.id].delivery.place, "Segunda entrega sintética");
  const objectPayload = await selectAndPreview(firstLoan, objectCard.id, ["name", "components", "use", "occasion.delivery", "occasion.return"]);
  assert.equal(objectPayload.components[0].name, "Cable HDMI sintético");
  assert.equal(objectPayload.occasion.delivery.place, "Primera entrega sintética");
  const objectAfterLoans = await (await fetch(apiBase + "/cards/" + encodeURIComponent(objectCard.id), { headers: { Cookie: cookie } })).json();
  assert.equal(objectAfterLoans.payload.components[0].name, "Cable HDMI sintético");

  const otherDraft = await createDraft(other.id, undefined, "otro-encargo");
  const otherFields = await (await fetch(apiBase + "/handoffs/" + encodeURIComponent(otherDraft.id) + "/fields", { headers: { Cookie: cookie } })).json();
  const otherPayload = await selectAndPreview(otherDraft, other.id, ["name", "instructions", "list", "day", "location", "contacts"]);
  assert.equal(otherPayload.name, "Recoger paquete de prueba");
  assert.equal(otherPayload.instructions, "Preguntar por el pedido sintético");
  assert.deepEqual(otherPayload.list, ["Sobre de prueba"]);
  assert.ok(otherFields.find((card) => card.id === other.id).fields.some((field) => field.path === "name"));
}

async function verifyPersonHandoff(cookie, olderCardId) {
  const emails = ["salud-" + randomUUID() + "@example.invalid", "rutina-" + randomUUID() + "@example.invalid"];
  syntheticEmails.push(...emails);
  const created = await fetch(apiBase + "/handoffs", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      cardIds: [olderCardId], startLocal: "2027-03-10T09:00", endLocal: "2027-03-10T18:00", timeZone: "Europe/Madrid", note: "Relevo sintético de persona",
      recipients: [{ name: "Destinataria Salud", email: emails[0] }, { name: "Destinataria Rutina", email: emails[1] }]
    })
  });
  assert.equal(created.status, 201, await created.clone().text());
  const draft = await created.json();
  const fieldsResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/fields`, { headers: { Cookie: cookie } });
  assert.equal(fieldsResponse.status, 200);
  const fieldCard = (await fieldsResponse.json()).find((card) => card.id === olderCardId);
  assert.ok(fieldCard);
  assert.ok(fieldCard.fields.some((field) => field.path === "profile.health"));
  assert.ok(fieldCard.fields.some((field) => field.path === "profile.functioning.mobility"));
  assert.ok(fieldCard.fields.some((field) => field.path === "profile.functioning.vision"));
  assert.equal(fieldCard.fields.some((field) => field.path === "profile.functioning.hearing"), false);

  const invalidSelection = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/selections`, {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: draft.revision, selections: [
      { recipientId: draft.recipients[0].id, cards: [{ cardId: olderCardId, fields: ["feeding.food"] }] },
      { recipientId: draft.recipients[1].id, cards: [{ cardId: olderCardId, fields: ["name"] }] }
    ] })
  });
  assert.equal(invalidSelection.status, 400);

  const selections = [
    { recipientId: draft.recipients[0].id, cards: [{ cardId: olderCardId, fields: ["name", "profile.health", "profile.functioning.mobility", "profile.functioning.vision", "profile.routines", "profile.supports", "profile.contact"] }] },
    { recipientId: draft.recipients[1].id, cards: [{ cardId: olderCardId, fields: ["name", "profile.functioning.mobility", "profile.functioning.vision", "profile.routines", "profile.supports", "profile.contact"] }] }
  ];
  const saved = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/selections`, {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: draft.revision, selections })
  });
  assert.equal(saved.status, 200, await saved.clone().text());
  const updatedDraft = await saved.json();
  const previews = [];
  for (const recipient of draft.recipients) {
    const response = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/preview`, {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: updatedDraft.revision, recipientId: recipient.id })
    });
    assert.equal(response.status, 201, await response.clone().text());
    previews.push(await response.json());
  }
  const withHealth = previews[0].during.cards[0].payload.profile;
  const withoutHealth = previews[1].during.cards[0].payload.profile;
  assert.equal(withHealth.health.allergies, "Polen sintético");
  assert.equal(withHealth.functioning.mobility.meaning, "Necesita apoyo en determinados desplazamientos habituales.");
  assert.equal(withHealth.functioning.vision.meaning, "No lo sé / no evaluado");
  assert.equal(withHealth.functioning.hearing, undefined);
  assert.equal(withoutHealth.health, undefined);
  assert.equal(withoutHealth.functioning.mobility.meaning, "Necesita apoyo en determinados desplazamientos habituales.");
  assert.equal(withoutHealth.functioning.hearing, undefined);
  assert.equal(withHealth.contact.name, "Contacto Ejemplo");
}

async function verifyPersonNonApplicable(cookie, olderCardId) {
  const currentResponse = await fetch(apiBase + "/cards/" + encodeURIComponent(olderCardId), { headers: { Cookie: cookie } });
  assert.equal(currentResponse.status, 200);
  const current = await currentResponse.json();
  const updatedPayload = {
    ...current.payload,
    profile: { ...current.payload.profile, functioning: {
      ...current.payload.profile.functioning,
      hearing: { level: "not_applicable", note: "" }
    } }
  };
  const updatedResponse = await fetch(apiBase + "/cards/" + encodeURIComponent(olderCardId), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: current.revision, payload: updatedPayload })
  });
  assert.equal(updatedResponse.status, 200, await updatedResponse.clone().text());
  const updated = await updatedResponse.json();
  assert.equal(updated.payload.profile.functioning.hearing.meaning, "No aplica");
  const missingResponse = await fetch(apiBase + "/cards/" + encodeURIComponent(olderCardId), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: updated.revision, payload: { ...updated.payload, profile: { ...updated.payload.profile, functioning: {
      ...updated.payload.profile.functioning, hearing: { level: null, note: "" }
    } } } })
  });
  assert.equal(missingResponse.status, 200, await missingResponse.clone().text());
  const missing = await missingResponse.json();
  assert.equal(missing.payload.profile.functioning.hearing.level, null);
  assert.equal(missing.payload.profile.functioning.hearing.meaning, "");
}

async function verifyCardArchiveAndDeletion(cookie, otherCookie) {
  async function createDog(name) {
    const response = await fetch(apiBase + "/cards", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ subtype: "dog", payload: { name, feeding: [], walks: [], veterinarians: {} } })
    });
    assert.equal(response.status, 201, await response.clone().text());
    return response.json();
  }
  const erased = await createDog("Ficha que se eliminará");
  const retained = await createDog("Ficha que debe continuar disponible");
  const photoBytes = await sharp({ create: { width: 8, height: 6, channels: 3, background: { r: 40, g: 120, b: 90 } } }).png().toBuffer();
  const photoForm = new FormData();
  photoForm.append("photo", new Blob([photoBytes], { type: "image/png" }), "synthetic.png");
  const photoResponse = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}/photo`, { method: "POST", headers: { Cookie: cookie }, body: photoForm });
  assert.equal(photoResponse.status, 201, await photoResponse.clone().text());
  const photo = await photoResponse.json();
  photoIdsForCleanup.add(photo.id);
  const encryptedPhotoPath = resolve(photoDirectory, photo.id + ".enc");
  await readFile(encryptedPhotoPath);

  const recipientEmail = "borrado-" + randomUUID() + "@example.invalid";
  const optOutEmail = "sin-recordatorio-" + randomUUID() + "@example.invalid";
  syntheticEmails.push(recipientEmail, optOutEmail);
  const draftResponse = await fetch(apiBase + "/handoffs", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      cardIds: [erased.id, retained.id], startLocal: "2026-12-05T10:00", endLocal: "2026-12-06T10:00", timeZone: "Europe/Madrid",
      note: "Relevo sintético para comprobar el borrado", recipients: [
        { name: "Persona de prueba", email: recipientEmail }, { name: "Persona sin recordatorio", email: optOutEmail }
      ]
    })
  });
  assert.equal(draftResponse.status, 201, await draftResponse.clone().text());
  const draft = await draftResponse.json();
  const draftSummary = await fetch(apiBase + "/handoffs/summary", { headers: { Cookie: cookie } });
  assert.equal(draftSummary.status, 200);
  assert.ok((await draftSummary.json()).some((item) => item.id === draft.id && item.state === "draft"));
  const saveSelections = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/selections`, {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: draft.revision, selections: draft.recipients.map((recipient) => ({ recipientId: recipient.id, cards: [erased, retained].map((card) => ({ cardId: card.id, fields: ["name"] })) })) })
  });
  assert.equal(saveSelections.status, 200, await saveSelections.clone().text());
  const selected = await saveSelections.json();
  for (const recipient of draft.recipients) {
    const preview = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/preview`, {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: selected.revision, recipientId: recipient.id })
    });
    assert.equal(preview.status, 201, await preview.clone().text());
  }
  const publish = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/publish`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie, "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ revision: selected.revision })
  });
  assert.equal(publish.status, 201, await publish.clone().text());
  const publishedInvitations = (await publish.json()).invitations;
  const handoffPdf = await fetch(apiBase + `/exports/handoffs/${encodeURIComponent(draft.id)}.pdf`, { headers: { Cookie: cookie } });
  assert.equal(handoffPdf.status, 200, await handoffPdf.clone().text());
  assert.equal(handoffPdf.headers.get("content-type"), "application/pdf");
  assert.match(Buffer.from(await handoffPdf.arrayBuffer()).toString("ascii", 0, 4), /^%PDF/);
  assert.equal((await fetch(apiBase + `/exports/handoffs/${encodeURIComponent(draft.id)}.pdf`, { headers: { Cookie: otherCookie } })).status, 404);
  const invitation = publishedInvitations[0];
  const optOutInvitation = publishedInvitations[1];
  const upcomingSummary = await fetch(apiBase + "/handoffs/summary", { headers: { Cookie: cookie } }).then((response) => response.json());
  const upcoming = upcomingSummary.find((item) => item.id === draft.id);
  assert.equal(upcoming.state, "upcoming");
  assert.equal(upcoming.cardCount, 2);
  assert.equal(upcoming.recipientCount, 2);
  assert.equal(upcoming.pendingReceipts, 2);
  const token = getInvitationLinkToken(invitation.url);
  const challengeResponse = await requestInvitationChallenge(token);
  assert.equal(challengeResponse.status, 202);
  const challenge = await challengeResponse.json();
  const code = await getLatestCode(recipientEmail, "Código para verificar una invitación");
  const verified = await verifyInvitationCode(token, challenge.challengeId, code);
  assert.equal(verified.status, 204);
  const recipientCookie = verified.headers.get("set-cookie")?.split(";")[0];
  assert.match(recipientCookie ?? "", /^pasa_invitacion=/);
  const firstViewResponse = await invitationRequest("/invitation/view", "GET", recipientCookie);
  assert.equal(firstViewResponse.status, 200);
  const firstView = await firstViewResponse.json();
  assert.equal(firstView.cards.length, 2);
  assert.deepEqual(firstView.reminder, { enabled: false, sentAt: null });
  const optInReminder = await invitationRequest("/invitation/reminder", "PUT", recipientCookie, { enabled: true });
  assert.equal(optInReminder.status, 200, await optInReminder.clone().text());
  assert.equal((await optInReminder.json()).enabled, true);
  const optOutToken = getInvitationLinkToken(optOutInvitation.url);
  const optOutChallenge = await requestInvitationChallenge(optOutToken);
  assert.equal(optOutChallenge.status, 202);
  const optOutChallengeBody = await optOutChallenge.json();
  const optOutCode = await getLatestCode(optOutEmail, "Código para verificar una invitación");
  const optOutVerification = await verifyInvitationCode(optOutToken, optOutChallengeBody.challengeId, optOutCode);
  assert.equal(optOutVerification.status, 204);
  const optOutCookie = optOutVerification.headers.get("set-cookie")?.split(";")[0];
  assert.equal((await invitationRequest("/invitation/reminder", "PUT", optOutCookie, { enabled: true })).status, 200);
  assert.equal((await invitationRequest("/invitation/reminder", "PUT", optOutCookie, { enabled: false })).status, 200);
  const optedOutRow = await pool.query("SELECT enabled FROM invitation_reminders WHERE invitation_id = $1", [optOutInvitation.id]);
  assert.equal(optedOutRow.rows[0].enabled, false);
  await pool.query("UPDATE handoffs SET starts_at = clock_timestamp() - interval '1 second' WHERE id = $1", [draft.id]);
  const activeSummary = await fetch(apiBase + "/handoffs/summary", { headers: { Cookie: cookie } }).then((response) => response.json());
  assert.equal(activeSummary.find((item) => item.id === draft.id).state, "active");
  const reminderMessage = await getLatestMessage(recipientEmail, "Tu relevo empieza ahora", 30000);
  assert.ok(reminderMessage.Text.includes(invitation.url));
  assert.equal(reminderMessage.Text.includes("Ficha que debe continuar disponible"), false);
  assert.equal(reminderMessage.Text.includes("Ficha que se eliminará"), false);
  const reminderRow = await pool.query("SELECT sent_at FROM invitation_reminders WHERE invitation_id = $1", [invitation.id]);
  assert.equal(reminderRow.rows[0].sent_at instanceof Date, true);

  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}/archive`, { method: "POST", headers: { Cookie: cookie } })).status, 201);
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, { headers: { Cookie: cookie } })).status, 404);
  const archivedList = await fetch(apiBase + "/cards?includeArchived=true", { headers: { Cookie: cookie } });
  assert.equal(archivedList.status, 200);
  assert.ok((await archivedList.json()).some((card) => card.id === erased.id && card.archivedAt));
  assert.equal((await invitationRequest("/invitation/view", "GET", recipientCookie)).status, 200);
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}/restore`, { method: "POST", headers: { Cookie: cookie } })).status, 201);
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, { headers: { Cookie: cookie } })).status, 200);

  const impactResponse = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}/deletion-impact`, { headers: { Cookie: cookie } });
  assert.equal(impactResponse.status, 200, await impactResponse.clone().text());
  const impact = await impactResponse.json();
  assert.equal(impact.handoffs, 1);
  assert.equal(impact.activeInvitations, 2);
  assert.equal(impact.hasPhoto, true);
  const changed = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, { headers: { Cookie: cookie } }).then((response) => response.json());
  const revisionUpdate = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: changed.revision, payload: { ...changed.payload, name: "Ficha corregida antes de borrar" } })
  });
  assert.equal(revisionUpdate.status, 200);
  const staleDelete = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, {
    method: "DELETE", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: impact.revision, impactToken: impact.impactToken })
  });
  assert.equal(staleDelete.status, 409);
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, { headers: { Cookie: cookie } })).status, 200);

  const freshImpact = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}/deletion-impact`, { headers: { Cookie: cookie } }).then((response) => response.json());
  const deletion = await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, {
    method: "DELETE", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: freshImpact.revision, impactToken: freshImpact.impactToken })
  });
  assert.equal(deletion.status, 200, await deletion.clone().text());
  assert.equal((await fetch(apiBase + `/cards/${encodeURIComponent(erased.id)}`, { headers: { Cookie: cookie } })).status, 404);
  const afterFirstDeletion = await invitationRequest("/invitation/view", "GET", recipientCookie);
  assert.equal(afterFirstDeletion.status, 200, await afterFirstDeletion.clone().text());
  const preservedView = await afterFirstDeletion.json();
  assert.equal(preservedView.cards.length, 1);
  assert.equal(preservedView.cards[0].id, retained.id);
  assert.equal(preservedView.cards[0].payload.name, "Ficha que debe continuar disponible");
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM photos WHERE id = $1", [photo.id])).rows[0].count, 0);
  await assert.rejects(readFile(encryptedPhotoPath), { code: "ENOENT" });

  const retainedImpact = await fetch(apiBase + `/cards/${encodeURIComponent(retained.id)}/deletion-impact`, { headers: { Cookie: cookie } }).then((response) => response.json());
  assert.equal(retainedImpact.handoffs, 1);
  const finalDeletion = await fetch(apiBase + `/cards/${encodeURIComponent(retained.id)}`, {
    method: "DELETE", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: retainedImpact.revision, impactToken: retainedImpact.impactToken })
  });
  assert.equal(finalDeletion.status, 200, await finalDeletion.clone().text());
  assert.equal((await invitationRequest("/invitation/view", "GET", recipientCookie)).status, 401);
  const deletedInvitationRows = await pool.query("SELECT count(*)::int AS count FROM invitation_versions WHERE invitation_id = $1", [invitation.id]);
  assert.equal(deletedInvitationRows.rows[0].count, 0);
  const accountExport = await fetch(apiBase + "/exports/account.json", { headers: { Cookie: cookie } });
  assert.equal(accountExport.status, 200);
  const exportedAccount = await accountExport.json();
  assert.equal(exportedAccount.cards.some((card) => card.id === erased.id || card.id === retained.id), false);
  assert.equal(exportedAccount.handoffs.some((handoff) => handoff.cardIds.includes(erased.id) || handoff.cardIds.includes(retained.id)), false);
}

async function verifyHandoffs(cookie, cardId, otherCookie, photoId) {
  const inviteEmails = ["ana-" + randomUUID() + "@example.invalid", "luis-" + randomUUID() + "@example.invalid"];
  syntheticEmails.push(...inviteEmails);
  const handoffInput = {
    cardIds: [cardId],
    startLocal: "2027-01-15T16:00",
    endLocal: "2027-01-17T11:00",
    timeZone: "Europe/Madrid",
    note: "Nota privada sintética de este relevo",
    recurrence: { rule: { frequency: "weekly" }, untilDate: "2027-01-29" },
    recipients: [
      { name: "Ana Ejemplo", email: inviteEmails[0] },
      { name: "Luis Ejemplo", email: inviteEmails[1] }
    ]
  };
  const invalidInterval = await fetch(apiBase + "/handoffs", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ ...handoffInput, endLocal: handoffInput.startLocal })
  });
  assert.equal(invalidInterval.status, 400);

  for (const invalidStart of ["2027-03-28T02:30", "2027-10-31T02:30"]) {
    const invalidClock = await fetch(apiBase + "/handoffs", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ ...handoffInput, startLocal: invalidStart })
    });
    assert.equal(invalidClock.status, 400);
  }

  const created = await fetch(apiBase + "/handoffs", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(handoffInput)
  });
  assert.equal(created.status, 201);
  const draft = await created.json();
  assert.equal(draft.timeZone, "Europe/Madrid");
  assert.equal(draft.revision, 1);
  assert.equal(draft.note, handoffInput.note);
  assert.deepEqual(draft.cardIds, [cardId]);
  assert.deepEqual(draft.recipients.map(({ name, email }) => ({ name, email })), handoffInput.recipients);

  const resumed = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id), { headers: { Cookie: cookie } });
  assert.equal(resumed.status, 200);
  assert.equal((await resumed.json()).note, handoffInput.note);
  const listed = await fetch(apiBase + "/handoffs", { headers: { Cookie: cookie } });
  assert.equal(listed.status, 200);
  assert.ok((await listed.json()).some((item) => item.id === draft.id));

  const changedInput = { ...handoffInput, note: "Nota privada actualizada" };
  const updated = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ ...changedInput, revision: draft.revision })
  });
  assert.equal(updated.status, 200);
  const current = await updated.json();
  assert.equal(current.revision, 2);
  assert.equal(current.note, changedInput.note);
  assert.deepEqual(current.recipients.map(({ id }) => id), draft.recipients.map(({ id }) => id));

  const stale = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ ...handoffInput, revision: draft.revision })
  });
  assert.equal(stale.status, 409);
  const privateRows = await pool.query(
    `SELECT h.note_ciphertext, r.name_ciphertext, r.email_ciphertext
     FROM handoffs h JOIN handoff_recipients r ON r.handoff_id = h.id WHERE h.id = $1`,
    [draft.id]
  );
  assert.equal(privateRows.rowCount, 2);
  assert.equal(privateRows.rows.some((row) => row.note_ciphertext.includes("Nota privada")), false);
  assert.equal(privateRows.rows.some((row) => row.name_ciphertext.includes("Ana Ejemplo") || row.email_ciphertext.includes(inviteEmails[0])), false);
  const unchangedCard = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: cookie } });
  assert.equal(unchangedCard.status, 200);
  assert.equal((await unchangedCard.json()).payload.name, "Lilo");
  assert.equal((await fetch(apiBase + "/handoffs")).status, 401);
  assert.equal((await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id), { headers: { Cookie: otherCookie } })).status, 404);

  const fieldsResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/fields", { headers: { Cookie: cookie } });
  assert.equal(fieldsResponse.status, 200);
  const cardBeforeFields = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: cookie } }).then((response) => response.json());
  assert.equal(cardBeforeFields.payload.care.allergies, "Polen sintético");
  const fieldCards = await fieldsResponse.json();
  const availableFields = fieldCards[0].fields;
  assert.ok(availableFields.some((field) => field.path === "species"));
  assert.ok(availableFields.some((field) => field.path === "behavior.habits"));
  assert.ok(availableFields.some((field) => field.path === "things"));
  assert.ok(availableFields.some((field) => field.path === "care.allergies"), JSON.stringify({ subtype: fieldCards[0].subtype, fields: availableFields.map((field) => field.path) }));
  assert.ok(availableFields.some((field) => field.path === "care.instructions"));
  assert.ok(availableFields.some((field) => field.path === "care.medications"));
  assert.ok(availableFields.some((field) => field.path === "care.emergency"));
  assert.ok(availableFields.some((field) => field.path === "access.code" && field.protectedUntilStart));
  assert.ok(availableFields.some((field) => field.path === "feeding.quantity" && !field.protectedUntilStart));

  const selections = [
    { recipientId: draft.recipients[0].id, cards: [{ cardId, fields: ["name", "photo", "species", "breed", "behavior.habits", "things", "care.allergies", "care.instructions", "care.medications", "care.emergency", "feeding.quantity", "feeding.unit", "feeding.time", "access.code", "access.keyLocation", "veterinarians.trusted.name", "veterinarians.trusted.phone"], importantFields: ["veterinarians.trusted.phone"] }] },
    { recipientId: draft.recipients[1].id, cards: [{ cardId, fields: ["name", "feeding.quantity", "feeding.time"], importantFields: [] }] }
  ];
  const saveSelections = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/selections", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: current.revision, selections })
  });
  assert.equal(saveSelections.status, 200);
  const selectedDraft = await saveSelections.json();
  assert.equal(selectedDraft.revision, 3);
  assert.deepEqual(selectedDraft.selections, selections);

  const previews = [];
  for (const recipient of draft.recipients) {
    const previewResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: selectedDraft.revision, recipientId: recipient.id })
    });
    assert.equal(previewResponse.status, 201);
    previews.push(await previewResponse.json());
  }

  const before = previews[0].before.cards[0];
  const during = previews[0].during.cards[0];
  assert.equal(before.payload.name, "Lilo");
  assert.equal(before.payload.photo.id, photoId);
  assert.deepEqual(before.payload.feeding.map((meal) => [meal.quantity, meal.unit, meal.time]), [[80, "g", "08:00"], [120, "g", "19:30"]]);
  assert.equal(JSON.stringify(before).includes("CODIGO-SINTETICO-123"), false);
  assert.equal(JSON.stringify(before).includes("Buzón ficticio de pruebas"), false);
  assert.ok(before.withheld.some((field) => field.path === "access.code" && field.availableAt === new Date(draft.startsAt).toISOString()));
  assert.equal(during.payload.access.code, "CODIGO-SINTETICO-123");
  assert.equal(during.payload.access.keyLocation, "Buzón ficticio de pruebas");
  assert.equal(JSON.stringify(during).includes("ALARMA-SINTETICA-987"), false);
  assert.equal(JSON.stringify(previews[1].during).includes("CODIGO-SINTETICO-123"), false);
  assert.equal(JSON.stringify(previews[1].during).includes("Buzón ficticio de pruebas"), false);
  assert.deepEqual(Object.keys(previews[0].before.cards[0].payload).sort(), ["behavior", "breed", "care", "feeding", "name", "photo", "species", "things", "veterinarians"]);
  assert.equal(previews[1].before.cards[0].payload.photo, undefined);

  const snapshotRows = await pool.query(
    `SELECT p.snapshot_ciphertext, s.selected_fields
     FROM handoff_previews p
     JOIN handoff_recipient_selections s ON s.recipient_id = p.recipient_id
     WHERE p.handoff_id = $1`, [draft.id]
  );
  assert.equal(snapshotRows.rowCount, 2);
  assert.equal(snapshotRows.rows.some((row) => row.snapshot_ciphertext.includes("CODIGO-SINTETICO-123")), false);
  assert.equal(snapshotRows.rows.find((row) => row.selected_fields.includes("access.code")) !== undefined, true);

  const refreshedBase = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: cookie } });
  const baseCard = await refreshedBase.json();
  const changedBase = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: baseCard.revision, payload: { ...baseCard.payload, name: "Lilo actualizada" } })
  });
  assert.equal(changedBase.status, 200);
  const frozenPreview = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/previews/" + encodeURIComponent(draft.recipients[0].id), { headers: { Cookie: cookie } });
  assert.equal(frozenPreview.status, 200);
  const frozen = await frozenPreview.json();
  assert.equal(frozen.during.cards[0].payload.name, "Lilo");
  assert.equal(frozen.stale, true);
  assert.equal((await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/fields", { headers: { Cookie: otherCookie } })).status, 404);
  assert.equal((await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/previews/" + encodeURIComponent(draft.recipients[0].id), { headers: { Cookie: otherCookie } })).status, 404);

  const unchangedSelections = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/selections", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ revision: selectedDraft.revision, selections })
  });
  assert.equal(unchangedSelections.status, 200);
  assert.equal((await unchangedSelections.json()).revision, selectedDraft.revision);
  for (const recipient of draft.recipients) {
    const previewResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ revision: selectedDraft.revision, recipientId: recipient.id })
    });
    assert.equal(previewResponse.status, 201);
  }

  const prematurePublish = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/publish`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie, "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ revision: selectedDraft.revision })
  });
  assert.equal(prematurePublish.status, 409);
  assert.equal((await prematurePublish.json()).code, "SERIES_NOT_PREPARED");
  const seriesResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/repetitions`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({})
  });
  assert.equal(seriesResponse.status, 201);
  const series = await seriesResponse.json();
  assert.equal(series.occurrences.length, 3);
  assert.deepEqual(series.occurrences.map((item) => item.date), ["2027-01-15", "2027-01-22", "2027-01-29"]);
  assert.ok(series.occurrences.every((item) => item.status === "draft"));
  assert.equal((await fetch(apiBase + `/handoffs/${encodeURIComponent(series.occurrences[1].id)}/repetitions`, { headers: { Cookie: otherCookie } })).status, 404);
  const childResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(series.occurrences[1].id)}`, { headers: { Cookie: cookie } });
  assert.equal(childResponse.status, 200);
  const childDraft = await childResponse.json();
  assert.equal(childDraft.recipients.length, 2);
  assert.notEqual(childDraft.recipients[0].id, draft.recipients[0].id);
  assert.deepEqual(childDraft.selections[0].cards, selectedDraft.selections[0].cards);
  const childPreview = await fetch(apiBase + `/handoffs/${encodeURIComponent(childDraft.id)}/previews/${encodeURIComponent(childDraft.recipients[0].id)}`, { headers: { Cookie: cookie } });
  assert.equal(childPreview.status, 200);
  assert.equal((await childPreview.json()).during.startsAt, "2027-01-22T15:00:00.000Z");

  const changedOccurrence = await fetch(apiBase + `/handoffs/${encodeURIComponent(childDraft.id)}`, {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      cardIds: childDraft.cardIds, startLocal: "2027-01-22T16:00", endLocal: "2027-01-24T11:00",
      timeZone: childDraft.timeZone, note: "Nota aislada de la segunda ocurrencia", recipients: childDraft.recipients,
      exchange: childDraft.exchange, assetDetails: childDraft.assetDetails, recurrence: childDraft.recurrence,
      revision: childDraft.revision
    })
  });
  assert.equal(changedOccurrence.status, 200);
  assert.equal((await changedOccurrence.json()).note, "Nota aislada de la segunda ocurrencia");
  const unchangedFirstOccurrence = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}`, { headers: { Cookie: cookie } });
  assert.equal((await unchangedFirstOccurrence.json()).note, changedInput.note);
  const applyFutureResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/repetitions/apply-future`, {
    method: "POST", headers: { Cookie: cookie }
  });
  const applyFutureBody = await applyFutureResponse.json();
  assert.equal(applyFutureResponse.status, 201, JSON.stringify(applyFutureBody));
  assert.equal(applyFutureBody.updated, 2);
  const refreshedChild = await fetch(apiBase + `/handoffs/${encodeURIComponent(childDraft.id)}`, { headers: { Cookie: cookie } });
  assert.equal((await refreshedChild.json()).note, changedInput.note);
  const lastOccurrence = series.occurrences[2];
  const lastDraftResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(lastOccurrence.id)}`, { headers: { Cookie: cookie } });
  assert.equal(lastDraftResponse.status, 200);
  const lastDraft = await lastDraftResponse.json();
  const publishLastResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(lastDraft.id)}/publish`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie, "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ revision: lastDraft.revision })
  });
  const publishLastBody = await publishLastResponse.json();
  assert.equal(publishLastResponse.status, 201, JSON.stringify(publishLastBody));
  const blockedFutureUpdate = await fetch(apiBase + `/handoffs/${encodeURIComponent(childDraft.id)}/repetitions/apply-future`, {
    method: "POST", headers: { Cookie: cookie }
  });
  assert.equal(blockedFutureUpdate.status, 409);
  assert.equal((await blockedFutureUpdate.json()).code, "PUBLISHED_FUTURE_OCCURRENCE");
  const unchangedAfterConflict = await fetch(apiBase + `/handoffs/${encodeURIComponent(childDraft.id)}`, { headers: { Cookie: cookie } });
  assert.equal((await unchangedAfterConflict.json()).note, changedInput.note);

  const idempotencyKey = randomUUID();
  const publishPath = "/handoffs/" + encodeURIComponent(draft.id) + "/publish";
  const publishHeaders = { "Content-Type": "application/json", Cookie: cookie, "Idempotency-Key": idempotencyKey };
  const published = await fetch(apiBase + publishPath, {
    method: "POST",
    headers: publishHeaders,
    body: JSON.stringify({ revision: selectedDraft.revision })
  });
  assert.equal(published.status, 201);
  const publication = await published.json();
  assert.equal(publication.invitations.length, 2);
  assert.deepEqual(publication.invitations.map((invite) => invite.delivery.status), ["sent", "sent"]);
  const recoveredPublication = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/publication", { headers: { Cookie: cookie } });
  assert.equal(recoveredPublication.status, 200);
  assert.deepEqual((await recoveredPublication.json()).invitations.map(({ id, url }) => ({ id, url })), publication.invitations.map(({ id, url }) => ({ id, url })));
  assert.equal((await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/publication", { headers: { Cookie: otherCookie } })).status, 404);
  const invitationRows = await pool.query(
    `SELECT i.id, i.recipient_id, i.token_hash, i.token_ciphertext,
            v.snapshot_ciphertext, o.status AS delivery_status
     FROM invitations i JOIN invitation_versions v ON v.invitation_id = i.id AND v.version = i.version
     JOIN invitation_outbox o ON o.invitation_id = i.id AND o.version = i.version
     WHERE i.handoff_id = $1 ORDER BY i.created_at, i.id`,
    [draft.id]
  );
  assert.equal(invitationRows.rowCount, 2);
  assert.ok(invitationRows.rows.every((row) => row.delivery_status === "sent"));
  assert.ok(invitationRows.rows.every((row) => !row.snapshot_ciphertext.includes("Lilo") && !row.snapshot_ciphertext.includes("CODIGO-SINTETICO-123")));

  for (const [index, invite] of publication.invitations.entries()) {
    const recipient = draft.recipients[index];
    const email = inviteEmails[index];
    assert.equal(invite.recipientId, recipient.id);
    assert.equal(invite.recipientEmail, email);
    const token = getInvitationLinkToken(invite.url);
    const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
    const stored = invitationRows.rows.find((row) => row.token_hash.trim() === tokenHash);
    assert.ok(stored);
    assert.equal(stored.recipient_id, recipient.id);
    assert.equal(stored.token_ciphertext.includes(token), false);
    const message = await getLatestMessage(email);
    assert.ok(message.To.some((item) => item.Address.toLowerCase() === email));
    assert.ok(message.Text.includes(invite.url));
    assert.equal(message.Text.includes("Lilo"), false);
    assert.equal(message.Text.includes("Nota privada"), false);
    assert.equal(message.Text.includes("CODIGO-SINTETICO-123"), false);
  }

  const messagesAfterPublish = await mailboxMessageCount();
  const repeatedPublish = await fetch(apiBase + publishPath, {
    method: "POST",
    headers: publishHeaders,
    body: JSON.stringify({ revision: selectedDraft.revision })
  });
  assert.equal(repeatedPublish.status, 201);
  const repeatedPublication = await repeatedPublish.json();
  assert.deepEqual(repeatedPublication.invitations.map(({ id, url }) => ({ id, url })), publication.invitations.map(({ id, url }) => ({ id, url })));
  assert.equal((await mailboxMessageCount()), messagesAfterPublish);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM invitation_versions WHERE invitation_id IN (SELECT id FROM invitations WHERE handoff_id = $1)", [draft.id])).rows[0].count, 2);
  assert.equal((await fetch(apiBase + publishPath, {
    method: "POST", headers: { ...publishHeaders, "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ revision: selectedDraft.revision })
  })).status, 409);
  assert.equal((await fetch(apiBase + publishPath, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: otherCookie, "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ revision: selectedDraft.revision })
  })).status, 404);

  const extensionBefore = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/extend`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ endLocal: "2027-01-17T11:00" })
  });
  assert.equal(extensionBefore.status, 400, "No se permite acortar un relevo al ampliarlo.");
  const extensionResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(draft.id)}/extend`, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ endLocal: "2027-01-18T11:00" })
  });
  assert.equal(extensionResponse.status, 201);
  assert.equal((await extensionResponse.json()).endsAt, "2027-01-18T10:00:00.000Z");
  await pool.query(
    "UPDATE invitation_outbox SET status = 'failed', attempts = 1, available_at = now() + interval '1 hour' WHERE invitation_id = $1",
    [publication.invitations[0].id]
  );
  const retryAfterFailure = await fetch(apiBase + publishPath, {
    method: "POST", headers: publishHeaders, body: JSON.stringify({ revision: selectedDraft.revision })
  });
  assert.equal(retryAfterFailure.status, 201);
  const retriedPublication = await retryAfterFailure.json();
  assert.equal(retriedPublication.invitations[0].id, publication.invitations[0].id);
  assert.equal(retriedPublication.invitations[0].url, publication.invitations[0].url);
  assert.equal(retriedPublication.invitations[0].delivery.status, "sent");
  assert.ok((await getLatestMessage(inviteEmails[0])).Text.includes(publication.invitations[0].url));

  await verifyInvitationAccess(publication.invitations, inviteEmails, cookie, draft.id, cardId, photoId);

  for (const method of ["PATCH", "PUT", "POST"]) {
    const preflight = await fetch(apiBase + "/handoffs", {
      method: "OPTIONS",
      headers: {
        Origin: process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000",
        "Access-Control-Request-Method": method,
        "Access-Control-Request-Headers": method === "POST" ? "content-type,idempotency-key" : "content-type"
      }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
    assert.match(preflight.headers.get("access-control-allow-methods") ?? "", new RegExp(`\\b${method}\\b`));
    if (method === "POST") assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /idempotency-key/i);
  }
}

async function verifyInvitationAccess(invitations, emails, ownerCookie, handoffId, cardId, photoId) {
  const [first, second] = invitations;
  const firstToken = getInvitationLinkToken(first.url);
  const secondToken = getInvitationLinkToken(second.url);
  const generic = "Si el enlace es válido, enviaremos un código al buzón asociado. Revisa también la carpeta de correo no deseado.";
  const invalidLink = await requestInvitationChallenge(randomBytes(32).toString("base64url"));
  assert.equal(invalidLink.status, 202);
  assert.equal((await invalidLink.json()).message, generic);

  const challengeResponse = await requestInvitationChallenge(firstToken, emails[1]);
  assert.equal(challengeResponse.status, 202);
  const challenge = await challengeResponse.json();
  assert.deepEqual(Object.keys(challenge).sort(), ["challengeId", "message"]);
  assert.equal(JSON.stringify(challenge).includes(firstToken), false);
  assert.equal(challenge.message, generic);
  const firstCode = await getLatestCode(emails[0], "Código para verificar una invitación");
  const firstMail = await getLatestMessage(emails[0], "Código para verificar una invitación");
  assert.ok(firstMail.To.some((recipient) => recipient.Address?.toLowerCase() === emails[0]));
  assert.equal(firstMail.To.some((recipient) => recipient.Address?.toLowerCase() === emails[1]), false);
  assert.ok(firstMail.Text.includes(firstCode));
  assert.equal(firstMail.Text.includes("Lilo"), false);
  assert.equal(firstMail.Text.includes("Nota privada"), false);
  const storedChallenge = await pool.query("SELECT code_digest FROM invitation_challenges WHERE id = $1", [challenge.challengeId]);
  assert.equal(storedChallenge.rowCount, 1);
  assert.notEqual(storedChallenge.rows[0].code_digest.trim(), firstCode);
  assert.equal((await requestInvitationChallenge(firstToken)).status, 429);
  await pool.query("UPDATE invitation_challenges SET expires_at = now() - interval '1 second' WHERE id = $1", [challenge.challengeId]);
  assert.equal((await verifyInvitationCode(firstToken, challenge.challengeId, firstCode)).status, 400);

  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE id = $1", [challenge.challengeId]);
  const resendResponse = await requestInvitationChallenge(firstToken);
  assert.equal(resendResponse.status, 202);
  const resend = await resendResponse.json();
  assert.notEqual(resend.challengeId, challenge.challengeId);
  const resendCode = await getLatestCode(emails[0], "Código para verificar una invitación");
  assert.equal((await verifyInvitationCode(firstToken, challenge.challengeId, firstCode)).status, 400);
  const wrongCode = resendCode === "00000000" ? "00000001" : "00000000";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal((await verifyInvitationCode(firstToken, resend.challengeId, wrongCode)).status, 400);
  }
  assert.equal((await verifyInvitationCode(firstToken, resend.challengeId, resendCode)).status, 400);

  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE id = $1", [resend.challengeId]);
  const browserOneChallengeResponse = await requestInvitationChallenge(firstToken);
  assert.equal(browserOneChallengeResponse.status, 202);
  const browserOneChallenge = await browserOneChallengeResponse.json();
  const browserOneCode = await getLatestCode(emails[0], "Código para verificar una invitación");
  const browserOneVerification = await verifyInvitationCode(firstToken, browserOneChallenge.challengeId, browserOneCode);
  assert.equal(browserOneVerification.status, 204);
  assert.equal((await verifyInvitationCode(firstToken, browserOneChallenge.challengeId, browserOneCode)).status, 400);
  const browserOneCookie = browserOneVerification.headers.get("set-cookie")?.split(";")[0];
  assert.match(browserOneCookie ?? "", /^pasa_invitacion=/);
  assert.match(browserOneVerification.headers.get("set-cookie") ?? "", /HttpOnly/i);
  assert.match(browserOneVerification.headers.get("set-cookie") ?? "", /SameSite=Lax/i);
  const browserOneToken = decodeURIComponent(browserOneCookie.slice("pasa_invitacion=".length));
  const browserOneSession = await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserOneCookie } });
  assert.equal(browserOneSession.status, 200);
  assert.equal((await browserOneSession.json()).invitationId, first.id);
  assert.equal((await fetch(apiBase + "/invitation/session")).status, 401);
  assert.equal((await verifyInvitationCode(secondToken, browserOneChallenge.challengeId, browserOneCode)).status, 400);

  const firstViewResponse = await invitationRequest("/invitation/view", "GET", browserOneCookie);
  assert.equal(firstViewResponse.status, 200, await firstViewResponse.clone().text());
  const firstView = await firstViewResponse.json();
  assert.equal(firstView.version, 1);
  assert.equal(firstView.moment, "before_start");
  assert.equal(firstView.receipt.status, "pending");
  assert.equal(firstView.cards[0].payload.name, "Lilo actualizada");
  assert.equal(firstView.cards[0].payload.species, "Perro");
  assert.equal(firstView.cards[0].payload.breed, "Raza sintética");
  assert.equal(firstView.cards[0].payload.behavior.habits, "Descansa después del paseo");
  assert.equal(firstView.cards[0].payload.things[0].name, "Transportín sintético");
  assert.equal(firstView.cards[0].payload.care.allergies, "Polen sintético");
  assert.equal(firstView.cards[0].payload.care.emergency.action, "Llamar al veterinario");
  assert.equal(firstView.cards[0].payload.photo.id, photoId);
  assert.ok(firstView.cards[0].includedFields.includes("photo"));
  const invitationPhotoResponse = await fetch(apiBase + `/invitation/photos/${encodeURIComponent(photoId)}`, { headers: { Cookie: browserOneCookie } });
  assert.equal(invitationPhotoResponse.status, 200);
  assert.match(invitationPhotoResponse.headers.get("cache-control") ?? "", /no-store/);
  assert.equal((await sharp(Buffer.from(await invitationPhotoResponse.arrayBuffer())).metadata()).exif, undefined);
  assert.deepEqual(Object.keys(firstView.cards[0].payload.feeding[0]).sort(), ["quantity", "time", "unit"]);
  assert.equal(firstView.cards[0].payload.veterinarians.trusted.phone, "+34 600 000 001");
  assert.ok(firstView.cards[0].withheld.some((field) => field.path === "access.code"));
  assert.ok(firstView.cards[0].withheld.some((field) => field.path === "access.keyLocation"));
  assert.equal(JSON.stringify(firstView).includes("CODIGO-SINTETICO-123"), false);
  assert.equal(JSON.stringify(firstView).includes("ALARMA-SINTETICA-987"), false);
  assert.equal(JSON.stringify(firstView).includes("Buzón ficticio de pruebas"), false);
  assert.equal((await invitationRequest("/invitation/view", "GET")).status, 401);
  const pendingPublicationResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(handoffId)}/publication`, { headers: { Cookie: ownerCookie } });
  assert.equal(pendingPublicationResponse.status, 200);
  assert.deepEqual((await pendingPublicationResponse.json()).invitations.map((invite) => invite.receipt.status), ["pending", "pending"]);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM invitation_receipts WHERE invitation_id = $1", [first.id])).rows[0].count, 0);
  assert.equal((await invitationRequest("/invitation/receipts", "POST", undefined, { version: 1 })).status, 401);
  assert.equal((await invitationRequest("/invitation/receipts", "POST", browserOneCookie, { version: 2 })).status, 409);
  const firstReceiptResponse = await invitationRequest("/invitation/receipts", "POST", browserOneCookie, { version: 1 });
  assert.equal(firstReceiptResponse.status, 201);
  const firstReceipt = await firstReceiptResponse.json();
  const duplicateReceiptResponse = await invitationRequest("/invitation/receipts", "POST", browserOneCookie, { version: 1 });
  assert.equal(duplicateReceiptResponse.status, 200);
  assert.deepEqual(await duplicateReceiptResponse.json(), firstReceipt);
  const receivedView = await (await invitationRequest("/invitation/view", "GET", browserOneCookie)).json();
  assert.equal(receivedView.receipt.status, "received");
  await pool.query("UPDATE handoffs SET starts_at = now() - interval '1 second' WHERE id = $1", [handoffId]);
  const duringView = await (await invitationRequest("/invitation/view", "GET", browserOneCookie)).json();
  assert.equal(duringView.moment, "during_handoff");
  assert.equal(duringView.cards[0].payload.access.code, "CODIGO-SINTETICO-123");
  assert.equal(duringView.cards[0].payload.access.keyLocation, "Buzón ficticio de pruebas");

  const secondGoodChallengeResponse = await requestInvitationChallenge(secondToken);
  assert.equal(secondGoodChallengeResponse.status, 202);
  const secondGoodChallenge = await secondGoodChallengeResponse.json();
  const secondGoodCode = await getLatestCode(emails[1], "Código para verificar una invitación");
  const secondGoodVerification = await verifyInvitationCode(secondToken, secondGoodChallenge.challengeId, secondGoodCode);
  assert.equal(secondGoodVerification.status, 204);
  const secondCookie = secondGoodVerification.headers.get("set-cookie")?.split(";")[0];
  const secondViewResponse = await invitationRequest("/invitation/view", "GET", secondCookie);
  assert.equal(secondViewResponse.status, 200);
  const secondView = await secondViewResponse.json();
  assert.equal(secondView.receipt.status, "pending");
  assert.equal(secondView.cards[0].payload.care, undefined);
  assert.equal(secondView.cards[0].payload.behavior, undefined);
  assert.equal(secondView.cards[0].payload.things, undefined);
  assert.equal(secondView.cards[0].payload.photo, undefined);
  assert.equal((await fetch(apiBase + `/invitation/photos/${encodeURIComponent(photoId)}`, { headers: { Cookie: secondCookie } })).status, 401);
  assert.deepEqual(Object.keys(secondView.cards[0].payload.feeding[0]).sort(), ["quantity", "time"]);
  const receivedPublicationResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(handoffId)}/publication`, { headers: { Cookie: ownerCookie } });
  assert.equal(receivedPublicationResponse.status, 200);
  assert.deepEqual((await receivedPublicationResponse.json()).invitations.map((invite) => invite.receipt.status), ["received", "pending"]);

  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE id = $1", [browserOneChallenge.challengeId]);
  const browserTwoChallengeResponse = await requestInvitationChallenge(firstToken);
  assert.equal(browserTwoChallengeResponse.status, 202);
  const browserTwoChallenge = await browserTwoChallengeResponse.json();
  const browserTwoCode = await getLatestCode(emails[0], "Código para verificar una invitación");
  const browserTwoVerification = await verifyInvitationCode(firstToken, browserTwoChallenge.challengeId, browserTwoCode);
  assert.equal(browserTwoVerification.status, 204);
  const browserTwoCookie = browserTwoVerification.headers.get("set-cookie")?.split(";")[0];
  const browserTwoToken = decodeURIComponent(browserTwoCookie.slice("pasa_invitacion=".length));
  assert.notEqual(browserTwoToken, browserOneToken);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserOneCookie } })).status, 200);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserTwoCookie } })).status, 200);

  assert.equal((await fetch(apiBase + "/invitation/session", { method: "DELETE", headers: { Cookie: browserOneCookie } })).status, 204);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserOneCookie } })).status, 401);
  assert.equal((await fetch(apiBase + `/invitation/photos/${encodeURIComponent(photoId)}`, { headers: { Cookie: browserOneCookie } })).status, 401);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserTwoCookie } })).status, 200);
  await pool.query(
    "UPDATE invitation_sessions SET last_seen_at = now() - interval '7 days 1 second', expires_at = now() + interval '1 day' WHERE token_hash = $1",
    [createHash("sha256").update(browserTwoToken, "utf8").digest("hex")]
  );
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserTwoCookie } })).status, 401);

  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE invitation_id = $1", [first.id]);
  assert.equal((await requestInvitationChallenge(firstToken)).status, 202);
  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE invitation_id = $1", [first.id]);
  assert.equal((await requestInvitationChallenge(firstToken)).status, 429);

  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE invitation_id = $1", [second.id]);
  const secondChallengeResponse = await requestInvitationChallenge(secondToken);
  assert.equal(secondChallengeResponse.status, 202);
  const secondChallenge = await secondChallengeResponse.json();
  const secondCode = await getLatestCode(emails[1], "Código para verificar una invitación");
  const wrongSecondCode = secondCode === "00000000" ? "00000001" : "00000000";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal((await verifyInvitationCode(secondToken, secondChallenge.challengeId, wrongSecondCode)).status, 400);
  }
  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE id = $1", [secondChallenge.challengeId]);
  const secondResendResponse = await requestInvitationChallenge(secondToken);
  assert.equal(secondResendResponse.status, 202);
  const secondResend = await secondResendResponse.json();
  const secondResendCode = await getLatestCode(emails[1], "Código para verificar una invitación");
  assert.notEqual(secondResendCode, "");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal((await verifyInvitationCode(secondToken, secondResend.challengeId, wrongSecondCode)).status, 400);
  }
  await pool.query("UPDATE invitation_challenges SET sent_at = now() - interval '61 seconds' WHERE id = $1", [secondResend.challengeId]);
  assert.equal((await requestInvitationChallenge(secondToken)).status, 429);

  const replacementEmail = "corregida-" + randomUUID() + "@example.invalid";
  syntheticEmails.push(replacementEmail);
  await pool.query(
    "UPDATE invitation_sessions SET last_seen_at = clock_timestamp(), expires_at = clock_timestamp() + interval '7 days' WHERE token_hash = $1 AND revoked_at IS NULL",
    [createHash("sha256").update(browserTwoToken, "utf8").digest("hex")]
  );
  assert.equal((await invitationRequest("/invitation/view", "GET", browserTwoCookie)).status, 200);
  const replaceResponse = await invitationRequest(
    `/handoffs/${encodeURIComponent(handoffId)}/invitations/${encodeURIComponent(first.id)}/replace`,
    "POST", ownerCookie, { recipient: { name: "Ana Corregida", email: replacementEmail } }
  );
  assert.ok([200, 201].includes(replaceResponse.status));
  const replacedPublication = await replaceResponse.json();
  const replacedFirst = replacedPublication.invitations.find((invite) => invite.id === first.id);
  assert.equal(replacedFirst.recipientEmail, replacementEmail);
  assert.equal(replacedFirst.recipientName, "Ana Corregida");
  assert.equal(replacedFirst.receipt.version, 2);
  assert.equal(replacedFirst.receipt.status, "pending");
  assert.equal(replacedFirst.access.status, "active");
  assert.ok(replacedFirst.url);
  assert.notEqual(replacedFirst.url, first.url);
  assert.deepEqual(replacedFirst.shared, first.shared);
  const duplicateRecipientEmail = await invitationRequest(
    `/handoffs/${encodeURIComponent(handoffId)}/invitations/${encodeURIComponent(first.id)}/replace`,
    "POST", ownerCookie, { recipient: { name: "Ana Corregida", email: replacementEmail } }
  );
  assert.equal(duplicateRecipientEmail.status, 201);
  assert.equal((await duplicateRecipientEmail.json()).invitations.find((invite) => invite.id === first.id).receipt.version, 2);
  const emailAlreadyUsed = await invitationRequest(
    `/handoffs/${encodeURIComponent(handoffId)}/invitations/${encodeURIComponent(first.id)}/replace`,
    "POST", ownerCookie, { recipient: { name: "Luis Ejemplo", email: emails[1] } }
  );
  assert.equal(emailAlreadyUsed.status, 400);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM invitation_receipts WHERE invitation_id = $1 AND version = 1", [first.id])).rows[0].count, 1);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserOneCookie } })).status, 401);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: browserTwoCookie } })).status, 401);
  assert.equal((await invitationRequest("/invitation/view", "GET", browserTwoCookie)).status, 401);

  const replacementToken = getInvitationLinkToken(replacedFirst.url);
  const replacementMail = await getLatestMessage(replacementEmail, "Tienes una invitación de cuidado");
  assert.ok(replacementMail.Text.includes(replacedFirst.url));
  assert.equal(replacementMail.Text.includes("Lilo"), false);
  const challengesBeforeOldLink = await pool.query("SELECT count(*)::int AS count FROM invitation_challenges WHERE invitation_id = $1", [first.id]);
  assert.equal((await requestInvitationChallenge(firstToken)).status, 202);
  const challengesAfterOldLink = await pool.query("SELECT count(*)::int AS count FROM invitation_challenges WHERE invitation_id = $1", [first.id]);
  assert.equal(challengesAfterOldLink.rows[0].count, challengesBeforeOldLink.rows[0].count);

  const replacementChallengeResponse = await requestInvitationChallenge(replacementToken);
  assert.equal(replacementChallengeResponse.status, 202);
  const replacementChallenge = await replacementChallengeResponse.json();
  const replacementCode = await getLatestCode(replacementEmail, "Código para verificar una invitación");
  const replacementVerification = await verifyInvitationCode(replacementToken, replacementChallenge.challengeId, replacementCode);
  assert.equal(replacementVerification.status, 204);
  const replacementCookie = replacementVerification.headers.get("set-cookie")?.split(";")[0];
  const replacementViewResponse = await invitationRequest("/invitation/view", "GET", replacementCookie);
  assert.equal(replacementViewResponse.status, 200);
  const replacementView = await replacementViewResponse.json();
  assert.equal(replacementView.version, 2);
  assert.equal(replacementView.receipt.status, "pending");
  assert.equal(replacementView.cards[0].payload.name, "Lilo actualizada");
  assert.equal((await invitationRequest("/invitation/view", "GET", secondCookie)).status, 200);

  const cardBeforeImportantChange = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: ownerCookie } }).then((response) => response.json());
  const importantCardUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: ownerCookie },
    body: JSON.stringify({ revision: cardBeforeImportantChange.revision, payload: {
      ...cardBeforeImportantChange.payload,
      access: { ...cardBeforeImportantChange.payload.access, code: "CODIGO-SINTETICO-456" },
      veterinarians: { ...cardBeforeImportantChange.payload.veterinarians, trusted: { ...cardBeforeImportantChange.payload.veterinarians.trusted, phone: "+34 600 000 099" } }
    } })
  });
  assert.equal(importantCardUpdate.status, 200);
  const changePreviewResponse = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/preview`, "POST", ownerCookie);
  assert.equal(changePreviewResponse.status, 201);
  const changePreview = await changePreviewResponse.json();
  assert.equal(changePreview.invitations.length, 1);
  assert.equal(changePreview.invitations[0].invitationId, first.id);
  assert.equal(changePreview.invitations[0].previousVersion, 2);
  assert.equal(changePreview.invitations[0].requiresReceipt, true);
  assert.ok(changePreview.invitations[0].changes.some((change) => change.label.includes("Acceso · código de entrada") && change.important));
  assert.ok(changePreview.invitations[0].changes.some((change) => change.label.includes("Veterinario habitual · teléfono") && change.important));
  const cardAfterReview = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: ownerCookie } }).then((response) => response.json());
  const unselectedCardUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: ownerCookie },
    body: JSON.stringify({ revision: cardAfterReview.revision, payload: {
      ...cardAfterReview.payload,
      walks: cardAfterReview.payload.walks.map((walk, index) => index === 0 ? { ...walk, notes: "Nota de prueba no seleccionada" } : walk)
    } })
  });
  assert.equal(unselectedCardUpdate.status, 200);
  const staleChangePublish = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/publish`, "POST", ownerCookie, { previewHash: changePreview.previewHash });
  assert.equal(staleChangePublish.status, 409);
  assert.equal((await staleChangePublish.json()).code, "CHANGE_PREVIEW_STALE");
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM invitation_versions WHERE invitation_id = $1 AND version = 3", [first.id])).rows[0].count, 0);
  const refreshedChangePreviewResponse = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/preview`, "POST", ownerCookie);
  assert.equal(refreshedChangePreviewResponse.status, 201);
  const refreshedChangePreview = await refreshedChangePreviewResponse.json();
  assert.equal(refreshedChangePreview.invitations.length, 1);
  const changesPublished = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/publish`, "POST", ownerCookie, { previewHash: refreshedChangePreview.previewHash });
  assert.equal(changesPublished.status, 201);
  const changesPublication = await changesPublished.json();
  assert.equal(changesPublication.invitations.find((invite) => invite.id === first.id).receipt.version, 3);
  assert.equal(changesPublication.invitations.find((invite) => invite.id === first.id).receipt.status, "pending");
  assert.equal(changesPublication.invitations.find((invite) => invite.id === first.id).receipt.previousVersion, 1);
  assert.equal(changesPublication.invitations.find((invite) => invite.id === second.id).receipt.version, 1);
  assert.equal(changesPublication.invitations.find((invite) => invite.id === second.id).receipt.status, "pending");
  const replayedChanges = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/publish`, "POST", ownerCookie, { previewHash: refreshedChangePreview.previewHash });
  assert.equal(replayedChanges.status, 201);
  assert.equal((await replayedChanges.json()).invitations.find((invite) => invite.id === first.id).receipt.version, 3);
  const currentChangeView = await (await invitationRequest("/invitation/view", "GET", replacementCookie)).json();
  assert.equal(currentChangeView.version, 3);
  assert.ok(currentChangeView.changes.some((change) => change.label === "Acceso · código de entrada" && change.important));
  assert.equal(currentChangeView.receipt.status, "pending");
  assert.equal(currentChangeView.receipt.previousVersion, 1);
  assert.equal(currentChangeView.receipt.previousReceivedAt, firstReceipt.receivedAt);
  assert.equal(currentChangeView.cards[0].payload.access.code, "CODIGO-SINTETICO-456");
  const changeMail = await getLatestMessage(replacementEmail, "Hay cambios en una invitación de cuidado");
  assert.ok(changeMail.Text.includes(replacedFirst.url));
  assert.equal(changeMail.Text.includes("Lilo"), false);
  assert.equal(changeMail.Text.includes("CODIGO-SINTETICO-456"), false);
  await pool.query(
    "UPDATE invitation_outbox SET status = 'failed', attempts = 1, available_at = now() + interval '1 day' WHERE invitation_id = $1 AND version = 3",
    [first.id]
  );
  const retryChangeNotice = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/notifications/retry`, "POST", ownerCookie);
  assert.equal(retryChangeNotice.status, 201);
  const retryChangePublication = await retryChangeNotice.json();
  assert.equal(retryChangePublication.invitations.find((invite) => invite.id === first.id).receipt.version, 3);
  assert.equal(retryChangePublication.invitations.find((invite) => invite.id === first.id).delivery.status, "sent");
  const changeRows = await pool.query(
    `SELECT v.version, v.requires_receipt, v.change_fingerprint, o.notification_kind
     FROM invitation_versions v JOIN invitation_outbox o ON o.invitation_id = v.invitation_id AND o.version = v.version
     WHERE v.invitation_id = $1 ORDER BY v.version`, [first.id]
  );
  assert.deepEqual(changeRows.rows.map((row) => [row.version, row.notification_kind]), [[1, "invitation"], [2, "invitation"], [3, "change"]]);
  assert.equal(changeRows.rows[2].requires_receipt, true);
  assert.match(changeRows.rows[2].change_fingerprint, /^[a-f0-9]{64}$/);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM invitation_receipts WHERE invitation_id = $1", [first.id])).rows[0].count, 1);
  const confirmedChange = await invitationRequest("/invitation/receipts", "POST", replacementCookie, { version: 3 });
  assert.equal(confirmedChange.status, 201);
  const confirmedChangeView = await (await invitationRequest("/invitation/view", "GET", replacementCookie)).json();
  assert.equal(confirmedChangeView.receipt.status, "received");
  assert.equal(confirmedChangeView.cards[0].payload.access.code, "CODIGO-SINTETICO-456");
  assert.equal(confirmedChangeView.cards[0].payload.veterinarians.trusted.phone, "+34 600 000 099");
  const cardBeforeInformationalChange = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: ownerCookie } }).then((response) => response.json());
  const informationalCardUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: ownerCookie },
    body: JSON.stringify({ revision: cardBeforeInformationalChange.revision, payload: {
      ...cardBeforeInformationalChange.payload,
      feeding: cardBeforeInformationalChange.payload.feeding.map((meal, index) => index === 0 ? { ...meal, quantity: 90 } : meal)
    } })
  });
  assert.equal(informationalCardUpdate.status, 200);
  const informationalPreview = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/preview`, "POST", ownerCookie).then((response) => response.json());
  assert.equal(informationalPreview.invitations.length, 2);
  assert.ok(informationalPreview.invitations.every((invite) => invite.requiresReceipt === false));
  const informationalPublishResponse = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/changes/publish`, "POST", ownerCookie, { previewHash: informationalPreview.previewHash });
  assert.equal(informationalPublishResponse.status, 201);
  const informationalPublication = await informationalPublishResponse.json();
  assert.equal(informationalPublication.invitations.find((invite) => invite.id === first.id).receipt.version, 4);
  assert.equal(informationalPublication.invitations.find((invite) => invite.id === first.id).receipt.status, "received");
  assert.equal(informationalPublication.invitations.find((invite) => invite.id === first.id).receipt.requiresReceipt, false);
  assert.equal(informationalPublication.invitations.find((invite) => invite.id === second.id).receipt.version, 2);
  assert.equal(informationalPublication.invitations.find((invite) => invite.id === second.id).receipt.status, "pending");
  const informationalView = await invitationRequest("/invitation/view", "GET", replacementCookie).then((response) => response.json());
  assert.equal(informationalView.version, 4);
  assert.equal(informationalView.receipt.status, "received");
  assert.equal(informationalView.receipt.requiresConfirmation, false);
  assert.equal(informationalView.cards[0].payload.feeding[0].quantity, 90);
  const secondUpdatedView = await invitationRequest("/invitation/view", "GET", secondCookie).then((response) => response.json());
  assert.equal(secondUpdatedView.version, 2);
  assert.ok(secondUpdatedView.changes.some((change) => change.label === "Alimentación · cantidad" && !change.important));
  const creatorHistory = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/publication`, "GET", ownerCookie).then((response) => response.json());
  assert.deepEqual(creatorHistory.invitations.find((invite) => invite.id === first.id).receipt.history.map((receipt) => receipt.version), [1, 3]);

  const abuseLimit = Number(process.env.ABUSE_REPORTS_PER_EMAIL_DAILY ?? 3);
  const secondEmailDigest = keyedDigestForTest(emails[1].trim().toLowerCase(), "abuse-rate:abuse_report");
  await pool.query(
    `INSERT INTO abuse_rate_limits (operation, subject_digest, window_date, request_count)
     VALUES ('abuse_report', $1, (clock_timestamp() AT TIME ZONE 'UTC')::date, $2)`,
    [secondEmailDigest, abuseLimit]
  );
  const rateLimitedReport = await invitationRequest("/invitation/abuse/report", "POST", secondCookie, { category: "otro" });
  assert.equal(rateLimitedReport.status, 429);
  const rateLimitedBody = await rateLimitedReport.json();
  assert.ok(rateLimitedBody.retryAfterSeconds > 0 && rateLimitedBody.retryAfterSeconds <= 86400);

  const blockResponse = await invitationRequest("/invitation/abuse/block", "POST", secondCookie, {});
  assert.equal(blockResponse.status, 200);
  assert.match((await blockResponse.json()).message, /90 días/);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: secondCookie } })).status, 401);
  const blockedReplacement = await invitationRequest(
    `/handoffs/${encodeURIComponent(handoffId)}/invitations/${encodeURIComponent(first.id)}/replace`,
    "POST", ownerCookie, { recipient: { name: "Ana Corregida", email: emails[1] } }
  );
  assert.equal(blockedReplacement.status, 409);
  assert.equal((await blockedReplacement.json()).code, "RECIPIENT_BLOCKED");
  const savedBlock = await pool.query(
    `SELECT b.recipient_email_digest, b.expires_at > clock_timestamp() AS active
     FROM recipient_sender_blocks b JOIN handoffs h ON h.owner_id = b.owner_account_id
     WHERE h.id = $1`, [handoffId]
  );
  assert.equal(savedBlock.rowCount, 1);
  assert.equal(savedBlock.rows[0].active, true);
  assert.equal(savedBlock.rows[0].recipient_email_digest.trim().includes(emails[1]), false);

  const reportDetails = "Invitación sintética no solicitada";
  abuseInvitationIdsForCleanup.add(first.id);
  const abuseReport = await invitationRequest("/invitation/abuse/report", "POST", replacementCookie, {
    category: "no-solicitada", details: reportDetails
  });
  assert.equal(abuseReport.status, 202);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: replacementCookie } })).status, 401);
  const storedReport = await pool.query("SELECT category, details_ciphertext, expires_at > clock_timestamp() AS active FROM abuse_reports WHERE invitation_id = $1", [first.id]);
  assert.equal(storedReport.rowCount, 1);
  assert.equal(storedReport.rows[0].category, "no-solicitada");
  assert.equal(storedReport.rows[0].active, true);
  assert.ok(storedReport.rows[0].details_ciphertext);
  assert.equal(storedReport.rows[0].details_ciphertext.includes(reportDetails), false);

  const revokeResponse = await invitationRequest(
    `/handoffs/${encodeURIComponent(handoffId)}/invitations/${encodeURIComponent(second.id)}/revoke`,
    "POST", ownerCookie
  );
  assert.equal(revokeResponse.status, 204);
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: secondCookie } })).status, 401);
  assert.equal((await invitationRequest("/invitation/view", "GET", secondCookie)).status, 401);
  assert.equal((await invitationRequest("/invitation/view", "GET", replacementCookie)).status, 401);
  const revokedPublicationResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(handoffId)}/publication`, { headers: { Cookie: ownerCookie } });
  assert.equal(revokedPublicationResponse.status, 200);
  const revokedPublication = await revokedPublicationResponse.json();
  assert.deepEqual(revokedPublication.invitations.map((invite) => invite.access.status), ["revoked", "revoked"]);
  assert.equal(revokedPublication.invitations[1].url, null);

  await pool.query("UPDATE handoffs SET ends_at = clock_timestamp() - interval '1 second' WHERE id = $1", [handoffId]);
  const extensionAfterExpiry = await invitationRequest(`/handoffs/${encodeURIComponent(handoffId)}/extend`, "POST", ownerCookie, { endLocal: "2027-01-19T11:00" });
  assert.equal(extensionAfterExpiry.status, 409);
  assert.equal((await extensionAfterExpiry.json()).code, "HANDOFF_EXPIRED");
  assert.equal((await fetch(apiBase + "/invitation/session", { headers: { Cookie: replacementCookie } })).status, 401);
  assert.equal((await invitationRequest("/invitation/view", "GET", replacementCookie)).status, 401);
  const expiredPublicationResponse = await fetch(apiBase + `/handoffs/${encodeURIComponent(handoffId)}/publication`, { headers: { Cookie: ownerCookie } });
  assert.equal(expiredPublicationResponse.status, 200);
  const expiredPublication = await expiredPublicationResponse.json();
  assert.deepEqual(expiredPublication.invitations.map((invite) => invite.access.status), ["revoked", "revoked"]);
  assert.equal(expiredPublication.invitations[0].url, null);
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
  const finalSessionCookie = await verifyAccountAuthenticators(initialCookie, email);
  const cardFixture = await verifyCards(initialCookie);
  const cardPdf = await fetch(apiBase + `/exports/cards/${encodeURIComponent(cardFixture.cardId)}.pdf`, { headers: { Cookie: initialCookie } });
  assert.equal(cardPdf.status, 200, await cardPdf.clone().text());
  assert.equal(cardPdf.headers.get("content-type"), "application/pdf");
  assert.match(Buffer.from(await cardPdf.arrayBuffer()).toString("ascii", 0, 4), /^%PDF/);
  assert.equal((await fetch(apiBase + `/exports/cards/${encodeURIComponent(cardFixture.cardId)}.pdf`, { headers: { Cookie: cardFixture.otherCookie } })).status, 404);
  const jsonExport = await fetch(apiBase + "/exports/account.json", { headers: { Cookie: initialCookie } });
  assert.equal(jsonExport.status, 200);
  assert.match(jsonExport.headers.get("content-disposition") ?? "", /attachment/);
  assert.match(jsonExport.headers.get("cache-control") ?? "", /no-store/);
  const exportData = await jsonExport.json();
  const exportedLilo = exportData.cards.find((card) => card.id === cardFixture.cardId);
  assert.equal(exportedLilo.payload.name, "Lilo");
  assert.match(exportedLilo.photo.dataUri, /^data:image\/(jpeg|png|webp);base64,/);
  const otherAccountExport = await fetch(apiBase + "/exports/account.json", { headers: { Cookie: cardFixture.otherCookie } }).then((response) => response.json());
  assert.equal(otherAccountExport.cards.some((card) => card.id === cardFixture.cardId), false);
  const personFixture = await verifyPersonCards(initialCookie);
  await verifyChildExchanges(initialCookie, personFixture.childCardId);
  await verifySpaceCards(initialCookie, personFixture.childCardId);
  await verifyAssetCardsAndLoans(initialCookie);
  await verifyHandoffs(initialCookie, cardFixture.cardId, cardFixture.otherCookie, cardFixture.photoId);
  await verifyPersonHandoff(initialCookie, personFixture.olderCardId);
  await verifyPersonNonApplicable(initialCookie, personFixture.olderCardId);
  await verifyCardArchiveAndDeletion(initialCookie, cardFixture.otherCookie);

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

  const duplicateMessagesBefore = await mailboxMessageCount();
  assert.equal(await requestCode(email).then((id) => typeof id), "string");
  const duplicateMessagesAfter = await mailboxMessageCount();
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

  // T25: el listado y el cierre de sesiones se comprueban contra tokens revocables en servidor.
  assert.equal((await fetch(apiBase + "/accounts/reauth/password", {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: finalSessionCookie }, body: JSON.stringify({ password: syntheticCandidate })
  })).status, 204);
  const secondSessionResponse = await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate }) });
  assert.equal(secondSessionResponse.status, 204);
  const secondAccountCookie = cookiePair(secondSessionResponse, "pasa_sesion");
  const sessionList = await fetch(apiBase + "/sessions", { headers: { Cookie: finalSessionCookie } }).then((response) => response.json());
  assert.ok(sessionList.sessions.length >= 2);
  assert.ok(sessionList.sessions.some((session) => session.current));
  const initialToken = decodeURIComponent(initialCookie.slice("pasa_sesion=".length));
  const initialSessionRow = await pool.query("SELECT id FROM account_sessions WHERE token_hash = $1", [createHash("sha256").update(initialToken, "utf8").digest("hex")]);
  assert.equal(initialSessionRow.rowCount, 1);
  assert.equal((await fetch(apiBase + `/sessions/${initialSessionRow.rows[0].id}`, { method: "DELETE", headers: { Cookie: finalSessionCookie } })).status, 204);
  assert.equal((await sessionRequest("/sessions/current", "GET", initialCookie)).status, 401);
  assert.equal((await fetch(apiBase + "/sessions/others", { method: "DELETE", headers: { Cookie: finalSessionCookie } })).status, 204);
  assert.equal((await sessionRequest("/sessions/current", "GET", secondAccountCookie)).status, 401);

  // El cambio de contraseña requiere reautenticación y cierra las demás sesiones.
  const changedPassword = syntheticPassword();
  assert.equal((await fetch(apiBase + "/accounts/password", { method: "POST", headers: { "Content-Type": "application/json", Cookie: finalSessionCookie }, body: JSON.stringify({ password: changedPassword }) })).status, 204);
  assert.equal((await getLatestMessage(email, "Aviso de seguridad de tu cuenta")).Subject, "Aviso de seguridad de tu cuenta");
  assert.equal((await sessionRequest("/sessions/current", "GET", finalSessionCookie)).status, 200);
  assert.equal((await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: syntheticCandidate }) })).status, 401);
  const changedPasswordLogin = await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: changedPassword }) });
  assert.equal(changedPasswordLogin.status, 204);
  const changedPasswordCookie = cookiePair(changedPasswordLogin, "pasa_sesion");

  // La recuperación por enlace revoca todas las sesiones y conserva el segundo factor.
  const setupAfterPassword = await fetch(apiBase + "/accounts/totp/setup", { method: "POST", headers: { Cookie: changedPasswordCookie } });
  assert.equal(setupAfterPassword.status, 201);
  const setupAfterPasswordBody = await setupAfterPassword.json();
  const activationCounter = Math.floor(Date.now() / 30_000);
  const activationCode = codeForTotp(setupAfterPasswordBody.secret, activationCounter);
  const activation = await fetch(apiBase + "/accounts/totp/enable", { method: "POST", headers: { "Content-Type": "application/json", Cookie: changedPasswordCookie }, body: JSON.stringify({ code: activationCode }) });
  assert.equal(activation.status, 201);
  const newRecoveryCodes = (await activation.json()).recoveryCodes;

  const unknownReset = await fetch(apiBase + "/accounts/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "ausente-" + randomUUID() + "@example.invalid" }) });
  const knownReset = await fetch(apiBase + "/accounts/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
  assert.equal(unknownReset.status, 202); assert.equal(knownReset.status, 202);
  assert.deepEqual(await unknownReset.json(), await knownReset.json());
  const resetToken = await getLinkToken(email, "Enlace para recuperar tu cuenta", "/restablecer");
  assert.ok(resetToken);
  const recoveredPassword = syntheticPassword();
  assert.equal((await fetch(apiBase + "/accounts/password-reset/complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: resetToken, password: recoveredPassword }) })).status, 204);
  assert.equal((await getLatestMessage(email, "Aviso de seguridad de tu cuenta")).Subject, "Aviso de seguridad de tu cuenta");
  assert.equal((await fetch(apiBase + "/accounts/password-reset/complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: resetToken, password: recoveredPassword }) })).status, 400);
  await pool.query("UPDATE account_password_resets SET last_sent_at = now() - interval '2 minutes' WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [email]);
  assert.equal((await fetch(apiBase + "/accounts/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) })).status, 202);
  const expiredResetToken = await getLinkToken(email, "Enlace para recuperar tu cuenta", "/restablecer");
  await pool.query("UPDATE account_password_resets SET expires_at = now() - interval '1 second' WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [email]);
  assert.equal((await fetch(apiBase + "/accounts/password-reset/complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: expiredResetToken, password: recoveredPassword }) })).status, 400);
  assert.equal((await sessionRequest("/sessions/current", "GET", changedPasswordCookie)).status, 401);
  const preservedTotp = await pool.query("SELECT enabled_at IS NOT NULL AS enabled FROM account_totp_factors WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [email]);
  assert.equal(preservedTotp.rows[0].enabled, true);
  const recoveryFirstFactor = await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: recoveredPassword }) });
  assert.equal(recoveryFirstFactor.status, 202);
  const recoveryChallengeCookie = cookiePair(recoveryFirstFactor, "pasa_mfa");
  let nextRecoveryCounter = Math.floor(Date.now() / 30_000) + 1;
  while (Math.floor(Date.now() / 30_000) < nextRecoveryCounter) await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  const recoveryMfaLogin = await fetch(apiBase + "/accounts/mfa/verify", { method: "POST", headers: { "Content-Type": "application/json", Cookie: recoveryChallengeCookie }, body: JSON.stringify({ code: codeForTotp(setupAfterPasswordBody.secret, nextRecoveryCounter) }) });
  assert.equal(recoveryMfaLogin.status, 204);
  const recoverySessionCookie = cookiePair(recoveryMfaLogin, "pasa_sesion");

  // El correo solo cambia tras confirmar el enlace en la dirección destino.
  nextRecoveryCounter += 1;
  while (Math.floor(Date.now() / 30_000) < nextRecoveryCounter) await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  assert.equal((await fetch(apiBase + "/accounts/reauth/totp", { method: "POST", headers: { "Content-Type": "application/json", Cookie: recoverySessionCookie }, body: JSON.stringify({ code: codeForTotp(setupAfterPasswordBody.secret, nextRecoveryCounter) }) })).status, 204);
  const newEmail = "nuevo-" + randomUUID() + "@example.invalid";
  syntheticEmails.push(newEmail);
  const emailChange = await fetch(apiBase + "/accounts/email/change", { method: "POST", headers: { "Content-Type": "application/json", Cookie: recoverySessionCookie }, body: JSON.stringify({ email: newEmail }) });
  assert.equal(emailChange.status, 202);
  const emailChangeToken = await getLinkToken(newEmail, "Confirma el nuevo correo de tu cuenta", "/confirmar-correo");
  assert.equal((await fetch(apiBase + "/accounts/email/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: emailChangeToken }) })).status, 204);
  assert.equal((await getLatestMessage(email, "Aviso de seguridad de tu cuenta")).Subject, "Aviso de seguridad de tu cuenta");
  assert.equal((await getLatestMessage(newEmail, "Aviso de seguridad de tu cuenta")).Subject, "Aviso de seguridad de tu cuenta");
  assert.equal((await sessionRequest("/sessions/current", "GET", recoverySessionCookie)).status, 401);
  const newAddressLogin = await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newEmail, password: recoveredPassword }) });
  assert.equal(newAddressLogin.status, 202);

  // T27: cerrar de inmediato el acceso, permitir la cancelación verificada por correo y no reactivar invitaciones.
  const closureChallenge = await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newEmail, password: recoveredPassword }) });
  assert.equal(closureChallenge.status, 202);
  const closureMfaCookie = cookiePair(closureChallenge, "pasa_mfa");
  const closureCounterState = await pool.query("SELECT last_counter::text FROM account_totp_factors WHERE account_id = (SELECT id FROM accounts WHERE email = $1)", [newEmail]);
  const closureCounter = Math.max(Math.floor(Date.now() / 30_000), Number(closureCounterState.rows[0].last_counter) + 1);
  while (Math.floor(Date.now() / 30_000) < closureCounter) await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  const closureMfa = await fetch(apiBase + "/accounts/mfa/verify", { method: "POST", headers: { "Content-Type": "application/json", Cookie: closureMfaCookie }, body: JSON.stringify({ code: codeForTotp(setupAfterPasswordBody.secret, closureCounter) }) });
  assert.equal(closureMfa.status, 204);
  const closureCookie = cookiePair(closureMfa, "pasa_sesion");
  const closureOwner = await pool.query("SELECT id FROM accounts WHERE email = $1", [newEmail]);
  const closureHandoffId = randomUUID();
  const closureRecipientId = randomUUID();
  const closureInvitationId = randomUUID();
  const closureInviteToken = randomBytes(32).toString("base64url");
  const closureInviteSession = randomBytes(32).toString("base64url");
  await pool.query(
    `INSERT INTO handoffs (id, owner_id, starts_at, ends_at, time_zone, note_ciphertext, status, publication_key, publication_fingerprint, published_at)
     VALUES ($1, $2, now() + interval '1 day', now() + interval '2 days', 'Europe/Madrid', 'synthetic', 'published', $3, repeat('a', 64), now())`,
    [closureHandoffId, closureOwner.rows[0].id, randomUUID()]
  );
  await pool.query("INSERT INTO handoff_recipients (id, handoff_id, name_ciphertext, email_ciphertext, position) VALUES ($1, $2, 'synthetic', 'synthetic', 1)", [closureRecipientId, closureHandoffId]);
  await pool.query("INSERT INTO invitations (id, handoff_id, recipient_id, token_hash, token_ciphertext) VALUES ($1, $2, $3, $4, 'synthetic')", [closureInvitationId, closureHandoffId, closureRecipientId, createHash("sha256").update(closureInviteToken).digest("hex")]);
  await pool.query("INSERT INTO invitation_sessions (invitation_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '2 days')", [closureInvitationId, createHash("sha256").update(closureInviteSession).digest("hex")]);
  const closureRequest = await fetch(apiBase + "/account/closure", { method: "POST", headers: { Cookie: closureCookie } });
  assert.equal(closureRequest.status, 202, await closureRequest.clone().text());
  assert.match(closureRequest.headers.get("set-cookie") ?? "", /pasa_sesion=/);
  assert.ok(new Date((await closureRequest.json()).scheduledDeletionAt).getTime() > Date.now() + 29 * 24 * 60 * 60 * 1000);
  assert.equal((await sessionRequest("/sessions/current", "GET", closureCookie)).status, 401);
  assert.equal((await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newEmail, password: recoveredPassword }) })).status, 401);
  assert.equal((await fetch(apiBase + "/accounts/mfa/verify", { method: "POST", headers: { "Content-Type": "application/json", Cookie: closureMfaCookie }, body: JSON.stringify({ code: codeForTotp(setupAfterPasswordBody.secret, closureCounter + 1) }) })).status, 401);
  const revokedInvite = await pool.query("SELECT revoked_at FROM invitations WHERE id = $1", [closureInvitationId]);
  assert.ok(revokedInvite.rows[0].revoked_at);
  assert.ok((await pool.query("SELECT revoked_at FROM invitation_sessions WHERE invitation_id = $1", [closureInvitationId])).rows[0].revoked_at);
  const closureToken = await getLinkToken(newEmail, "Cierre solicitado para tu cuenta", "/cancelar-cierre");
  const closureNoticeState = await pool.query("SELECT notification_sent_at, token_ciphertext FROM account_closure_cancellations WHERE account_id = $1", [closureOwner.rows[0].id]);
  assert.ok(closureNoticeState.rows[0].notification_sent_at);
  assert.equal(closureNoticeState.rows[0].token_ciphertext, null);
  assert.equal((await fetch(apiBase + "/account/closure/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: closureToken }) })).status, 204);
  assert.equal((await pool.query("SELECT closure_requested_at FROM accounts WHERE id = $1", [closureOwner.rows[0].id])).rows[0].closure_requested_at, null);
  assert.ok((await pool.query("SELECT revoked_at FROM invitations WHERE id = $1", [closureInvitationId])).rows[0].revoked_at);
  assert.equal((await fetch(apiBase + "/account/closure/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: closureToken }) })).status, 400);
  assert.equal((await fetch(apiBase + "/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newEmail, password: recoveredPassword }) })).status, 202);

  // La supresión inmediata es una operación distinta, exige reautenticación y elimina la identidad.
  const otherToken = decodeURIComponent(cardFixture.otherCookie.slice("pasa_sesion=".length));
  await pool.query("UPDATE account_sessions SET reauthenticated_at = now() WHERE token_hash = $1", [createHash("sha256").update(otherToken, "utf8").digest("hex")]);
  const erasedOwner = await pool.query("SELECT id FROM accounts WHERE email = $1", [addresses[4]]);
  const eraseNow = await fetch(apiBase + "/account", { method: "DELETE", headers: { Cookie: cardFixture.otherCookie } });
  assert.equal(eraseNow.status, 204);
  assert.match(eraseNow.headers.get("set-cookie") ?? "", /pasa_sesion=/);
  assert.equal((await pool.query("SELECT 1 FROM accounts WHERE id = $1", [erasedOwner.rows[0].id])).rowCount, 0);
  assert.equal((await sessionRequest("/sessions/current", "GET", cardFixture.otherCookie)).status, 401);

  // Ensayo de reloj: el worker elimina una cuenta vencida, el historial tras 90 días y las fotos físicas encoladas.
  const overdueEmail = "retention-closure-" + randomUUID() + "@example.invalid";
  const historyEmail = "retention-history-" + randomUUID() + "@example.invalid";
  syntheticEmails.push(overdueEmail, historyEmail);
  const overdue = await pool.query(
    `INSERT INTO accounts (email, password_hash, verified_at, closure_requested_at)
     VALUES ($1, NULL, now(), now() - interval '31 days') RETURNING id`, [overdueEmail]
  );
  const retentionCardId = randomUUID();
  const retentionPhotoId = randomUUID();
  await pool.query("INSERT INTO cards (id, owner_id, category, subtype, payload_ciphertext) VALUES ($1, $2, 'pet', 'dog', 'synthetic')", [retentionCardId, overdue.rows[0].id]);
  await pool.query("INSERT INTO photos (id, card_id, mime_type, size_bytes, width, height) VALUES ($1, $2, 'image/jpeg', 8, 1, 1)", [retentionPhotoId, retentionCardId]);
  await pool.query("INSERT INTO card_photos (card_id, photo_id) VALUES ($1, $2)", [retentionCardId, retentionPhotoId]);
  photoIdsForCleanup.add(retentionPhotoId);
  const blockedPhotoPath = resolve(photoDirectory, retentionPhotoId + ".enc");
  await mkdir(blockedPhotoPath, { recursive: true });
  await writeFile(resolve(blockedPhotoPath, "synthetic-blocker"), randomBytes(8), { flag: "wx" });
  const historyOwner = await pool.query("INSERT INTO accounts (email, password_hash, verified_at) VALUES ($1, NULL, now()) RETURNING id", [historyEmail]);
  const expiredAbuseReportId = randomUUID();
  const expiredAbuseInvitationId = randomUUID();
  const expiredRateSubject = createHash("sha256").update(randomUUID()).digest("hex");
  await pool.query(
    "INSERT INTO abuse_reports (id, invitation_id, category, expires_at) VALUES ($1, $2, 'otro', clock_timestamp() - interval '1 second')",
    [expiredAbuseReportId, expiredAbuseInvitationId]
  );
  await pool.query(
    "INSERT INTO recipient_sender_blocks (owner_account_id, recipient_email_digest, key_id, expires_at) VALUES ($1, $2, $3, clock_timestamp() - interval '1 second')",
    [historyOwner.rows[0].id, createHash("sha256").update(randomUUID()).digest("hex"), process.env.APP_ACTIVE_ENCRYPTION_KEY_ID]
  );
  await pool.query(
    `INSERT INTO abuse_rate_limits (operation, subject_digest, window_date, request_count)
     VALUES ('abuse_report', $1, (clock_timestamp() AT TIME ZONE 'UTC')::date - 91, 1)`, [expiredRateSubject]
  );
  const expiredHandoffId = randomUUID();
  const retainedHandoffId = randomUUID();
  await pool.query(
    `INSERT INTO handoffs (id, owner_id, starts_at, ends_at, time_zone, note_ciphertext, status)
     VALUES ($1, $2, now() - interval '92 days', now() - interval '91 days', 'Europe/Madrid', 'synthetic', 'cancelled')`,
    [expiredHandoffId, historyOwner.rows[0].id]
  );
  await pool.query(
    `INSERT INTO handoffs (id, owner_id, starts_at, ends_at, time_zone, note_ciphertext, status)
     VALUES ($1, $2, now() - interval '90 days', now() - interval '89 days', 'Europe/Madrid', 'synthetic', 'cancelled')`,
    [retainedHandoffId, historyOwner.rows[0].id]
  );
  const retentionDeadline = Date.now() + 75_000;
  let retainedRows;
  do {
    retainedRows = await pool.query(
      `SELECT (SELECT count(*)::int FROM accounts WHERE id = $1) AS account_count,
              (SELECT count(*)::int FROM handoffs WHERE id = $2) AS handoff_count,
              (SELECT count(*)::int FROM handoffs WHERE id = $3) AS retained_handoff_count,
              (SELECT count(*)::int FROM photo_purge_queue WHERE photo_id = $4) AS photo_queue_count,
              (SELECT attempts FROM photo_purge_queue WHERE photo_id = $4) AS photo_attempts,
              (SELECT count(*)::int FROM abuse_reports WHERE id = $5) AS abuse_report_count,
              (SELECT count(*)::int FROM recipient_sender_blocks WHERE owner_account_id = $6) AS block_count,
              (SELECT count(*)::int FROM abuse_rate_limits WHERE subject_digest = $7) AS abuse_limit_count`,
      [overdue.rows[0].id, expiredHandoffId, retainedHandoffId, retentionPhotoId, expiredAbuseReportId, historyOwner.rows[0].id, expiredRateSubject]
    );
    try { await access(blockedPhotoPath); retainedRows.rows[0].photo_file = 1; }
    catch { retainedRows.rows[0].photo_file = 0; }
    if (!retainedRows.rows[0].account_count && !retainedRows.rows[0].handoff_count && retainedRows.rows[0].retained_handoff_count === 1 && retainedRows.rows[0].photo_queue_count === 1 && retainedRows.rows[0].photo_attempts > 0 && retainedRows.rows[0].photo_file && !retainedRows.rows[0].abuse_report_count && !retainedRows.rows[0].block_count && !retainedRows.rows[0].abuse_limit_count) break;
    if (Date.now() >= retentionDeadline) break;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  } while (true);
  assert.equal(retainedRows.rows[0].account_count, 0);
  assert.equal(retainedRows.rows[0].handoff_count, 0);
  assert.equal(retainedRows.rows[0].retained_handoff_count, 1);
  assert.equal(retainedRows.rows[0].photo_queue_count, 1);
  assert.ok(retainedRows.rows[0].photo_attempts > 0);
  assert.equal(retainedRows.rows[0].photo_file, 1);
  assert.equal(retainedRows.rows[0].abuse_report_count, 0);
  assert.equal(retainedRows.rows[0].block_count, 0);
  assert.equal(retainedRows.rows[0].abuse_limit_count, 0);
  await rm(blockedPhotoPath, { recursive: true, force: true });
  await pool.query("UPDATE photo_purge_queue SET available_at = clock_timestamp() WHERE photo_id = $1", [retentionPhotoId]);
  const retryDeadline = Date.now() + 75_000;
  let photoRetry;
  do {
    photoRetry = await pool.query("SELECT count(*)::int AS queued FROM photo_purge_queue WHERE photo_id = $1", [retentionPhotoId]);
    try { await access(blockedPhotoPath); photoRetry.rows[0].file_exists = 1; }
    catch { photoRetry.rows[0].file_exists = 0; }
    if (!photoRetry.rows[0].queued && !photoRetry.rows[0].file_exists) break;
    if (Date.now() >= retryDeadline) break;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  } while (true);
  assert.deepEqual(photoRetry.rows[0], { queued: 0, file_exists: 0 });

  process.stdout.write(
    "Registration, account closure and cancellation, immediate erasure, scheduled account and history retention, abuse report encryption, invitation blocking and limits, report/block retention, photo purge retries, authorized JSON/PDF exports, deleted-data exclusion, password recovery, email changes, session revocation, password change, MFA preservation, TOTP activation, password MFA, concurrent recovery-code consumption, TOTP replay rejection, challenge and factor lockout, TOTP reauthentication, security notifications, passkey challenge replay rejection, Google method availability, passwordless accounts, concurrent last-method protection, collaboration, reusable cards, archive and restore, impact-reviewed deletion, preserved multi-card invitations, access revocation after final-card deletion, encrypted photo purge, independent recurring occurrences, future-change propagation, asset loans, important changes, notification retry and receipts, invitation verification, revocation, extension, and expiry verified.\n"
  );
} catch (error) {
  process.stderr.write("Authentication and handoff verification failed. Check the API, database and local mailbox.\n");
  if (process.env.VERIFY_DEBUG === "1") process.stderr.write(String(error?.stack ?? error) + "\n");
  process.exitCode = 1;
} finally {
  if (abuseInvitationIdsForCleanup.size) {
    await pool.query("DELETE FROM abuse_reports WHERE invitation_id = ANY($1::uuid[])", [[...abuseInvitationIdsForCleanup]]).catch(() => {});
  }
  await pool
    .query("DELETE FROM accounts WHERE email = ANY($1)", [syntheticEmails])
    .catch(() => {});
  await Promise.all([...photoIdsForCleanup].map((id) => rm(resolve(photoDirectory, id + ".enc"), { force: true, recursive: true }).catch(() => {})));
  await pool
    .query("DELETE FROM registration_challenges WHERE email = ANY($1)", [addresses])
    .catch(() => {});
  await fetch(mailpitBase + "/messages", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ IDs: Array.from(new Set([
      ...messages,
      ...((await fetch(mailpitBase + "/messages?start=0&limit=50").then((response) => response.json()).then((mailbox) => mailbox.messages ?? []))
        .filter((message) => message.To?.some((recipient) => syntheticEmails.includes(recipient.Address?.toLowerCase())))
        .map((message) => message.ID))
    ])) })
  }).catch(() => {});
  await pool.end();
}
