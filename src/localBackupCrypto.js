const ITERATIONS = 310000;
const FORMAT_VERSION = 7;

function toBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new Error('Malformed local backup data');
  }
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

async function deriveKey(passphrase, salt, usage) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

function validatePassphrase(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.trim().length < 12) {
    throw new Error('Local backup passphrase must be at least 12 characters');
  }
}

export async function encryptLocalBackup(value, passphrase) {
  validatePassphrase(passphrase);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, 'encrypt');
  const cipherText = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(value))
  );
  return {
    app: 'TR ACCOUNTANT',
    version: FORMAT_VERSION,
    encryption: 'AES-256-GCM',
    keyDerivation: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    cipherText: toBase64(new Uint8Array(cipherText)),
    exportedAt: value?.exportedAt || new Date().toISOString()
  };
}

export async function decryptLocalBackup(container, passphrase) {
  validatePassphrase(passphrase);
  if (
    !container ||
    container.app !== 'TR ACCOUNTANT' ||
    container.version !== FORMAT_VERSION ||
    container.encryption !== 'AES-256-GCM' ||
    container.keyDerivation !== 'PBKDF2-SHA256' ||
    container.iterations !== ITERATIONS ||
    typeof container.cipherText !== 'string'
  ) {
    throw new Error('Unsupported or malformed local backup');
  }
  const salt = fromBase64(container.salt);
  const iv = fromBase64(container.iv);
  const cipherText = fromBase64(container.cipherText);
  if (salt.length !== 16 || iv.length !== 12 || cipherText.length < 16) {
    throw new Error('Incomplete local backup');
  }
  const key = await deriveKey(passphrase, salt, 'decrypt');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherText);
  return JSON.parse(new TextDecoder().decode(plain));
}

export const LOCAL_BACKUP_FORMAT_VERSION = FORMAT_VERSION;
export const LOCAL_BACKUP_KDF_ITERATIONS = ITERATIONS;


function normalizeIdentity(dob, mobile) {
  const normalizedDob = String(dob || '').trim();
  const normalizedMobile = String(mobile || '').replace(/\\D/g, '');
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(normalizedDob) || normalizedMobile.length < 10) {
    throw new Error('Profile DOB and mobile number are required for automatic local backup');
  }
  return JSON.stringify(['TR ACCOUNTANT LOCAL BACKUP KEY V2', normalizedDob, normalizedMobile]);
}

export async function encryptLocalBackupWithIdentity(value, dob, mobile) {
  const identity = normalizeIdentity(dob, mobile);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(identity, salt, 'encrypt');
  const cipherText = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(value))
  );
  return {
    app: 'TR ACCOUNTANT',
    version: 8,
    encryption: 'AES-256-GCM',
    keyDerivation: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    keySource: 'PROFILE-DOB-MOBILE',
    salt: toBase64(salt),
    iv: toBase64(iv),
    cipherText: toBase64(new Uint8Array(cipherText)),
    exportedAt: value?.exportedAt || new Date().toISOString()
  };
}

export async function decryptLocalBackupWithIdentity(container, dob, mobile) {
  if (
    !container || container.app !== 'TR ACCOUNTANT' || container.version !== 8 ||
    container.encryption !== 'AES-256-GCM' || container.keyDerivation !== 'PBKDF2-SHA256' ||
    container.iterations !== ITERATIONS || container.keySource !== 'PROFILE-DOB-MOBILE' ||
    typeof container.cipherText !== 'string'
  ) throw new Error('Unsupported or malformed automatic local backup');
  const identity = normalizeIdentity(dob, mobile);
  const salt = fromBase64(container.salt);
  const iv = fromBase64(container.iv);
  const cipherText = fromBase64(container.cipherText);
  if (salt.length !== 16 || iv.length !== 12 || cipherText.length < 16) {
    throw new Error('Incomplete local backup');
  }
  const key = await deriveKey(identity, salt, 'decrypt');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherText);
  return JSON.parse(new TextDecoder().decode(plain));
}
