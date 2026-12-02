import { describe, expect, it } from 'vitest';
import {
  encryptLocalBackup,
  decryptLocalBackup,
  LOCAL_BACKUP_FORMAT_VERSION,
  LOCAL_BACKUP_KDF_ITERATIONS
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
