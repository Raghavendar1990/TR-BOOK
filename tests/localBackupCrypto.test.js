import { describe, expect, it } from 'vitest';
import {
  encryptLocalBackup,
  decryptLocalBackup,
  LOCAL_BACKUP_FORMAT_VERSION,
  LOCAL_BACKUP_KDF_ITERATIONS,
  encryptLocalBackupWithIdentity,
  decryptLocalBackupWithIdentity
} from '../src/localBackupCrypto.js';

describe('passphrase-protected local backup', () => {
  it('encrypts and restores a backup without exposing ledger content', async () => {
    const backup = {
      app: 'TR ACCOUNTANT',
      version: 6,
      people: [{ id: 'person-1', name: 'Private Ledger Name', history: [] }],
      extras: { profile: { email: 'owner@example.com' } }
    };
    const passphrase = 'A strong private local backup key';
    const container = await encryptLocalBackup(backup, passphrase);
    expect(container.version).toBe(LOCAL_BACKUP_FORMAT_VERSION);
    expect(container.iterations).toBe(LOCAL_BACKUP_KDF_ITERATIONS);
    expect(container.encryption).toBe('AES-256-GCM');
    expect(JSON.stringify(container)).not.toContain('Private Ledger Name');
    await expect(decryptLocalBackup(container, passphrase)).resolves.toEqual(backup);
  }, 15000);

  it('rejects a wrong passphrase and passphrases shorter than twelve characters', async () => {
    const container = await encryptLocalBackup({ people: [] }, 'Correct local backup passphrase');
    await expect(decryptLocalBackup(container, 'Wrong local backup passphrase')).rejects.toThrow();
    await expect(encryptLocalBackup({}, 'too short')).rejects.toThrow('at least 12 characters');
    await expect(decryptLocalBackup(container, 'too short')).rejects.toThrow('at least 12 characters');
  }, 15000);

  it('rejects tampered or unsupported backup containers', async () => {
    const container = await encryptLocalBackup({ people: [] }, 'Correct local backup passphrase');
    await expect(decryptLocalBackup({ ...container, iterations: 180000 }, 'Correct local backup passphrase')).rejects.toThrow('Unsupported or malformed');
    await expect(decryptLocalBackup({ ...container, cipherText: container.cipherText.slice(0, -4) + 'AAAA' }, 'Correct local backup passphrase')).rejects.toThrow();
  }, 15000);
});


describe('automatic profile-derived local backup key', () => {
  it('normalizes a formatted mobile number and restores with the same DOB and digits', async () => {
    const backup = { people: [{ id: 'p1', name: 'Private Person' }] };
    const encrypted = await encryptLocalBackupWithIdentity(backup, '1990-05-17', '+91 98765-43210');
    expect(encrypted.keySource).toBe('PROFILE-DOB-MOBILE');
    expect(JSON.stringify(encrypted)).not.toContain('Private Person');
    await expect(
      decryptLocalBackupWithIdentity(encrypted, '1990-05-17', '919876543210')
    ).resolves.toEqual(backup);
  }, 15000);

  it('rejects missing or malformed DOB and mobile identity', async () => {
    await expect(encryptLocalBackupWithIdentity({}, '17-05-1990', '9876543210'))
      .rejects.toThrow('DOB and mobile number are required');
    await expect(encryptLocalBackupWithIdentity({}, '1990-05-17', '98765'))
      .rejects.toThrow('DOB and mobile number are required');
  });

  it('rejects a different profile identity during restore', async () => {
    const encrypted = await encryptLocalBackupWithIdentity(
      { people: [] }, '1990-05-17', '9876543210'
    );
    await expect(
      decryptLocalBackupWithIdentity(encrypted, '1991-05-17', '9876543210')
    ).rejects.toThrow();
  }, 15000);
});
