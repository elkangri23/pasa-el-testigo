import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const { expandRecurrence, normalizeRecurrence } = require(resolve(scriptDirectory, "../dist/handoffs/recurrence.js"));
const { resolveLocal } = require(resolve(scriptDirectory, "../dist/handoffs/handoffs.service.js"));

const spring = expandRecurrence("2027-03-21", "2027-04-04", { frequency: "weekly" });
assert.deepEqual(spring, ["2027-03-21", "2027-03-28", "2027-04-04"]);
const wall = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid", calendar: "iso8601", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
});
const resolvedStarts = spring.map((date) => {
  const matchingInstants = [];
  for (let hour = 6; hour <= 9; hour++) {
    for (let minute = 0; minute < 60; minute++) {
      const candidate = new Date(`${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000Z`);
      const parts = Object.fromEntries(wall.formatToParts(candidate).map(({ type, value }) => [type, value]));
      if (`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` === `${date}T09:00`) matchingInstants.push(candidate);
    }
  }
  assert.equal(matchingInstants.length, 1, `09:00 debe ser única en ${date}`);
  return matchingInstants[0].toISOString();
});
assert.deepEqual(resolvedStarts, ["2027-03-21T08:00:00.000Z", "2027-03-28T07:00:00.000Z", "2027-04-04T07:00:00.000Z"]);

const madrid = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid", calendar: "iso8601", numberingSystem: "latn", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
});
assert.equal(resolveLocal("2027-03-21T02:30", "Inicio", madrid).toISOString(), "2027-03-21T01:30:00.000Z");
assert.throws(() => resolveLocal("2027-03-28T02:30", "Inicio", madrid), /no existe/);
assert.throws(() => resolveLocal("2027-10-31T02:30", "Inicio", madrid), /ocurre dos veces/);

assert.deepEqual(
  expandRecurrence("2027-01-04", "2027-01-18", { frequency: "selected_days", weekdays: [1, 3] }),
  ["2027-01-04", "2027-01-06", "2027-01-11", "2027-01-13", "2027-01-18"]
);
assert.deepEqual(
  expandRecurrence("2027-01-04", "2027-01-31", { frequency: "biweekly" }),
  ["2027-01-04", "2027-01-18"]
);
assert.throws(() => expandRecurrence("2027-01-04", "2029-01-05", { frequency: "daily" }), /dos años/);
assert.throws(() => normalizeRecurrence({ frequency: "selected_days", weekdays: [1, 1] }), /sin repetir/);
process.stdout.write("Calendario verificado: reglas civiles, hora local estable, cambios estacionales, fechas ambiguas y límite de serie.\n");
