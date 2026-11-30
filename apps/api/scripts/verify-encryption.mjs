import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../../..");
const localEnvironment = resolve(repositoryRoot, ".env");

if (process.env.APP_ACTIVE_ENCRYPTION_KEY_ID === undefined && process.loadEnvFile) {
  try {
    process.loadEnvFile(localEnvironment);
  } catch {
    process.stderr.write("Copy .env.example to .env and generate local encryption keys first.\n");
    process.exit(1);
  }
}

const require = createRequire(import.meta.url);
const { FieldEncryption } = require("../dist/crypto/field-encryption.js");
const cipher = FieldEncryption.fromEnvironment();
const syntheticPlaintext = "synthetic-test-value-not-a-secret";
const syntheticRecordId = randomUUID();
const fieldKey = "verification.synthetic";
const context = syntheticRecordId + ":" + fieldKey;
const encryptedValue = cipher.encrypt(syntheticPlaintext, context);

assert.equal(encryptedValue.includes(syntheticPlaintext), false);
assert.equal(cipher.decrypt(encryptedValue, context), syntheticPlaintext);
assert.throws(() => cipher.decrypt(encryptedValue, context + ":wrong-field"));
const syntheticImage = Buffer.from([0, 1, 2, 3, 254, 255]);
const encryptedImage = cipher.encryptBytes(syntheticImage, "photos:" + syntheticRecordId + ":image");
assert.equal(encryptedImage.includes(syntheticImage), false);
assert.deepEqual(cipher.decryptBytes(encryptedImage, "photos:" + syntheticRecordId + ":image"), syntheticImage);
assert.throws(() => cipher.decryptBytes(encryptedImage, "photos:" + syntheticRecordId + ":other"));
assert.throws(() =>
  new FieldEncryption({ activeKeyId: "unrelated", keys: { unrelated: randomBytes(32) } })
    .decrypt(encryptedValue, context)
);

const oldKey = randomBytes(32);
const newKey = randomBytes(32);
const oldCipher = new FieldEncryption({
  activeKeyId: "old",
  keys: { old: oldKey }
});
const newCipher = new FieldEncryption({
  activeKeyId: "new",
  keys: { old: oldKey, new: newKey }
});
const interruptedBatch = [
  oldCipher.encrypt("synthetic-1", "record-1:field"),
  oldCipher.encrypt("synthetic-2", "record-2:field")
];

interruptedBatch[0] = newCipher.rotate(interruptedBatch[0], "record-1:field");

for (let index = 0; index < interruptedBatch.length; index += 1) {
  interruptedBatch[index] = newCipher.rotate(
    interruptedBatch[index],
    "record-" + (index + 1) + ":field"
  );
}

assert.deepEqual(
  interruptedBatch.map((value, index) =>
    newCipher.decrypt(value, "record-" + (index + 1) + ":field")
  ),
  ["synthetic-1", "synthetic-2"]
);
assert.equal(interruptedBatch.every((value) => newCipher.keyId(value) === "new"), true);
const assetDetailsContext = "handoffs:" + syntheticRecordId + ":asset-details";
const assetDetails = { kind: "vehicle", mode: "driving", pickup: { place: "Synthetic location" } };
const encryptedAssetDetails = oldCipher.encrypt(JSON.stringify(assetDetails), assetDetailsContext);
const rotatedAssetDetails = newCipher.rotate(encryptedAssetDetails, assetDetailsContext);
assert.equal(rotatedAssetDetails.includes("Synthetic location"), false);
assert.deepEqual(JSON.parse(newCipher.decrypt(rotatedAssetDetails, assetDetailsContext)), assetDetails);
assert.throws(() => newCipher.decrypt(rotatedAssetDetails, assetDetailsContext + ":wrong"));
let interruptedPhoto = oldCipher.encryptBytes(syntheticImage, "photos:rotation-test:image");
interruptedPhoto = newCipher.rotateBytes(interruptedPhoto, "photos:rotation-test:image");
assert.deepEqual(newCipher.decryptBytes(interruptedPhoto, "photos:rotation-test:image"), syntheticImage);
assert.equal(newCipher.binaryKeyId(interruptedPhoto), "new");

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  process.stderr.write("DATABASE_URL is required to verify encrypted database storage.\n");
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 2000 });
const storedValueId = syntheticRecordId;

try {
  await pool.query(
    "INSERT INTO sensitive_values (id, field_key, encrypted_value) VALUES ($1, $2, $3)",
    [storedValueId, fieldKey, encryptedValue]
  );
  const stored = await pool.query(
    "SELECT encrypted_value FROM sensitive_values WHERE id = $1",
    [storedValueId]
  );

  assert.equal(stored.rows[0].encrypted_value.includes(syntheticPlaintext), false);
  assert.equal(cipher.decrypt(stored.rows[0].encrypted_value, context), syntheticPlaintext);
  process.stdout.write("Encryption, field binding, database storage and resumable key rotation verified.\n");
} catch {
  process.stderr.write("Encryption verification failed. Check migrations and database availability.\n");
  process.exitCode = 1;
} finally {
  await pool.query("DELETE FROM sensitive_values WHERE id = $1", [storedValueId]).catch(() => {});
  await pool.end();
}
