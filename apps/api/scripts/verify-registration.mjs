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
const addresses = Array.from({ length: 5 }, () => "t04-" + randomUUID() + "@example.invalid");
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
    feeding: [
      { food: "Pienso ficticio", quantity: 80, unit: "g", time: "08:00", preparation: "", storageLocation: "Armario" },
      { food: "Comida húmeda ficticia", quantity: 120, unit: "g", time: "19:30", preparation: "Añadir agua", storageLocation: "Nevera" }
    ],
    walks: [{ time: "09:00", durationMinutes: 25, notes: "Ruta tranquila" }],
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
  const forbiddenUpdate = await fetch(apiBase + "/cards/" + encodeURIComponent(initial.id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: otherCookie },
    body: JSON.stringify({ revision: current.revision, payload: detailedPayload })
  });
  assert.equal(forbiddenUpdate.status, 404);
  return { cardId: initial.id, otherCookie };
}

async function verifyHandoffs(cookie, cardId, otherCookie) {
  const handoffInput = {
    cardIds: [cardId],
    startLocal: "2027-01-15T16:00",
    endLocal: "2027-01-17T11:00",
    timeZone: "Europe/Madrid",
    note: "Nota privada sintética de este relevo",
    recipients: [
      { name: "Ana Ejemplo", email: "ana-t06@example.invalid" },
      { name: "Luis Ejemplo", email: "luis-t06@example.invalid" }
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
  assert.equal(privateRows.rows.some((row) => row.name_ciphertext.includes("Ana Ejemplo") || row.email_ciphertext.includes("ana-t06@example.invalid")), false);
  const unchangedCard = await fetch(apiBase + "/cards/" + encodeURIComponent(cardId), { headers: { Cookie: cookie } });
  assert.equal(unchangedCard.status, 200);
  assert.equal((await unchangedCard.json()).payload.name, "Lilo");
  assert.equal((await fetch(apiBase + "/handoffs")).status, 401);
  assert.equal((await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id), { headers: { Cookie: otherCookie } })).status, 404);

  const fieldsResponse = await fetch(apiBase + "/handoffs/" + encodeURIComponent(draft.id) + "/fields", { headers: { Cookie: cookie } });
  assert.equal(fieldsResponse.status, 200);
  const fieldCards = await fieldsResponse.json();
  const availableFields = fieldCards[0].fields;
  assert.ok(availableFields.some((field) => field.path === "access.code" && field.protectedUntilStart));
  assert.ok(availableFields.some((field) => field.path === "feeding.quantity" && !field.protectedUntilStart));

  const selections = [
    { recipientId: draft.recipients[0].id, cards: [{ cardId, fields: ["name", "feeding.quantity", "feeding.unit", "feeding.time", "access.code", "access.keyLocation"] }] },
    { recipientId: draft.recipients[1].id, cards: [{ cardId, fields: ["name", "feeding.quantity", "feeding.time"] }] }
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
  assert.deepEqual(before.payload.feeding.map((meal) => [meal.quantity, meal.unit, meal.time]), [[80, "g", "08:00"], [120, "g", "19:30"]]);
  assert.equal(JSON.stringify(before).includes("CODIGO-SINTETICO-123"), false);
  assert.equal(JSON.stringify(before).includes("Buzón ficticio de pruebas"), false);
  assert.ok(before.withheld.some((field) => field.path === "access.code" && field.availableAt === new Date(draft.startsAt).toISOString()));
  assert.equal(during.payload.access.code, "CODIGO-SINTETICO-123");
  assert.equal(during.payload.access.keyLocation, "Buzón ficticio de pruebas");
  assert.equal(JSON.stringify(during).includes("ALARMA-SINTETICA-987"), false);
  assert.equal(JSON.stringify(previews[1].during).includes("CODIGO-SINTETICO-123"), false);
  assert.equal(JSON.stringify(previews[1].during).includes("Buzón ficticio de pruebas"), false);
  assert.deepEqual(Object.keys(previews[0].before.cards[0].payload), ["name", "feeding"]);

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

  for (const method of ["PATCH", "PUT"]) {
    const preflight = await fetch(apiBase + "/handoffs", {
      method: "OPTIONS",
      headers: {
        Origin: process.env.WEB_ORIGIN ?? "http://127.0.0.1:3000",
        "Access-Control-Request-Method": method,
        "Access-Control-Request-Headers": "content-type"
      }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
    assert.match(preflight.headers.get("access-control-allow-methods") ?? "", new RegExp(`\\b${method}\\b`));
  }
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
  const cardFixture = await verifyCards(initialCookie);
  await verifyHandoffs(initialCookie, cardFixture.cardId, cardFixture.otherCookie);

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
    "Registration, card, draft and preview verified: per-recipient field isolation, immutable encrypted snapshots, access-code time gate, calendar validation and stale revisions.\n"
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
