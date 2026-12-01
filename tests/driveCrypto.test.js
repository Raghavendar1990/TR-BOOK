import { describe, expect, it } from 'vitest';
import { bytesToBase64, buildDriveMultipartBody, encryptDriveBackup, decryptDriveBackup } from '../src/driveCrypto.js';

describe('encrypted Drive backup base64 encoding', () => {
  it('round-trips payloads larger than the spread-argument limit', () => {
    const source = Uint8Array.from({ length: 2_000_000 }, (_, index) => index % 256);
    const encoded = bytesToBase64(source);
    const decoded = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    expect(encoded.length).toBe(Math.ceil(source.length / 3) * 4);
    expect(decoded).toEqual(source);
  }, 15000);
});

describe('Drive multipart upload body', () => {
  it('uses actual CRLF separators and wraps encrypted payload', () => {
    const boundary = 'TRBOOKtest';
    const payload = JSON.stringify({ format: 'encrypted' });
    const body = buildDriveMultipartBody(boundary, { name: 'TR BOOK encrypted backup', mimeType: 'application/json' }, payload);
    expect(body).toContain('--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n');
    expect(body).toContain('\r\n--' + boundary + '\r\nContent-Type: application/json\r\n\r\n' + payload + '\r\n--' + boundary + '--\r\n');
    expect(body).not.toContain(String.raw`\\r\\n`);
  });
});


describe('user-authorized encrypted Drive backup', () => {
  it('encrypts and restores a payload using the same passphrase', async () => {
    const payload = { app: 'TR BOOK', people: [{ id: 'p1', name: 'Ledger member' }] };
    const passphrase = 'My private TR BOOK key 2026';
    const envelope = JSON.parse(await encryptDriveBackup(payload, passphrase));
    expect(envelope.format).toBe('TRBOOK-DRIVE-ENCRYPTED-v2');
    expect(envelope.cipher).toBe('AES-256-GCM');
    expect(JSON.stringify(envelope)).not.toContain('Ledger member');
    await expect(decryptDriveBackup(envelope, passphrase)).resolves.toEqual(payload);
  }, 15000);

  it('continues to restore existing v1 encrypted Drive backups', async () => {
    const payload = { app: 'TR BOOK', people: [{ id: 'legacy', name: 'Older backup' }] };
    const passphrase = 'Existing TR BOOK backup key';
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 180000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(payload)));
    const envelope = { format: 'TRBOOK-DRIVE-ENCRYPTED-v1', salt: bytesToBase64(salt), iv: bytesToBase64(iv), cipher: bytesToBase64(new Uint8Array(cipher)) };
    await expect(decryptDriveBackup(envelope, passphrase)).resolves.toEqual(payload);
  }, 15000);

  it('rejects a wrong passphrase and short passphrases', async () => {
    const envelope = JSON.parse(await encryptDriveBackup({ people: [] }, 'A sufficiently long passphrase'));
    await expect(decryptDriveBackup(envelope, 'A different wrong passphrase')).rejects.toThrow();
    await expect(encryptDriveBackup({}, 'short')).rejects.toThrow('at least 12 characters');
  }, 15000);

  it('rejects malformed encrypted envelopes', async () => {
    await expect(decryptDriveBackup({ format: 'TRBOOK-DRIVE-ENCRYPTED-v1' }, 'A sufficiently long passphrase')).rejects.toThrow();
  });
});
