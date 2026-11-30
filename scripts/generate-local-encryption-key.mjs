import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const environmentPath = resolve(scriptDirectory, "../.env");

if (!existsSync(environmentPath)) {
  process.stderr.write("Copy .env.example to .env before generating local keys.\n");
  process.exit(1);
}

const environment = readFileSync(environmentPath, "utf8");
const activeKeyLine = /^APP_ACTIVE_ENCRYPTION_KEY_ID=.*$/m;
const keysLine = /^APP_ENCRYPTION_KEYS_JSON=.*$/m;

if (!activeKeyLine.test(environment) || !keysLine.test(environment)) {
  process.stderr.write("The local .env file does not contain the encryption key settings.\n");
  process.exit(1);
}

if (!environment.includes("REEMPLAZAR_CON_CLAVE_BASE64_DE_32_BYTES")) {
  process.stderr.write("Encryption keys are already configured in .env.\n");
  process.exit(1);
}

const generatedKey = randomBytes(32).toString("base64");
const updatedEnvironment = environment
  .replace(activeKeyLine, "APP_ACTIVE_ENCRYPTION_KEY_ID=key-1")
  .replace(
    keysLine,
    () =>
      "APP_ENCRYPTION_KEYS_JSON='" + JSON.stringify({ "key-1": generatedKey }) + "'"
  );
const temporaryPath = environmentPath + ".tmp";

writeFileSync(temporaryPath, updatedEnvironment, { encoding: "utf8", mode: 0o600 });
renameSync(temporaryPath, environmentPath);
process.stdout.write("Generated a local encryption key in .env. The key value was not printed.\n");
