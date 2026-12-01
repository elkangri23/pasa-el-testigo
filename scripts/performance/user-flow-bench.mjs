import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";

const require = createRequire(resolve(process.cwd(), "apps/api/scripts/verify-registration.mjs"));
const sharp = require("sharp");

const apiBase = (process.env.PERF_BASE_URL ?? "http://127.0.0.1:3303/api/v1").replace(/\/$/, "");
const mailpitBase = (process.env.PERF_MAILPIT_URL ?? "http://127.0.0.1:3825/api/v1").replace(/\/$/, "");
const accountCount = Number(process.env.PERF_ACCOUNT_COUNT ?? 100);
const cardsPerAccount = Number(process.env.PERF_CARDS_PER_ACCOUNT ?? 10);
const handoffsPerAccount = Number(process.env.PERF_HANDOFFS_PER_ACCOUNT ?? 5);
const durationSeconds = Number(process.env.PERF_DURATION_SECONDS ?? 15);
const warmupSeconds = Number(process.env.PERF_WARMUP_SECONDS ?? 0);
const ratePerSecond = Number(process.env.PERF_RATE_PER_SECOND ?? 10);
const maxConcurrency = Number(process.env.PERF_MAX_CONCURRENCY ?? 50);

for (const [label, value] of Object.entries({ PERF_ACCOUNT_COUNT: accountCount, PERF_CARDS_PER_ACCOUNT: cardsPerAccount, PERF_HANDOFFS_PER_ACCOUNT: handoffsPerAccount, PERF_DURATION_SECONDS: durationSeconds, PERF_WARMUP_SECONDS: warmupSeconds, PERF_RATE_PER_SECOND: ratePerSecond, PERF_MAX_CONCURRENCY: maxConcurrency })) {
  if (!Number.isFinite(value) || value < (label === "PERF_WARMUP_SECONDS" ? 0 : 1)) throw new Error(`${label} no tiene un valor válido.`);
}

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

  const receiptStarted = performance.now();
  const receipt = await jsonRequest("/invitation/receipts", { method: "POST", cookie, body: { version: 1 } });
  const receiptMs = Number((performance.now() - receiptStarted).toFixed(2));
  process.stdout.write(JSON.stringify({ kind: "invitation-flow-smoke", publishPreviews, operations: [
    { name: "POST /handoffs/:id/publish", status: published.response.status, elapsedMs: publishMs },
    { name: "POST /invitations/challenge", status: challenge.response.status, elapsedMs: challengeMs },
    { name: "POST /invitations/verify", status: verified.status, elapsedMs: verifyMs },
    { name: "POST /invitation/receipts", status: receipt.response.status, elapsedMs: receiptMs }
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

  const handoffs = [];
  for (let handoffIndex = 0; handoffIndex < handoffsPerAccount; handoffIndex++) {
    const recipients = [0, 1].map((recipientIndex) => ({
      name: `Receptor sintético ${recipientIndex + 1}`,
      email: `receptor-${ownerIndex}-${handoffIndex}-${recipientIndex}@example.invalid`
    }));
    const created = await jsonRequest("/handoffs", {
      method: "POST",
      cookie,
      body: {
        cardIds: cards.slice(0, 2).map((card) => card.id),
        startLocal: "2030-01-15T10:00",
        endLocal: "2030-01-15T12:00",
        timeZone: "Europe/Madrid",
        note: "Dato sintético de carga; no usar para cuidados reales.",
        exchange: {},
        recipients
      }
    });
    const handoff = created.data;
    const selections = handoff.recipients.map((recipient) => ({
      recipientId: recipient.id,
      cards: [{ cardId: cards[0].id, fields: ["name"], importantFields: [] }]
    }));
    const selected = await jsonRequest(`/handoffs/${encodeURIComponent(handoff.id)}/selections`, {
      method: "PUT",
      cookie,
      body: { revision: handoff.revision, selections }
    });
    handoffs.push({ ...selected.data, previewRecipientId: selected.data.recipients[0].id });
  }
  return { cookie, cards, handoffs };
}

function makeRouteSamples() {
  return [
    { name: "GET /handoffs/summary", weight: 60, samples: [], errors: 0, statusCodes: new Map() },
    { name: "GET /cards", weight: 15, samples: [], errors: 0, statusCodes: new Map() },
    { name: "POST /handoffs/:id/preview", weight: 10, samples: [], errors: 0, statusCodes: new Map() },
    { name: "GET /handoffs/:id", weight: 15, samples: [], errors: 0, statusCodes: new Map() }
  ];
}

function percentile(values, percentileValue) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.ceil(percentileValue * sorted.length) - 1].toFixed(2));
}

const fixture = [];
process.stderr.write(`Preparando ${accountCount} cuentas sintéticas, ${accountCount * cardsPerAccount} fichas y ${accountCount * handoffsPerAccount} borradores con dos receptores cada uno.\n`);
for (let ownerIndex = 0; ownerIndex < accountCount; ownerIndex++) {
  fixture.push(await createOwner(ownerIndex));
  if ((ownerIndex + 1) % 10 === 0 || ownerIndex + 1 === accountCount) process.stderr.write(`Cuentas preparadas: ${ownerIndex + 1}/${accountCount}.\n`);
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
        if (!response.ok) route.errors++;
      }
    } catch {
      if (capture) {
        route.samples.push(performance.now() - startedRequest);
        route.errors++;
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
      statusCodes: Object.fromEntries([...route.statusCodes.entries()].sort((a, b) => a[0] - b[0]))
    }))
  }) + "\n");
}

async function createPhotoInput(targetBytes, width) {
  const height = width;
  const raw = randomBytes(width * height * 3);
  let encoded;
  for (let quality = 95; quality >= 10; quality -= 5) {
    encoded = await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality }).toBuffer();
    if (encoded.length <= targetBytes) break;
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
  const results = [];
  const initialRss = process.memoryUsage().rss;
  let maximumRss = initialRss;
  const sampleRss = setInterval(() => { maximumRss = Math.max(maximumRss, process.memoryUsage().rss); }, 100);
  for (let index = 0; index < targets.length; index++) {
    const target = targets[index];
    const card = owner.cards[index];
    const bytes = await createPhotoInput(target.bytes, target.width);
    const form = new FormData();
    form.append("photo", new Blob([bytes], { type: "image/jpeg" }), `synthetic-${index}.jpg`);
    const uploadStarted = performance.now();
    const uploaded = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/photo`, {
      method: "POST",
      headers: { Cookie: owner.cookie },
      body: form,
      signal: AbortSignal.timeout(60_000)
    });
    const uploadMs = performance.now() - uploadStarted;
    if (uploaded.status !== 201) throw new Error(`La carga sintética de ${target.label} devolvió ${uploaded.status}.`);
    const metadata = await uploaded.json();
    const readStarted = performance.now();
    const read = await fetch(`${apiBase}/cards/${encodeURIComponent(card.id)}/photo/${encodeURIComponent(metadata.id)}`, {
      headers: { Cookie: owner.cookie },
      signal: AbortSignal.timeout(60_000)
    });
    const readBytes = await read.arrayBuffer();
    const downloadMs = performance.now() - readStarted;
    if (!read.ok) throw new Error(`La descarga sintética de ${target.label} devolvió ${read.status}.`);
    results.push({ size: target.label, inputBytes: bytes.length, storedBytes: metadata.sizeBytes, downloadedBytes: readBytes.byteLength, uploadMs: Number(uploadMs.toFixed(2)), downloadMs: Number(downloadMs.toFixed(2)), mimeType: metadata.mimeType, width: metadata.width, height: metadata.height });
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
  process.stdout.write(JSON.stringify({ kind: "photo-sweep", generator: `Node.js ${process.version} + sharp ${sharp.versions.sharp}`, apiBase, maximumRssMiB: Number((maximumRss / 1024 / 1024).toFixed(1)), rssDeltaMiB: Number(((maximumRss - initialRss) / 1024 / 1024).toFixed(1)), results }) + "\n");
}

const runCount = Number(process.env.PERF_RUN_COUNT ?? 3);
for (let runNumber = 1; runNumber <= runCount; runNumber++) {
  if (warmupSeconds > 0) await runPhase({ seconds: warmupSeconds, capture: false, runNumber });
  await runPhase({ seconds: durationSeconds, capture: true, runNumber });
}

const rampSeconds = Number(process.env.PERF_PEAK_RAMP_SECONDS ?? 0);
const peakRate = Number(process.env.PERF_PEAK_RATE_PER_SECOND ?? 30);
const peakSeconds = Number(process.env.PERF_PEAK_DURATION_SECONDS ?? 180);
const recoverySeconds = Number(process.env.PERF_RECOVERY_SECONDS ?? 120);
if (rampSeconds > 0) {
  const stepSeconds = 6;
  const stepCount = Math.ceil(rampSeconds / stepSeconds);
  for (let step = 0; step < stepCount; step++) {
    const seconds = Math.min(stepSeconds, rampSeconds - step * stepSeconds);
    const rate = Math.round(ratePerSecond + (peakRate - ratePerSecond) * ((step + 1) / stepCount));
    await runPhase({ seconds, capture: true, runNumber: `pico-rampa-${step + 1}`, rate });
  }
  await runPhase({ seconds: peakSeconds, capture: true, runNumber: "pico-sostenido", rate: peakRate });
  await runPhase({ seconds: recoverySeconds, capture: true, runNumber: "pico-recuperación", rate: ratePerSecond });
}

if (process.env.PERF_PHOTO_SWEEP === "1") await photoSweep(fixture[0]);
if (process.env.PERF_INVITATION_SMOKE === "1") await invitationFlowSmoke(fixture[0]);
