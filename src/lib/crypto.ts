const DEFAULT_ITERATIONS = 310_000;
/** Older backups used 150k; keep reading them while new files use a higher cost. */
const LEGACY_ITERATIONS = 150_000;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 1_000_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export interface EncryptedEnvelope {
  app: 'SokeriPlate';
  format: 'sokeriplate-encrypted';
  version: 1;
  kdf: { name: 'PBKDF2'; iterations: number; hash: 'SHA-256' };
  cipher: 'AES-GCM';
  salt: string;
  iv: string;
  data: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return (
    data.app === 'SokeriPlate' &&
    data.format === 'sokeriplate-encrypted' &&
    data.version === 1 &&
    typeof data.salt === 'string' &&
    typeof data.iv === 'string' &&
    typeof data.data === 'string'
  );
}

/** Encrypts the plain backup JSON with a password that never leaves the device. */
export async function encryptBackupText(plainText: string, password: string): Promise<string> {
  if (password.length < 8) throw new Error('The password must be at least 8 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt, DEFAULT_ITERATIONS);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plainText),
  );
  const envelope: EncryptedEnvelope = {
    app: 'SokeriPlate',
    format: 'sokeriplate-encrypted',
    version: 1,
    kdf: { name: 'PBKDF2', iterations: DEFAULT_ITERATIONS, hash: 'SHA-256' },
    cipher: 'AES-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(encrypted)),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupText(text: string, password: string): Promise<string> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (!isEncryptedEnvelope(raw)) throw new Error('This is not an encrypted SokeriPlate backup.');

  try {
    const salt = base64ToBytes(raw.salt);
    const iv = base64ToBytes(raw.iv);
    const iterations = raw.kdf?.iterations ?? LEGACY_ITERATIONS;
    if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
      throw new Error('Unsupported key derivation settings.');
    }
    const key = await deriveKey(password, salt, iterations);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      key,
      new Uint8Array(base64ToBytes(raw.data)),
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error('The password is wrong or the file is damaged.');
  }
}

export function isEncryptedBackupText(text: string): boolean {
  try {
    return isEncryptedEnvelope(JSON.parse(text));
  } catch {
    return false;
  }
}
