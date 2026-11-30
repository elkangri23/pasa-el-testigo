import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const environmentPath = resolve(scriptDirectory, "../.env");

if (!existsSync(environmentPath)) {
  process.stderr.write("Copy .env.example to .env before adding encryption keys.\n");
  process.exit(1);
}

const environment = readFileSync(environmentPath, "utf8");
const keysLine = /^APP_ENCRYPTION_KEYS_JSON=(.*)$/m;
const match = environment.match(keysLine);

if (!match) {
  process.stderr.write("The local .env file does not contain the encryption key set.\n");
  process.exit(1);
}

let encodedKeys;
try {
  const encodedValue = match[1].replace(/^'|'$/g, "");
  encodedKeys = JSON.parse(encodedValue);
} catch {
  process.stderr.write("The local encryption key set is invalid.\n");
  process.exit(1);
}

if (
  !encodedKeys ||
  typeof encodedKeys !== "object" ||
  Array.isArray(encodedKeys) ||
  Object.values(encodedKeys).some(
    (value) =>
      typeof value !== "string" ||
      Buffer.from(value, "base64").length !== 32 ||
      Buffer.from(value, "base64").toString("base64") !== value
  )
) {
  process.stderr.write("The local encryption key set contains an invalid key.\n");
  process.exit(1);
}

const existingNumbers = Object.keys(encodedKeys)
  .map((keyId) => /^key-(\d+)$/.exec(keyId))
  .filter(Boolean)
  .map((matchValue) => Number(matchValue[1]));
const nextKeyId = "key-" + (Math.max(0, ...existingNumbers) + 1);
const updatedKeys = { ...encodedKeys, [nextKeyId]: randomBytes(32).toString("base64") };
const updatedEnvironment = environment.replace(
  keysLine,
  () => "APP_ENCRYPTION_KEYS_JSON='" + JSON.stringify(updatedKeys) + "'"
);
const temporaryPath = environmentPath + ".tmp";

writeFileSync(temporaryPath, updatedEnvironment, { encoding: "utf8", mode: 0o600 });
renameSync(temporaryPath, environmentPath);
process.stdout.write(
  "Added encryption key " + nextKeyId + " to .env; it is not active and its value was not printed.\n"
);
