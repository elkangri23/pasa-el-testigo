import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { isAbsolute, relative, resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

const require = createRequire(resolve(process.cwd(), "apps/api/scripts/verify-registration.mjs"));
const sharp = require("sharp");

const workloadApiBase = (process.env.PERF_BASE_URL ?? "http://127.0.0.1:3303/api/v1").replace(/\/$/, "");
let apiBase = (process.env.PERF_SETUP_BASE_URL ?? workloadApiBase).replace(/\/$/, "");
const mailpitBase = (process.env.PERF_MAILPIT_URL ?? "http://127.0.0.1:3825/api/v1").replace(/\/$/, "");
const accountCount = Number(process.env.PERF_ACCOUNT_COUNT ?? 100);
const cardsPerAccount = Number(process.env.PERF_CARDS_PER_ACCOUNT ?? 10);
const handoffsPerAccount = Number(process.env.PERF_HANDOFFS_PER_ACCOUNT ?? 5);
const durationSeconds = Number(process.env.PERF_DURATION_SECONDS ?? 15);
const warmupSeconds = Number(process.env.PERF_WARMUP_SECONDS ?? 0);
const ratePerSecond = Number(process.env.PERF_RATE_PER_SECOND ?? 10);
const maxConcurrency = Number(process.env.PERF_MAX_CONCURRENCY ?? 50);
const fullFlowMode = process.env.PERF_FULL_FLOW === "1";

for (const [label, value] of Object.entries({ PERF_ACCOUNT_COUNT: accountCount, PERF_CARDS_PER_ACCOUNT: cardsPerAccount, PERF_HANDOFFS_PER_ACCOUNT: handoffsPerAccount, PERF_DURATION_SECONDS: durationSeconds, PERF_WARMUP_SECONDS: warmupSeconds, PERF_RATE_PER_SECOND: ratePerSecond, PERF_MAX_CONCURRENCY: maxConcurrency })) {
  if (!Number.isFinite(value) || value < (label === "PERF_WARMUP_SECONDS" ? 0 : 1)) throw new Error(`${label} no tiene un valor válido.`);
}
if (fullFlowMode && cardsPerAccount < handoffsPerAccount * 2) throw new Error("PERF_FULL_FLOW requiere dos fichas distintas por borrador.");

async function jsonRequest(path, { method = "GET", cookie, body, headers = {} } = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) throw new Error(`${method} ${path} devolvió ${response.status}.`);
  if (response.status === 204) return { response };
  return { response, data: await response.json() };
}

async function verificationCode(email) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const listResponse = await fetch(`${mailpitBase}/messages?start=0&limit=50`);
    if (!listResponse.ok) throw new Error(`Mailpit devolvió ${listResponse.status}.`);
    const mailbox = await listResponse.json();
    const message = mailbox.messages.find((item) => item.To?.some((recipient) => recipient.Address?.toLowerCase() === email));
    if (message) {
      const messageResponse = await fetch(`${mailpitBase}/message/${encodeURIComponent(message.ID)}`);
      if (!messageResponse.ok) throw new Error(`No se pudo leer el mensaje sintético (${messageResponse.status}).`);
      const content = await messageResponse.json();
      const code = /\b(\d{8})\b/.exec(content.Text ?? "")?.[1];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("No llegó el código sintético de registro a Mailpit.");
}

async function invitationFlowSmoke(owner) {
  const handoff = owner.handoffs[0];
  const publishPreviews = [];
  for (const recipient of handoff.recipients) {
    const previewStarted = performance.now();
    const preview = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/preview`, {
      method: "POST",
      cookie: owner.cookie,
      body: { revision: handoff.revision, recipientId: recipient.id }
    });
    publishPreviews.push({ elapsedMs: Number((performance.now() - previewStarted).toFixed(2)), status: preview.response.status });
  }

  const publishStarted = performance.now();
  const published = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/publish`, {
    method: "POST",
    cookie: owner.cookie,
    headers: { "Idempotency-Key": randomUUID() },
    body: { revision: handoff.revision }
  });
  const publishMs = Number((performance.now() - publishStarted).toFixed(2));
  const invitation = published.data.invitations?.[0];
  if (!invitation?.url) throw new Error("La publicación sintética no devolvió un enlace de invitación.");
  const token = invitation.url.split("/").at(-1);

  const challengeStarted = performance.now();
  const challenge = await jsonRequest("/invitations/challenge", { method: "POST", body: { token } });
  const challengeMs = Number((performance.now() - challengeStarted).toFixed(2));
  const recipient = handoff.recipients.find((item) => item.id === invitation.recipientId) ?? handoff.recipients[0];
  const code = await verificationCode(recipient.email);

  const verifyStarted = performance.now();
  const verified = await fetch(`${apiBase}/invitations/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, challengeId: challenge.data.challengeId, code }),
    signal: AbortSignal.timeout(20_000)
  });
  const verifyMs = Number((performance.now() - verifyStarted).toFixed(2));
  if (verified.status !== 204) throw new Error(`La verificación sintética devolvió ${verified.status}.`);
  const cookie = verified.headers.getSetCookie().find((item) => item.startsWith("pasa_invitacion="))?.split(";")[0];
  if (!cookie) throw new Error("La verificación no devolvió sesión de invitación.");

  const photoHistoryAndRevocation = [];
  if (process.env.PERF_PHOTO_REVOKE_SMOKE === "1") {
    const invitationView = await jsonRequest("/invitation/view", { cookie });
    const photoId = invitationView.data.cards?.[0]?.payload?.photo?.id;
    if (!photoId) throw new Error("La invitación sintética no proyectó la foto preparada.");
    const photoPath = `/invitation/photos/${encodeURIComponent(photoId)}`;
    const beforeStarted = performance.now();
    const before = await fetch(`${apiBase}${photoPath}`, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(20_000) });
    const originalBytes = await before.arrayBuffer();
    photoHistoryAndRevocation.push({ name: "GET foto compartida en v1", status: before.status, elapsedMs: Number((performance.now() - beforeStarted).toFixed(2)), bytes: originalBytes.byteLength });
    if (before.status !== 200) throw new Error(`La lectura autorizada de la foto devolvió ${before.status}.`);

    const card = owner.cards[handoff.firstCardIndex];
    const replacementBytes = await createPhotoInput(100 * 1024, 512, "jpeg");
    const replacementForm = new FormData();
    replacementForm.append("photo", new Blob([replacementBytes], { type: "image/jpeg" }), "synthetic-history-replacement.jpg");
    const replaceStarted = performance.now();
    const replacementResponse = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/photo`, {
      method: "POST", headers: { Cookie: owner.cookie }, body: replacementForm, signal: AbortSignal.timeout(20_000)
    });
    const replacement = replacementResponse.ok ? await replacementResponse.json() : null;
    photoHistoryAndRevocation.push({ name: "POST reemplazar foto de la ficha fuente", status: replacementResponse.status, elapsedMs: Number((performance.now() - replaceStarted).toFixed(2)) });
    if (replacementResponse.status !== 201 || !replacement?.id || replacement.id === photoId) throw new Error(`La sustitución sintética de foto devolvió ${replacementResponse.status}.`);

    const historicalView = await jsonRequest("/invitation/view", { cookie });
    if (historicalView.data.version !== 1 || historicalView.data.cards?.[0]?.payload?.photo?.id !== photoId) {
      throw new Error("La vista de invitación dejó de apuntar a la foto histórica de v1.");
    }
    const historicalStarted = performance.now();
    const historicalRead = await fetch(`${apiBase}${photoPath}`, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(20_000) });
    const historicalBytes = await historicalRead.arrayBuffer();
    photoHistoryAndRevocation.push({ name: "GET foto histórica de v1 tras actualizar ficha fuente", status: historicalRead.status, elapsedMs: Number((performance.now() - historicalStarted).toFixed(2)), bytes: historicalBytes.byteLength });
    if (historicalRead.status !== 200 || historicalBytes.byteLength !== originalBytes.byteLength) throw new Error(`La foto histórica de v1 dejó de estar disponible (${historicalRead.status}).`);

    const replacementPath = `/invitation/photos/${encodeURIComponent(replacement.id)}`;
    const replacementRead = await fetch(`${apiBase}${replacementPath}`, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(20_000) });
    await replacementRead.arrayBuffer();
    photoHistoryAndRevocation.push({ name: "GET foto nueva aún no compartida", status: replacementRead.status });
    if (replacementRead.status !== 401) throw new Error(`La nueva foto no compartida devolvió ${replacementRead.status}, no 401.`);

    const invitationId = published.data.invitations.find((item) => item.recipientId === recipient.id)?.id;
    if (!invitationId) throw new Error("No se encontró la invitación publicada para el receptor de la foto.");
    const revokeStarted = performance.now();
    const revoked = await fetch(`${apiBase}/handoffs/${encodeURIComponent(handoff.id)}/invitations/${encodeURIComponent(invitationId)}/revoke`, {
      method: "POST", headers: { Cookie: owner.cookie }, signal: AbortSignal.timeout(20_000)
    });
    photoHistoryAndRevocation.push({ name: "POST retirar acceso a la invitación", status: revoked.status, elapsedMs: Number((performance.now() - revokeStarted).toFixed(2)) });
    if (revoked.status !== 204) throw new Error(`La revocación sintética devolvió ${revoked.status}.`);

    const afterStarted = performance.now();
    const after = await fetch(`${apiBase}${photoPath}`, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(20_000) });
    await after.arrayBuffer();
    photoHistoryAndRevocation.push({ name: "GET foto histórica tras retirar acceso", status: after.status, elapsedMs: Number((performance.now() - afterStarted).toFixed(2)) });
    if (after.status !== 401) throw new Error(`La lectura de foto después de revocar devolvió ${after.status}, no 401.`);
  }

  const receiptStarted = performance.now();
  const receipt = process.env.PERF_PHOTO_REVOKE_SMOKE === "1"
    ? null
    : await jsonRequest("/invitation/receipts", { method: "POST", cookie, body: { version: 1 } });
  const receiptMs = Number((performance.now() - receiptStarted).toFixed(2));
  process.stdout.write(JSON.stringify({ kind: process.env.PERF_PHOTO_REVOKE_SMOKE === "1" ? "photo-history-revocation-smoke" : "invitation-flow-smoke", publishPreviews, operations: [
    { name: "POST /handoffs/:id/publish", status: published.response.status, elapsedMs: publishMs },
    { name: "POST /invitations/challenge", status: challenge.response.status, elapsedMs: challengeMs },
    { name: "POST /invitations/verify", status: verified.status, elapsedMs: verifyMs },
    ...photoHistoryAndRevocation,
    ...(receipt ? [{ name: "POST /invitation/receipts", status: receipt.response.status, elapsedMs: receiptMs }] : [])
  ] }) + "\n");
}

async function createOwner(ownerIndex) {
  const email = `perf-${ownerIndex}-${randomUUID()}@example.invalid`;
  const password = `Perf-${randomBytes(36).toString("base64url")}!a1`;
  const registration = await jsonRequest("/accounts", { method: "POST", body: { email } });
  const challengeId = registration.data.challengeId;
  const code = await verificationCode(email);
  const verification = await jsonRequest("/accounts/verification", {
    method: "POST",
    body: { email, challengeId, code, password }
  });
  const cookie = verification.response.headers.getSetCookie().find((item) => item.startsWith("pasa_sesion="))?.split(";")[0];
  if (!cookie) throw new Error("El registro sintético no devolvió la cookie de sesión.");

  const cards = [];
  for (let cardIndex = 0; cardIndex < cardsPerAccount; cardIndex++) {
    const created = await jsonRequest("/cards", {
      method: "POST",
      cookie,
      body: { subtype: "dog", payload: { name: `Ficha sintética ${ownerIndex}-${cardIndex}`, feeding: [], walks: [], leashLocation: "", veterinarians: {} } }
    });
    cards.push(created.data);
  }
  if (process.env.PERF_PHOTO_REVOKE_SMOKE === "1") {
    const photo = await createPhotoInput(100 * 1024, 512, "jpeg");
    const form = new FormData();
    form.append("photo", new Blob([photo], { type: "image/jpeg" }), "synthetic-revocation.jpg");
    const uploaded = await fetch(`${apiBase}/cards/${encodeURIComponent(cards[0].id)}/photo`, {
      method: "POST", headers: { Cookie: cookie }, body: form, signal: AbortSignal.timeout(20_000)
    });
    if (uploaded.status !== 201) throw new Error(`La carga de foto para revocación devolvió ${uploaded.status}.`);
  }

  const handoffs = [];
  for (let handoffIndex = 0; handoffIndex < handoffsPerAccount; handoffIndex++) {
    const firstCardIndex = handoffIndex * 2;
    if (!cards[firstCardIndex + 1]) throw new Error("Cada relevo sintético necesita dos fichas propias.");
    const recipients = [0, 1].map((recipientIndex) => ({
      name: `Receptor sintético ${recipientIndex + 1}`,
      email: `receptor-${ownerIndex}-${handoffIndex}-${recipientIndex}@example.invalid`
    }));
    const created = await jsonRequest("/handoffs", {
      method: "POST",
      cookie,
      body: {
        cardIds: cards.slice(firstCardIndex, firstCardIndex + 2).map((card) => card.id),
        startLocal: "2030-01-15T10:00",
        endLocal: "2030-01-15T12:00",
        timeZone: "Europe/Madrid",
        note: "Dato sintético de carga; no usar para cuidados reales.",
        exchange: {},
        recipients
      }
    });
    const handoff = created.data;
    const selectedCardOffsets = fullFlowMode ? [0, 1] : [0];
    const selections = handoff.recipients.map((recipient) => ({
      recipientId: recipient.id,
      cards: selectedCardOffsets.map((cardOffset) => ({
        cardId: cards[firstCardIndex + cardOffset].id,
        fields: process.env.PERF_PHOTO_REVOKE_SMOKE === "1" && cardOffset === 0 ? ["name", "photo"] : ["name"],
        importantFields: []
      }))
    }));
    const selected = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/selections`, {
      method: "PUT",
      cookie,
      body: { revision: handoff.revision, selections }
    });
    handoffs.push({ ...selected.data, previewRecipientId: selected.data.recipients[0].id, firstCardIndex });
  }
  return { cookie, cards, handoffs };
}

async function prepareFullFlowFixtures(targetHandoffCount) {
  const allHandoffs = fixture.flatMap((owner) => owner.handoffs.map((handoff) => ({ owner, handoff })));
  const targetHandoffs = allHandoffs.slice(0, targetHandoffCount);
  const draftHandoffs = allHandoffs.slice(targetHandoffCount);
  if (targetHandoffs.length !== targetHandoffCount || draftHandoffs.length === 0) {
    throw new Error("El perfil completo necesita relevos publicados y un grupo de borradores para vistas previas.");
  }

  process.stderr.write(`Preparando ${targetHandoffs.length} relevos publicados con sesiones de recepción y ${draftHandoffs.length} borradores para vistas previas.\n`);
  for (let index = 0; index < targetHandoffs.length; index++) {
    const { owner, handoff } = targetHandoffs[index];
    for (const recipient of handoff.recipients) {
      await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/preview`, {
        method: "POST", cookie: owner.cookie,
        body: { revision: handoff.revision, recipientId: recipient.id }
      });
    }
    const published = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/publish`, {
      method: "POST", cookie: owner.cookie,
      headers: { "Idempotency-Key": randomUUID() },
      body: { revision: handoff.revision }
    });
    const invitationByRecipient = new Map((published.data.invitations ?? []).map((invitation) => [invitation.recipientId, invitation]));
    const invitationSessions = [];
    for (const recipient of handoff.recipients) {
      const invitation = invitationByRecipient.get(recipient.id);
      if (!invitation?.url) throw new Error("Una publicación de preparación no devolvió las invitaciones esperadas.");
      const token = invitation.url.split("/").at(-1);
      const challenge = await jsonRequest("/invitations/challenge", { method: "POST", body: { token } });
      const code = await verificationCode(recipient.email);
      const verified = await fetch(`${apiBase}/invitations/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, challengeId: challenge.data.challengeId, code }),
        signal: AbortSignal.timeout(20_000)
      });
      if (verified.status !== 204) throw new Error(`La verificación de preparación devolvió ${verified.status}.`);
      const cookie = verified.headers.getSetCookie().find((item) => item.startsWith("pasa_invitacion="))?.split(";")[0];
      if (!cookie) throw new Error("La preparación no recibió una sesión de invitación.");
      invitationSessions.push({ cookie, version: 3 });
    }
    handoff.invitationSessions = invitationSessions;

    for (const historyVersion of [2, 3]) {
      for (const cardOffset of [0, 1]) {
        const cardIndex = handoff.firstCardIndex + cardOffset;
        const card = owner.cards[cardIndex];
        const changedCard = await jsonRequest(`/cards/${encodeURIComponent(card.id)}`, {
          method: "PATCH", cookie: owner.cookie,
          body: { revision: card.revision, payload: { ...card.payload, name: `${card.payload.name} · versión ${historyVersion} sintética` } }
        });
        owner.cards[cardIndex] = changedCard.data;
      }
      const historyPreview = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/changes/preview`, { method: "POST", cookie: owner.cookie });
      if (!historyPreview.data.previewHash || !historyPreview.data.invitations?.length) {
        throw new Error(`No se generó la vista previa de la versión histórica ${historyVersion}.`);
      }
      const historyPublish = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/changes/publish`, {
        method: "POST", cookie: owner.cookie, body: { previewHash: historyPreview.data.previewHash }
      });
      if (historyPublish.response.status !== 201) throw new Error(`La publicación histórica v${historyVersion} devolvió ${historyPublish.response.status}.`);
    }

    for (const cardOffset of [0, 1]) {
      const cardIndex = handoff.firstCardIndex + cardOffset;
      const card = owner.cards[cardIndex];
      const changedCard = await jsonRequest(`/cards/${encodeURIComponent(card.id)}`, {
        method: "PATCH", cookie: owner.cookie,
        body: { revision: card.revision, payload: { ...card.payload, name: `${card.payload.name} · versión 4 sintética` } }
      });
      owner.cards[cardIndex] = changedCard.data;
    }
    const changesPreview = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/changes/preview`, { method: "POST", cookie: owner.cookie });
    if (!changesPreview.data.previewHash || !changesPreview.data.invitations?.length) {
      throw new Error("No se generó una vista previa de cambio para la publicación sintética.");
    }
    handoff.changePreviewHash = changesPreview.data.previewHash;
    if ((index + 1) % 25 === 0 || index + 1 === targetHandoffs.length) {
      process.stderr.write(`Relevos publicados y verificados: ${index + 1}/${targetHandoffs.length}.\n`);
    }
  }
  return { targetHandoffs, draftHandoffs };
}

function makeRouteSamples() {
  return [
    { name: "GET /handoffs/summary", weight: 60, samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "GET /cards", weight: 15, samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "POST /handoffs/:id/preview", weight: 10, samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "GET /handoffs/:id", weight: 15, samples: [], errors: 0, failures: [], statusCodes: new Map() }
  ];
}

function percentile(values, percentileValue) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.ceil(percentileValue * sorted.length) - 1].toFixed(2));
}

const fixture = [];
let fullFlowFixtures;
process.stderr.write(`Preparando ${accountCount} cuentas sintéticas, ${accountCount * cardsPerAccount} fichas y ${accountCount * handoffsPerAccount} borradores con dos receptores cada uno.\n`);
for (let ownerIndex = 0; ownerIndex < accountCount; ownerIndex++) {
  fixture.push(await createOwner(ownerIndex));
  if ((ownerIndex + 1) % 10 === 0 || ownerIndex + 1 === accountCount) process.stderr.write(`Cuentas preparadas: ${ownerIndex + 1}/${accountCount}.\n`);
}
if (process.env.PERF_CAPTURE_OWNER_SESSION_PATH) {
  const sessionPath = resolve(process.env.PERF_CAPTURE_OWNER_SESSION_PATH);
  const relativePath = relative(resolve(process.cwd()), sessionPath);
  if (!isAbsolute(process.env.PERF_CAPTURE_OWNER_SESSION_PATH) || (relativePath !== ".." && !relativePath.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`))) {
    throw new Error("PERF_CAPTURE_OWNER_SESSION_PATH debe ser una ruta absoluta fuera del repositorio.");
  }
  await writeFile(sessionPath, `${fixture[0].cookie}\n`, { flag: "wx", mode: 0o600 });
  process.stderr.write("Cookie de cuenta sintética capturada fuera del repositorio.\n");
}

function nextTarget(route, index) {
  const owner = fixture[index % fixture.length];
  const handoff = owner.handoffs[Math.floor(index / fixture.length) % owner.handoffs.length];
  if (route.name === "GET /handoffs/summary") return { path: "/handoffs/summary", cookie: owner.cookie };
  if (route.name === "GET /cards") return { path: "/cards", cookie: owner.cookie };
  if (route.name === "POST /handoffs/:id/preview") return {
    path: `/handoffs/${encodeURIComponent(handoff.id)}/preview`,
    cookie: owner.cookie,
    method: "POST",
    body: { revision: handoff.revision, recipientId: handoff.previewRecipientId }
  };
  return { path: `/handoffs/${encodeURIComponent(handoff.id)}`, cookie: owner.cookie };
}

async function runPhase({ seconds, capture, runNumber, rate = ratePerSecond }) {
  const routeResults = makeRouteSamples();
  let inFlight = 0;
  let maximumInFlight = 0;
  let missedStarts = 0;
  let completed = 0;
  let routeCursor = 0;
  const counters = { runNumber, phase: capture ? "medición" : "calentamiento", plannedSeconds: seconds, plannedRatePerSecond: rate };
  const started = performance.now();
  const cpuStart = process.cpuUsage();
  let maxRssBytes = process.memoryUsage().rss;
  const sampler = setInterval(() => { maxRssBytes = Math.max(maxRssBytes, process.memoryUsage().rss); }, 250);

  function chooseRoute() {
    const bucket = Math.random() * 100;
    let accumulated = 0;
    const selected = routeResults.find((route) => (accumulated += route.weight) > bucket) ?? routeResults.at(-1);
    return selected;
  }

  async function send(route, targetIndex) {
    const target = nextTarget(route, targetIndex);
    const startedRequest = performance.now();
    try {
      const response = await fetch(`${apiBase}${target.path}`, {
        method: target.method ?? "GET",
        headers: { Cookie: target.cookie, ...(target.body ? { "Content-Type": "application/json" } : {}) },
        ...(target.body ? { body: JSON.stringify(target.body) } : {}),
        signal: AbortSignal.timeout(10_000)
      });
      await response.arrayBuffer();
      if (capture) {
        route.samples.push(performance.now() - startedRequest);
        route.statusCodes.set(response.status, (route.statusCodes.get(response.status) ?? 0) + 1);
        if (!response.ok) {
          route.errors++;
          if (route.failures.length < 10) route.failures.push({ status: response.status });
        }
      }
    } catch {
      if (capture) {
        route.samples.push(performance.now() - startedRequest);
        route.errors++;
      if (route.failures.length < 10) route.failures.push({ error: "transport" });
      }
    } finally {
      inFlight--;
      completed++;
    }
  }

  const intervalMs = 1000 / rate;
  for (let plannedAt = 0; plannedAt < seconds * 1000; plannedAt += intervalMs) {
    const remaining = started + plannedAt - performance.now();
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
    if (inFlight >= maxConcurrency) { missedStarts++; continue; }
    inFlight++;
    maximumInFlight = Math.max(maximumInFlight, inFlight);
    void send(chooseRoute(), routeCursor++);
  }
  while (inFlight > 0) await new Promise((resolve) => setTimeout(resolve, 10));
  clearInterval(sampler);
  if (!capture) return;

  const cpu = process.cpuUsage(cpuStart);
  const elapsedSeconds = (performance.now() - started) / 1000;
  process.stdout.write(JSON.stringify({
    ...counters,
    observed: {
      elapsedSeconds: Number(elapsedSeconds.toFixed(2)),
      completed,
      requestsPerSecond: Number((completed / elapsedSeconds).toFixed(2)),
      missedStarts,
      maximumInFlight,
      maxRssMiB: Number((maxRssBytes / 1024 / 1024).toFixed(1)),
      cpuMs: Number(((cpu.user + cpu.system) / 1000).toFixed(1))
    },
    operations: routeResults.map((route) => ({
      route: route.name,
      requests: route.samples.length,
      p50Ms: percentile(route.samples, 0.5),
      p95Ms: percentile(route.samples, 0.95),
      p99Ms: percentile(route.samples, 0.99),
      errors: route.errors,
      failures: route.failures,
      statusCodes: Object.fromEntries([...route.statusCodes.entries()].sort((a, b) => a[0] - b[0]))
    }))
  }) + "\n");
}

async function runFullFlowPhase({ seconds, capture, runNumber, rate = ratePerSecond, requestOffset = 0 }) {
  const routeResults = [
    { name: "GET /handoffs/summary", samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "GET /cards", samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "POST /handoffs/:id/preview", samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "POST /invitation/receipts", samples: [], errors: 0, failures: [], statusCodes: new Map() },
    { name: "POST /handoffs/:id/changes/publish", samples: [], errors: 0, failures: [], statusCodes: new Map() }
  ];
  const byName = new Map(routeResults.map((route) => [route.name, route]));
  const fullSchedule = [
    routeResults[2], routeResults[0], routeResults[2], routeResults[1], routeResults[4],
    routeResults[3], routeResults[0], routeResults[3],
    ...Array(10).fill(routeResults[0]), routeResults[1], routeResults[1]
  ];
  const warmupSchedule = [
    ...Array(12).fill(routeResults[0]), ...Array(3).fill(routeResults[1]), ...Array(5).fill(routeResults[2])
  ];
  let inFlight = 0;
  let maximumInFlight = 0;
  let missedStarts = 0;
  let completed = 0;
  const publishPromises = new Map();
  const started = performance.now();
  const cpuStart = process.cpuUsage();
  let maxRssBytes = process.memoryUsage().rss;
  const sampler = setInterval(() => { maxRssBytes = Math.max(maxRssBytes, process.memoryUsage().rss); }, 250);

  async function send(route, requestIndex) {
    const globalRequestIndex = requestOffset + requestIndex;
    const cycle = Math.floor(globalRequestIndex / 20);
    const slot = globalRequestIndex % 20;
    const owner = fixture[cycle % fixture.length];
    let path;
    let method = "GET";
    let cookie;
    let body;
    let dependency;

    if (route === byName.get("GET /handoffs/summary")) {
      path = "/handoffs/summary";
      cookie = owner.cookie;
    } else if (route === byName.get("GET /cards")) {
      path = "/cards";
      cookie = owner.cookie;
    } else if (route === byName.get("POST /handoffs/:id/preview")) {
      const previewOffset = capture && slot === 2 ? 1 : 0;
      const draftIndex = capture ? (cycle * 2 + previewOffset) % fullFlowFixtures.draftHandoffs.length : cycle % fullFlowFixtures.draftHandoffs.length;
      const { owner: draftOwner, handoff } = fullFlowFixtures.draftHandoffs[draftIndex];
      path = `/handoffs/${encodeURIComponent(handoff.id)}/preview`;
      method = "POST";
      cookie = draftOwner.cookie;
      body = { revision: handoff.revision, recipientId: handoff.recipients[slot % handoff.recipients.length].id };
    } else {
      const { owner: handoffOwner, handoff } = fullFlowFixtures.targetHandoffs[cycle];
      if (route === byName.get("POST /invitation/receipts")) {
        path = "/invitation/receipts";
        method = "POST";
        cookie = handoff.invitationSessions[slot === 5 ? 0 : 1].cookie;
        body = { version: 4 };
        dependency = publishPromises.get(cycle);
      } else {
        path = `/handoffs/${encodeURIComponent(handoff.id)}/changes/publish`;
        method = "POST";
        cookie = handoffOwner.cookie;
        body = { previewHash: handoff.changePreviewHash };
      }
    }

    const sentAt = performance.now();
    const attributionPhase = (capture ? String(runNumber) : `calentamiento-${runNumber}`)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 32);
    try {
      if (dependency && !(await dependency)) throw new Error("La publicación previa del ciclo no terminó correctamente.");
      const response = await fetch(`${apiBase}${path}`, {
        method,
        headers: { Cookie: cookie, "X-Performance-Phase": attributionPhase, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10_000)
      });
      const responseBody = await response.arrayBuffer();
      if (capture) {
        route.samples.push(performance.now() - sentAt);
        route.statusCodes.set(response.status, (route.statusCodes.get(response.status) ?? 0) + 1);
        if (!response.ok) {
          route.errors++;
          if (route.failures.length < 10) {
            let errorClass;
            try { errorClass = JSON.parse(Buffer.from(responseBody).toString("utf8")).error; } catch {}
            route.failures.push({ status: response.status, ...(typeof errorClass === "string" ? { error: errorClass } : {}) });
          }
        }
      }
      return response.ok;
    } catch {
      if (capture) {
        route.samples.push(performance.now() - sentAt);
        route.errors++;
        if (route.failures.length < 10) route.failures.push({ error: "transport" });
      }
      return false;
    } finally {
      inFlight--;
      completed++;
    }
  }

  const schedule = capture ? fullSchedule : warmupSchedule;
  const intervalMs = 1000 / rate;
  for (let requestIndex = 0; requestIndex < seconds * rate; requestIndex++) {
    const remaining = started + requestIndex * intervalMs - performance.now();
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
    const globalRequestIndex = requestOffset + requestIndex;
    const route = schedule[globalRequestIndex % 20];
    const cycle = Math.floor(globalRequestIndex / 20);
    if (inFlight >= maxConcurrency) {
      missedStarts++;
      if (route === byName.get("POST /handoffs/:id/changes/publish")) publishPromises.set(cycle, Promise.resolve(false));
      continue;
    }
    inFlight++;
    maximumInFlight = Math.max(maximumInFlight, inFlight);
    const task = send(route, requestIndex);
    if (route === byName.get("POST /handoffs/:id/changes/publish")) {
      publishPromises.set(cycle, task);
    }
    void task;
  }
  while (inFlight > 0) await new Promise((resolve) => setTimeout(resolve, 10));
  clearInterval(sampler);
  if (!capture) return;

  const cpu = process.cpuUsage(cpuStart);
  const elapsedSeconds = (performance.now() - started) / 1000;
  process.stdout.write(JSON.stringify({
    runNumber,
    phase: "medición",
    plannedSeconds: seconds,
    plannedRatePerSecond: rate,
    requestOffset,
    plannedMix: { summary: 60, cards: 15, preview: 10, firstReceipt: 10, publish: 5 },
    observed: {
      elapsedSeconds: Number(elapsedSeconds.toFixed(2)),
      completed,
      requestsPerSecond: Number((completed / elapsedSeconds).toFixed(2)),
      missedStarts,
      maximumInFlight,
      maxRssMiB: Number((maxRssBytes / 1024 / 1024).toFixed(1)),
      cpuMs: Number(((cpu.user + cpu.system) / 1000).toFixed(1))
    },
    operations: routeResults.map((route) => ({
      route: route.name,
      requests: route.samples.length,
      p50Ms: percentile(route.samples, 0.5),
      p95Ms: percentile(route.samples, 0.95),
      p99Ms: percentile(route.samples, 0.99),
      errors: route.errors,
      failures: route.failures,
      statusCodes: Object.fromEntries([...route.statusCodes.entries()].sort((a, b) => a[0] - b[0]))
    }))
  }) + "\n");
}

async function createPhotoInput(targetBytes, width, format) {
  const height = width;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 3;
      const blockX = Math.floor(x / 32);
      const blockY = Math.floor(y / 32);
      raw[offset] = blockX % 256;
      raw[offset + 1] = blockY % 256;
      raw[offset + 2] = (blockX + blockY) % 256;
    }
  }
  let encoded;
  if (format === "png") {
    encoded = await sharp(raw, { raw: { width, height, channels: 3 } }).png({ compressionLevel: 9 }).toBuffer();
  } else {
    for (let quality = 95; quality >= 10; quality -= 5) {
      const image = sharp(raw, { raw: { width, height, channels: 3 } });
      encoded = format === "webp" ? await image.webp({ quality }).toBuffer() : await image.jpeg({ quality }).toBuffer();
      if (encoded.length <= targetBytes) break;
    }
  }
  if (!encoded || encoded.length > targetBytes) throw new Error(`No se pudo generar la foto sintética de ${targetBytes} bytes.`);
  const padded = Buffer.alloc(targetBytes);
  encoded.copy(padded);
  return padded;
}

async function photoSweep(owner) {
  const targets = [
    { label: "100 KiB", bytes: 100 * 1024, width: 512 },
    { label: "1 MiB", bytes: 1024 * 1024, width: 1024 },
    { label: "4 MiB", bytes: 4 * 1024 * 1024, width: 2048 },
    { label: "cerca de 5 MiB", bytes: 5 * 1024 * 1024 - 1024, width: 2048 }
  ];
  const formats = [
    { id: "jpeg", mimeType: "image/jpeg", extension: "jpg" },
    { id: "png", mimeType: "image/png", extension: "png" },
    { id: "webp", mimeType: "image/webp", extension: "webp" }
  ];
  const repetitions = Number(process.env.PERF_PHOTO_REPETITIONS ?? 3);
  if (!Number.isSafeInteger(repetitions) || repetitions < 1) throw new Error("PERF_PHOTO_REPETITIONS debe ser un entero positivo.");
  const requiredPhotoCards = targets.length * formats.length * repetitions;
  if (owner.cards.length < requiredPhotoCards + 1) {
    throw new Error(`La pasada requiere ${requiredPhotoCards + 1} fichas sintéticas; PERF_CARDS_PER_ACCOUNT no alcanza.`);
  }
  const results = [];
  const initialRss = process.memoryUsage().rss;
  let maximumRss = initialRss;
  const sampleRss = setInterval(() => { maximumRss = Math.max(maximumRss, process.memoryUsage().rss); }, 100);
  let cardIndex = 0;
  for (const format of formats) {
    for (const target of targets) {
      for (let repetition = 1; repetition <= repetitions; repetition++) {
        const card = owner.cards[cardIndex++];
        const bytes = await createPhotoInput(target.bytes, target.width, format.id);
        const form = new FormData();
        form.append("photo", new Blob([bytes], { type: format.mimeType }), `synthetic-${format.id}-${target.label}-${repetition}.${format.extension}`);
        const uploadStarted = performance.now();
        const uploaded = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/photo`, {
          method: "POST",
          headers: { Cookie: owner.cookie },
          body: form,
          signal: AbortSignal.timeout(60_000)
        });
        const uploadMs = performance.now() - uploadStarted;
        if (uploaded.status !== 201) throw new Error(`La carga sintética ${format.id} ${target.label} n.º ${repetition} devolvió ${uploaded.status}.`);
        const metadata = await uploaded.json();
        const readStarted = performance.now();
        const read = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/photo/${encodeURIComponent(metadata.id)}`, {
          headers: { Cookie: owner.cookie },
          signal: AbortSignal.timeout(60_000)
        });
        const readBytes = await read.arrayBuffer();
        const downloadMs = performance.now() - readStarted;
        if (!read.ok) throw new Error(`La descarga sintética ${format.id} ${target.label} n.º ${repetition} devolvió ${read.status}.`);
        results.push({ format: format.id, repetition, size: target.label, inputBytes: bytes.length, storedBytes: metadata.sizeBytes, downloadedBytes: readBytes.byteLength, uploadMs: Number(uploadMs.toFixed(2)), downloadMs: Number(downloadMs.toFixed(2)), mimeType: metadata.mimeType, width: metadata.width, height: metadata.height });
      }
    }
  }
  const oversizedTarget = 5 * 1024 * 1024 + 1;
  const oversized = Buffer.alloc(oversizedTarget);
  const invalidCard = owner.cards[owner.cards.length - 1];
  const form = new FormData();
  form.append("photo", new Blob([oversized], { type: "image/jpeg" }), "synthetic-too-large.jpg");
  const rejectedStarted = performance.now();
  const rejected = await fetch(`${apiBase}/cards/${encodeURIComponent(invalidCard.id)}/photo`, {
    method: "POST", headers: { Cookie: owner.cookie }, body: form, signal: AbortSignal.timeout(60_000)
  });
  const rejectedBytes = await rejected.arrayBuffer();
  results.push({ size: "límite + 1 byte", inputBytes: oversizedTarget, uploadMs: Number((performance.now() - rejectedStarted).toFixed(2)), status: rejected.status, responseBytes: rejectedBytes.byteLength, rejectedAsExpected: rejected.status === 413 });
  clearInterval(sampleRss);
  if (rejected.status !== 413) throw new Error(`El archivo sobre el límite no devolvió 413 (${rejected.status}).`);
  process.stdout.write(JSON.stringify({ kind: "photo-sweep", repetitions, generator: `Node.js ${process.version} + sharp ${sharp.versions.sharp}`, apiBase, maximumRssMiB: Number((maximumRss / 1024 / 1024).toFixed(1)), rssDeltaMiB: Number(((maximumRss - initialRss) / 1024 / 1024).toFixed(1)), results }) + "\n");
}

const rampSeconds = Number(process.env.PERF_PEAK_RAMP_SECONDS ?? 0);
const peakRate = Number(process.env.PERF_PEAK_RATE_PER_SECOND ?? 30);
const peakSeconds = Number(process.env.PERF_PEAK_DURATION_SECONDS ?? 180);
const recoverySeconds = Number(process.env.PERF_RECOVERY_SECONDS ?? 120);
const runCount = Number(process.env.PERF_RUN_COUNT ?? (fullFlowMode ? 1 : 3));
if (fullFlowMode) {
  if (runCount !== 1) throw new Error("PERF_FULL_FLOW requiere una base reiniciada por corrida; usa PERF_RUN_COUNT=1.");
  if (process.env.PERF_INVITATION_SMOKE === "1") throw new Error("PERF_FULL_FLOW ya ejercita publicación y recepción; desactiva PERF_INVITATION_SMOKE.");
  const plannedRequests = durationSeconds * ratePerSecond;
  if (!Number.isInteger(plannedRequests) || plannedRequests % 20 !== 0) {
    throw new Error("PERF_FULL_FLOW requiere que duración × tasa sea un múltiplo entero de 20.");
  }
  const rampStepSeconds = 6;
  const rampStepCount = Math.ceil(rampSeconds / rampStepSeconds);
  const rampRequests = Array.from({ length: rampStepCount }, (_, step) => {
    const seconds = Math.min(rampStepSeconds, rampSeconds - step * rampStepSeconds);
    const rate = Math.round(ratePerSecond + (peakRate - ratePerSecond) * ((step + 1) / rampStepCount));
    return seconds * rate;
  }).reduce((sum, requests) => sum + requests, 0);
  const peakRequests = rampSeconds > 0 ? peakSeconds * peakRate + recoverySeconds * ratePerSecond : 0;
  if (rampSeconds > 0 && rampSeconds % rampStepSeconds !== 0) {
    throw new Error("PERF_FULL_FLOW requiere que la duración de rampa sea múltiplo de seis segundos.");
  }
  const totalPlannedRequests = plannedRequests + rampRequests + peakRequests;
  if (totalPlannedRequests % 20 !== 0) {
    throw new Error("PERF_FULL_FLOW requiere que el total de solicitudes medidas sea múltiplo entero de 20.");
  }
  const targetHandoffCount = totalPlannedRequests / 20;
  if (targetHandoffCount >= accountCount * handoffsPerAccount) {
    throw new Error("PERF_FULL_FLOW necesita borradores extra para medir vistas previas durante la publicación.");
  }
  fullFlowFixtures = await prepareFullFlowFixtures(targetHandoffCount);
}
apiBase = workloadApiBase;
for (let runNumber = 1; runNumber <= runCount; runNumber++) {
  if (warmupSeconds > 0) {
    if (fullFlowMode) await runFullFlowPhase({ seconds: warmupSeconds, capture: false, runNumber });
    else await runPhase({ seconds: warmupSeconds, capture: false, runNumber });
  }
  if (fullFlowMode) await runFullFlowPhase({ seconds: durationSeconds, capture: true, runNumber });
  else await runPhase({ seconds: durationSeconds, capture: true, runNumber });
}

if (rampSeconds > 0) {
  const stepSeconds = 6;
  const stepCount = Math.ceil(rampSeconds / stepSeconds);
  let requestOffset = durationSeconds * ratePerSecond;
  for (let step = 0; step < stepCount; step++) {
    const seconds = Math.min(stepSeconds, rampSeconds - step * stepSeconds);
    const rate = Math.round(ratePerSecond + (peakRate - ratePerSecond) * ((step + 1) / stepCount));
    if (fullFlowMode) await runFullFlowPhase({ seconds, capture: true, runNumber: `pico-rampa-${step + 1}`, rate, requestOffset });
    else await runPhase({ seconds, capture: true, runNumber: `pico-rampa-${step + 1}`, rate });
    requestOffset += seconds * rate;
  }
  if (fullFlowMode) {
    await runFullFlowPhase({ seconds: peakSeconds, capture: true, runNumber: "pico-sostenido", rate: peakRate, requestOffset });
    requestOffset += peakSeconds * peakRate;
    await runFullFlowPhase({ seconds: recoverySeconds, capture: true, runNumber: "pico-recuperación", rate: ratePerSecond, requestOffset });
  } else {
    await runPhase({ seconds: peakSeconds, capture: true, runNumber: "pico-sostenido", rate: peakRate });
    await runPhase({ seconds: recoverySeconds, capture: true, runNumber: "pico-recuperación", rate: ratePerSecond });
  }
}

if (process.env.PERF_PHOTO_SWEEP === "1") await photoSweep(fixture[0]);
if (process.env.PERF_INVITATION_SMOKE === "1" || process.env.PERF_PHOTO_REVOKE_SMOKE === "1") await invitationFlowSmoke(fixture[0]);
