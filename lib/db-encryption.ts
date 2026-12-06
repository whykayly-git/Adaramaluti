import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

/**
 * Encrypts the JSON blobs that hold customer PII (order customer details,
 * bespoke/contact submission payloads) before they hit SQLite, so anyone
 * who gets raw access to the .data/app.db file on disk can't read names,
 * emails, phone numbers or addresses directly.
 *
 * This is NOT full-database encryption — node:sqlite has no SQLCipher-style
 * whole-file encryption support, and adding one means swapping to a native
 * module (e.g. better-sqlite3-multiple-ciphers), which reintroduces the
 * node-gyp/prebuilt-binary complexity this app deliberately avoided by
 * using Node's built-in SQLite. This targets the fields that actually
 * contain PII instead. Newsletter and admin emails are left as plaintext
 * since they're also primary keys / lookup columns (AES-GCM's random IV
 * makes identical plaintexts encrypt differently each time, which breaks
 * `=` lookups and uniqueness constraints).
 *
 * Opt-in via DB_ENCRYPTION_KEY — unset, every function here is a no-op, so
 * upgrading doesn't break existing data or require immediate setup.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getKey(): Buffer {
  const hex = process.env.DB_ENCRYPTION_KEY;
  if (!hex) throw new Error("DB_ENCRYPTION_KEY is not set");

  const key = Buffer.from(hex, "hex");
  if (key.length !== 32) {
    throw new Error(
      "DB_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). Generate one with: openssl rand -hex 32"
    );
  }
  return key;
}

function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc:${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decrypt(stored: string): string {
  const [, ivB64, tagB64, dataB64] = stored.split(":");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Malformed encrypted value");

  const decipher = createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/** Encrypts if DB_ENCRYPTION_KEY is set; otherwise returns the input unchanged. */
export function encryptTextMaybe(plaintext: string): string {
  if (!process.env.DB_ENCRYPTION_KEY) return plaintext;
  return encrypt(plaintext);
}

/**
 * Decrypts a value written by encryptTextMaybe. Falls back to returning the
 * stored value as-is for rows written before DB_ENCRYPTION_KEY was set (or
 * if it's unset now) — recognized by the "enc:" prefix having nothing to
 * decrypt against.
 */
export function decryptTextMaybe(stored: string): string {
  if (!stored.startsWith("enc:")) return stored;
  try {
    return decrypt(stored);
  } catch {
    return stored;
  }
}
