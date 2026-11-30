import { performance } from "node:perf_hooks";

const baseUrl = process.env.PERF_BASE_URL ?? "http://127.0.0.1:3303/api/v1";
const durationSeconds = Number(process.env.PERF_DURATION_SECONDS ?? 15);
const ratePerSecond = Number(process.env.PERF_RATE_PER_SECOND ?? 10);
const maxConcurrency = Number(process.env.PERF_MAX_CONCURRENCY ?? 50);
const routes = [
  { name: "GET /health/live", path: "/health/live", weight: 60 },
  { name: "GET /health/ready", path: "/health/ready", weight: 25 },
  { name: "GET /accounts/google/availability", path: "/accounts/google/availability", weight: 15 }
];

if (!Number.isFinite(durationSeconds) || durationSeconds < 1 || !Number.isFinite(ratePerSecond) || ratePerSecond < 1 || !Number.isFinite(maxConcurrency) || maxConcurrency < 1) {
  throw new Error("PERF_DURATION_SECONDS, PERF_RATE_PER_SECOND y PERF_MAX_CONCURRENCY deben ser positivos.");
}

const samples = new Map(routes.map((route) => [route.name, { latencyMs: [], statusCodes: new Map(), errors: 0 }]));
let inFlight = 0;
let maximumInFlight = 0;
let missedStarts = 0;
let nextRoute = 0;
let completed = 0;
const usageStart = process.cpuUsage();
let maxRssBytes = process.memoryUsage().rss;
const resourceSampler = setInterval(() => {
  maxRssBytes = Math.max(maxRssBytes, process.memoryUsage().rss);
}, 250);

function chooseRoute() {
  const bucket = nextRoute++ % 100;
  if (bucket < 60) return routes[0];
  if (bucket < 85) return routes[1];
  return routes[2];
}

async function request(route) {
  const started = performance.now();
  const result = samples.get(route.name);
  try {
    const url = `${baseUrl.replace(/\/$/, "")}${route.path}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    await response.arrayBuffer();
    const elapsed = performance.now() - started;
    result.latencyMs.push(elapsed);
    result.statusCodes.set(response.status, (result.statusCodes.get(response.status) ?? 0) + 1);
    if (!response.ok) result.errors++;
  } catch {
    result.errors++;
    result.latencyMs.push(performance.now() - started);
  } finally {
    inFlight--;
    completed++;
  }
}

const start = performance.now();
const durationMs = durationSeconds * 1000;
const intervalMs = 1000 / ratePerSecond;
for (let plannedAt = 0; plannedAt < durationMs; plannedAt += intervalMs) {
  const remaining = start + plannedAt - performance.now();
  if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
  if (inFlight >= maxConcurrency) {
    missedStarts++;
    continue;
  }
  inFlight++;
  maximumInFlight = Math.max(maximumInFlight, inFlight);
  void request(chooseRoute());
}
while (inFlight > 0) await new Promise((resolve) => setTimeout(resolve, 10));
clearInterval(resourceSampler);

function percentile(values, percentile) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.ceil(percentile * sorted.length) - 1].toFixed(2));
}

const cpu = process.cpuUsage(usageStart);
const elapsedSeconds = (performance.now() - start) / 1000;
const operations = routes.map((route) => {
  const result = samples.get(route.name);
  return {
    route: route.name,
    requests: result.latencyMs.length,
    p50Ms: percentile(result.latencyMs, 0.5),
    p95Ms: percentile(result.latencyMs, 0.95),
    p99Ms: percentile(result.latencyMs, 0.99),
    errors: result.errors,
    statusCodes: Object.fromEntries([...result.statusCodes.entries()].sort((a, b) => a[0] - b[0]))
  };
});

process.stdout.write(JSON.stringify({
  generator: `Node.js ${process.version} built-in fetch`,
  baseUrl,
  planned: { durationSeconds, ratePerSecond, maxConcurrency },
  observed: { elapsedSeconds: Number(elapsedSeconds.toFixed(2)), completed, requestsPerSecond: Number((completed / elapsedSeconds).toFixed(2)), missedStarts, maximumInFlight, maxRssMiB: Number((maxRssBytes / 1024 / 1024).toFixed(1)), cpuMs: Number(((cpu.user + cpu.system) / 1000).toFixed(1)) },
  operations
}, null, 2) + "\n");
