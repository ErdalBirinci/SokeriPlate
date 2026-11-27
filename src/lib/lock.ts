/**
 * Local screen lock. This hides the journal from someone who opens the app,
 * but it is not vault encryption: IndexedDB itself remains unencrypted.
 */
const LOCK_KEY = 'sokeriplate-app-lock';
const ITERATIONS = 150_000;

interface LockRecord {
  salt: string;
  hash: string;
  iterations: number;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function derive(passcode: string, salt: Uint8Array, iterations: number): Promise<string> {
  if (!crypto.subtle) throw new Error('This browser cannot create a local lock.');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations,
    },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

export function hasAppLock(): boolean {
  try {
    return Boolean(window.localStorage.getItem(LOCK_KEY));
  } catch {
    return false;
  }
}

export async function setAppLock(passcode: string): Promise<void> {
  if (passcode.trim().length < 4) throw new Error('Use at least 4 characters for the app lock.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(passcode, salt, ITERATIONS);
  const record: LockRecord = { salt: toBase64(salt), hash, iterations: ITERATIONS };
  window.localStorage.setItem(LOCK_KEY, JSON.stringify(record));
}

export async function verifyAppLock(passcode: string): Promise<boolean> {
  try {
    const raw = window.localStorage.getItem(LOCK_KEY);
    if (!raw) return true;
    const record = JSON.parse(raw) as Partial<LockRecord>;
    if (!record.salt || !record.hash || !record.iterations) return false;
    const hash = await derive(passcode, fromBase64(record.salt), record.iterations);
    return hash === record.hash;
  } catch {
    return false;
  }
}

export function removeAppLock(): void {
  try {
    window.localStorage.removeItem(LOCK_KEY);
  } catch {
    /* private mode: nothing to remove */
  }
}