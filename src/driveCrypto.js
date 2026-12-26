export function bytesToBase64(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < data.length; i += chunkSize) {
    binary += String.fromCharCode(...data.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function buildDriveMultipartBody(boundary, metadata, encryptedPayload) {
  const crlf = '\r\n';
  return '--' + boundary + crlf +
    'Content-Type: application/json; charset=UTF-8' + crlf + crlf +
    JSON.stringify(metadata) + crlf +
    '--' + boundary + crlf +
    'Content-Type: application/json' + crlf + crlf +
    encryptedPayload + crlf +
    '--' + boundary + '--' + crlf;
}


const DRIVE_BACKUP_FORMAT = 'TRBOOK-DRIVE-ENCRYPTED-v2';
const DRIVE_KDF_ITERATIONS = 180000;

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

async function deriveDriveBackupKey(passphrase, salt, usage) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: DRIVE_KDF_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

export async function encryptDriveBackup(value, passphrase) {
  if (typeof passphrase !== 'string' || passphrase.trim().length < 12) {
    throw new Error('Backup passphrase must be at least 12 characters');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveDriveBackupKey(passphrase, salt, 'encrypt');
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(value))
  );
  return JSON.stringify({
    format: DRIVE_BACKUP_FORMAT,
    kdf: 'PBKDF2-SHA-256',
    iterations: DRIVE_KDF_ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    cipherText: bytesToBase64(new Uint8Array(cipher))
  });
}

export async function decryptDriveBackup(envelope, passphrase) {
  if (typeof passphrase !== 'string' || passphrase.trim().length < 12) {
    throw new Error('Backup passphrase must be at least 12 characters');
  }
  const legacyV1 = envelope?.format === 'TRBOOK-DRIVE-ENCRYPTED-v1' && typeof envelope.cipher === 'string';
  const currentV2 = envelope?.format === DRIVE_BACKUP_FORMAT && envelope?.kdf === 'PBKDF2-SHA-256' && envelope?.cipher === 'AES-256-GCM' && typeof envelope.cipherText === 'string';
  if (!legacyV1 && !currentV2) {
    throw new Error('Unsupported encrypted backup format');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const cipherText = base64ToBytes(legacyV1 ? envelope.cipher : envelope.cipherText);
  if (salt.length !== 16 || iv.length !== 12 || cipherText.length < 16) {
    throw new Error('Encrypted backup is incomplete or malformed');
  }
  const key = await deriveDriveBackupKey(passphrase, salt, 'decrypt');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherText);
  return JSON.parse(new TextDecoder().decode(plain));
}

const DRIVE_BACKUP_FORMAT_V3 = 'TRBOOK-DRIVE-ENCRYPTED-v3';

export function createDriveEncryptionKey() {
  return crypto.getRandomValues(new Uint8Array(32));
}

export async function encryptDriveBackupWithKey(value, rawKey) {
  if (!(rawKey instanceof Uint8Array) || rawKey.length !== 32) throw new Error('Drive encryption key is unavailable');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['encrypt']);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return JSON.stringify({ format: DRIVE_BACKUP_FORMAT_V3, cipher: 'AES-256-GCM', iv: bytesToBase64(iv), cipherText: bytesToBase64(new Uint8Array(cipher)) });
}

export async function decryptDriveBackupWithKey(envelope, rawKey) {
  if (!(rawKey instanceof Uint8Array) || rawKey.length !== 32) throw new Error('Drive encryption key is unavailable');
  if (envelope?.format !== DRIVE_BACKUP_FORMAT_V3 || envelope?.cipher !== 'AES-256-GCM' || typeof envelope.cipherText !== 'string') throw new Error('This is an older passphrase-protected backup. It must be restored using its original passphrase.');
  const iv = base64ToBytes(envelope.iv);
  const cipherText = base64ToBytes(envelope.cipherText);
  if (iv.length !== 12 || cipherText.length < 16) throw new Error('Encrypted backup is incomplete or malformed');
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherText);
  return JSON.parse(new TextDecoder().decode(plain));
}
