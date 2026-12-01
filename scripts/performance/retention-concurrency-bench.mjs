import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { randomBytes } from "node:crypto";

const require = createRequire(resolve(process.cwd(), "apps/api/scripts/verify-registration.mjs"));
const sharp = require("sharp");
const apiBase = (process.env.PERF_BASE_URL ?? "http://127.0.0.1:3303/api/v1").replace(/\/$/, "");
const cookieFile = process.env.PERF_SESSION_FILE;
const durationSeconds = Number(process.env.PERF_DURATION_SECONDS ?? 130);
const ratePerSecond = Number(process.env.PERF_RATE_PER_SECOND ?? 50);
const maxConcurrency = Number(process.env.PERF_MAX_CONCURRENCY ?? 20);
const runNumber = Number(process.env.PERF_RUN_NUMBER ?? 1);
if (!cookieFile || !Number.isFinite(durationSeconds) || durationSeconds < 60 || !Number.isFinite(ratePerSecond) || ratePerSecond < 1 || !Number.isFinite(maxConcurrency) || maxConcurrency < 1) {
  throw new Error("Configura PERF_SESSION_FILE y valores válidos de duración, tasa y concurrencia.");
}
const cookiePath = resolve(cookieFile);
const repoPath = resolve(process.cwd());
if (cookiePath === repoPath || cookiePath.startsWith(`${repoPath}/`) || cookiePath.startsWith(`${repoPath}\\`)) {
  throw new Error("PERF_SESSION_FILE debe permanecer fuera del repositorio.");
}
const cookie = (await readFile(cookiePath, "utf8")).trim();
if (!cookie.startsWith("pasa_sesion=")) throw new Error("El archivo no contiene la sesión sintética esperada.");

async function request(path, { method = "GET", body, headers = {} } = {}) {
  return fetch(`${apiBase}${path}`, {
    method,
    headers: { Cookie: cookie, ...headers },
    ...(body ? { body } : {}),
    signal: AbortSignal.timeout(20_000)
  });
}

async function readJson(path) {
  const response = await request(path);
  if (!response.ok) throw new Error(`${path} devolvió ${response.status}.`);
  return response.json();
}

const cards = await readJson("/cards");
const drafts = await readJson("/handoffs");
if (cards.length < 4 || drafts.length < 1) throw new Error("El fixture necesita cuatro fichas y un borrador.");
const [activeCard, purgedCard, webpCard, noPhotoCard] = cards;
const handoff = drafts[0];
const photoWidth = 512;
const photoHeight = 384;
const photoPixels = randomBytes(photoWidth * photoHeight * 3);

async function upload(cardId, format) {
  const mimeType = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }[format];
  const imageBytes = await sharp(photoPixels, { raw: { width: photoWidth, height: photoHeight, channels: 3 } })[format]().toBuffer();
  const form = new FormData();
  form.append("photo", new Blob([imageBytes], { type: mimeType }), `synthetic.${format}`);
  const response = await request(`/cards/${cardId}/photo`, { method: "POST", body: form });
  if (response.status !== 201) throw new Error(`La carga sintética de foto devolvió ${response.status}.`);
  return response.json();
}

const activePhoto = await upload(activeCard.id, "jpeg");
const purgedPhoto = await upload(purgedCard.id, "png");
const webpPhoto = await upload(webpCard.id, "webp");
for (const [card, photo] of [[activeCard, activePhoto], [purgedCard, purgedPhoto], [webpCard, webpPhoto]]) {
  const response = await request(`/cards/${card.id}/photo/${photo.id}`);
  await response.arrayBuffer();
  if (response.status !== 200) throw new Error(`La foto de control devolvió ${response.status}.`);
}
const pdfPhotoSmoke = [];
for (const [card, format] of [[activeCard, "jpeg"], [purgedCard, "png"], [webpCard, "webp"], [noPhotoCard, "sin foto"]]) {
  const response = await request(`/exports/cards/${card.id}.pdf`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (response.status !== 200 || response.headers.get("content-type") !== "application/pdf" || bytes.toString("ascii", 0, 4) !== "%PDF") {
    throw new Error(`La exportación PDF de ficha (${format}) devolvió ${response.status}.`);
  }
  pdfPhotoSmoke.push({ format, status: response.status, bytes: bytes.length });
}

const routes = [
  { name: "GET /handoffs/summary", path: "/handoffs/summary", weight: 30 },
  { name: "GET /cards", path: "/cards", weight: 20 },
  { name: "GET /exports/account.json", path: "/exports/account.json", weight: 20 },
  { name: "GET /exports/cards/:id.pdf", path: `/exports/cards/${activeCard.id}.pdf`, weight: 10 },
  { name: "GET /exports/handoffs/:id.pdf", path: `/exports/handoffs/${handoff.id}.pdf`, weight: 10 },
  { name: "GET foto activa", path: `/cards/${activeCard.id}/photo/${activePhoto.id}`, weight: 5 },
  { name: "GET foto retirada durante purga", path: `/cards/${purgedCard.id}/photo/${purgedPhoto.id}`, weight: 5, expected: new Set([200, 404]) }
];
const samples = routes.map((route) => ({ route, latencies: [], statuses: {}, errors: 0 }));
let next = 0;
let inFlight = 0;
let maximumInFlight = 0;
let missedStarts = 0;
let completed = 0;

function choose() {
  const bucket = next++ % 100;
  let cumulative = 0;
  return samples.find((item) => (cumulative += item.route.weight) > bucket) ?? samples.at(-1);
}

async function send(sample) {
  const started = performance.now();
  try {
    const response = await request(sample.route.path);
    await response.arrayBuffer();
    sample.latencies.push(performance.now() - started);
    sample.statuses[response.status] = (sample.statuses[response.status] ?? 0) + 1;
    if (!response.ok && !sample.route.expected?.has(response.status)) sample.errors++;
  } catch {
    sample.latencies.push(performance.now() - started);
    sample.errors++;
  } finally {
    inFlight--;
    completed++;
  }
}

process.stdout.write(JSON.stringify({ kind: "ready", cardId: purgedCard.id, photoId: purgedPhoto.id, pdfPhotoSmoke, expectedExpiredRows: 500, durationSeconds, ratePerSecond, runNumber }) + "\n");
const start = performance.now();
const intervalMs = 1000 / ratePerSecond;
for (let plannedAt = 0; plannedAt < durationSeconds * 1000; plannedAt += intervalMs) {
  const remaining = start + plannedAt - performance.now();
  if (remaining > 0) await new Promise((resolvePromise) => setTimeout(resolvePromise, remaining));
  if (inFlight >= maxConcurrency) { missedStarts++; continue; }
  const sample = choose();
  inFlight++;
  maximumInFlight = Math.max(maximumInFlight, inFlight);
  void send(sample);
}
while (inFlight > 0) await new Promise((resolvePromise) => setTimeout(resolvePromise, 10));

function percentile(values, ratio) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.ceil(ratio * sorted.length) - 1].toFixed(2));
}

process.stdout.write(JSON.stringify({
  kind: "retention-export-concurrency",
  runNumber,
  generator: `Node.js ${process.version} built-in fetch`,
  setup: { pdfPhotoSmoke },
  planned: { durationSeconds, ratePerSecond, maxConcurrency },
  observed: { completed, missedStarts, maximumInFlight },
  operations: samples.map(({ route, latencies, statuses, errors }) => ({
    route: route.name, requests: latencies.length, p50Ms: percentile(latencies, 0.5), p95Ms: percentile(latencies, 0.95), p99Ms: percentile(latencies, 0.99), errors, statusCodes: statuses
  }))
}) + "\n");
