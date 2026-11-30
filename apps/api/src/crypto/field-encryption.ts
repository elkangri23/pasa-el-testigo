import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

interface EncryptedEnvelope {
  version: 1;
  algorithm: "A256GCM";
  keyId: string;
  nonce: string;
  tag: string;
  ciphertext: string;
}

export interface EncryptionKeyring {
  activeKeyId: string;
  keys: Record<string, Buffer>;
}

export class FieldEncryption {
  constructor(private readonly keyring: EncryptionKeyring) {
    if (!keyring.keys[keyring.activeKeyId]) {
      throw new Error("The active encryption key is not available.");
    }
  }

  get activeKeyId(): string {
    return this.keyring.activeKeyId;
  }

  keyIds(): string[] {
    return Object.keys(this.keyring.keys);
  }

  static fromEnvironment(environment: NodeJS.ProcessEnv = process.env): FieldEncryption {
    const activeKeyId = environment.APP_ACTIVE_ENCRYPTION_KEY_ID;
    const keysJson = environment.APP_ENCRYPTION_KEYS_JSON;

    if (!activeKeyId || !keysJson) {
      throw new Error("Application encryption keys are not configured.");
    }

    let encodedKeys: Record<string, string>;

    try {
      encodedKeys = JSON.parse(keysJson) as Record<string, string>;
    } catch {
      throw new Error("The application encryption key set is invalid.");
    }

    const keys = Object.fromEntries(
      Object.entries(encodedKeys).map(([keyId, encodedKey]) => {
        const key = Buffer.from(encodedKey, "base64");

        if (key.length !== 32 || key.toString("base64") !== encodedKey) {
          throw new Error("An application encryption key must be 32 bytes encoded as Base64.");
        }

        return [keyId, key];
      })
    );

    return new FieldEncryption({ activeKeyId, keys });
  }

  encrypt(plaintext: string, context: string): string {
    const nonce = randomBytes(12);
    const key = this.keyring.keys[this.keyring.activeKeyId];
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(Buffer.from(context, "utf8"));
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final()
    ]);
    const envelope: EncryptedEnvelope = {
      version: 1,
      algorithm: "A256GCM",
      keyId: this.keyring.activeKeyId,
      nonce: nonce.toString("base64url"),
      tag: cipher.getAuthTag().toString("base64url"),
      ciphertext: ciphertext.toString("base64url")
    };

    return Buffer.from(JSON.stringify(envelope), "utf8").toString("base64url");
  }

  encryptBytes(plaintext: Buffer, context: string): Buffer {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.keyring.keys[this.keyring.activeKeyId], nonce);
    cipher.setAAD(Buffer.from(context, "utf8"));
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const header = Buffer.from(JSON.stringify({
      version: 1,
      algorithm: "A256GCM",
      keyId: this.keyring.activeKeyId,
      nonce: nonce.toString("base64url"),
      tag: cipher.getAuthTag().toString("base64url")
    }), "utf8");
    const prefix = Buffer.alloc(8);
    prefix.write("PTB1", 0, "ascii");
    prefix.writeUInt32BE(header.length, 4);
    return Buffer.concat([prefix, header, ciphertext]);
  }

  decryptBytes(encryptedValue: Buffer, context: string): Buffer {
    if (encryptedValue.length < 8 || encryptedValue.toString("ascii", 0, 4) !== "PTB1") {
      throw new Error("The encrypted binary value has an unsupported format.");
    }
    const headerLength = encryptedValue.readUInt32BE(4);
    if (headerLength < 1 || headerLength > 4096 || encryptedValue.length <= 8 + headerLength) {
      throw new Error("The encrypted binary value has an unsupported format.");
    }
    let envelope: { version: number; algorithm: string; keyId: string; nonce: string; tag: string };
    try {
      envelope = JSON.parse(encryptedValue.toString("utf8", 8, 8 + headerLength)) as typeof envelope;
    } catch {
      throw new Error("The encrypted binary value has an unsupported format.");
    }
    const key = this.keyring.keys[envelope.keyId];
    if (envelope.version !== 1 || envelope.algorithm !== "A256GCM" || !key || typeof envelope.nonce !== "string" || typeof envelope.tag !== "string") {
      throw new Error("The encrypted binary value has an unsupported format.");
    }
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.nonce, "base64url"));
    decipher.setAAD(Buffer.from(context, "utf8"));
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));
    return Buffer.concat([
      decipher.update(encryptedValue.subarray(8 + headerLength)),
      decipher.final()
    ]);
  }

  rotateBytes(encryptedValue: Buffer, context: string): Buffer {
    if (this.binaryKeyId(encryptedValue) === this.keyring.activeKeyId) return encryptedValue;
    return this.encryptBytes(this.decryptBytes(encryptedValue, context), context);
  }

  binaryKeyId(encryptedValue: Buffer): string {
    if (encryptedValue.length < 8 || encryptedValue.toString("ascii", 0, 4) !== "PTB1") {
      throw new Error("The encrypted binary value has an unsupported format.");
    }
    const headerLength = encryptedValue.readUInt32BE(4);
    try {
      const header = JSON.parse(encryptedValue.toString("utf8", 8, 8 + headerLength)) as { keyId?: unknown };
      if (typeof header.keyId !== "string") throw new Error("invalid");
      return header.keyId;
    } catch {
      throw new Error("The encrypted binary value has an unsupported format.");
    }
  }

  decrypt(encryptedValue: string, context: string): string {
    const envelope = this.parseEnvelope(encryptedValue);
    const key = this.keyring.keys[envelope.keyId];

    if (!key) {
      throw new Error("The encryption key for this value is unavailable.");
    }

    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(envelope.nonce, "base64url")
    );
    decipher.setAAD(Buffer.from(context, "utf8"));
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));

    return Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, "base64url")),
      decipher.final()
    ]).toString("utf8");
  }

  rotate(encryptedValue: string, context: string): string {
    const envelope = this.parseEnvelope(encryptedValue);

    if (envelope.keyId === this.keyring.activeKeyId) {
      return encryptedValue;
    }

    return this.encrypt(this.decrypt(encryptedValue, context), context);
  }

  keyId(encryptedValue: string): string {
    return this.parseEnvelope(encryptedValue).keyId;
  }

  keyedDigest(value: string, purpose: string, keyId = this.keyring.activeKeyId): string {
    const key = this.keyring.keys[keyId];

    if (!key) {
      throw new Error("The encryption key for this value is unavailable.");
    }

    const purposeKey = createHmac("sha256", key)
      .update("pasa-el-testigo:key-derivation:v1:" + purpose, "utf8")
      .digest();

    return createHmac("sha256", purposeKey).update(value, "utf8").digest("hex");
  }

  private parseEnvelope(encryptedValue: string): EncryptedEnvelope {
    try {
      const envelope = JSON.parse(
        Buffer.from(encryptedValue, "base64url").toString("utf8")
      ) as EncryptedEnvelope;

      if (
        envelope.version !== 1 ||
        envelope.algorithm !== "A256GCM" ||
        typeof envelope.keyId !== "string" ||
        typeof envelope.nonce !== "string" ||
        typeof envelope.tag !== "string" ||
        typeof envelope.ciphertext !== "string"
      ) {
        throw new Error("invalid");
      }

      return envelope;
    } catch {
      throw new Error("The encrypted value has an unsupported format.");
    }
  }
}
