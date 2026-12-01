import { describe, expect, it, vi } from 'vitest';
import { restorePayload } from '../src/restore.js';

describe('backup restore transaction', () => {
  it('rejects malformed payloads before writing', async () => {
    const saveLedger = vi.fn().mockResolvedValue(true);
    expect(await restorePayload({ people: 'invalid' }, { saveLedger })).toBe(false);
    expect(saveLedger).not.toHaveBeenCalled();
  });

  it('restores ledger and extras when both saves succeed', async () => {
    const saveLedger = vi.fn().mockResolvedValue(true);
    const saveExtras = vi.fn().mockResolvedValue(true);
    expect(await restorePayload({ people: [], extras: { chitties: [] } }, { saveLedger, saveExtras })).toBe(true);
    expect(saveExtras).toHaveBeenCalledOnce();
    expect(saveLedger).toHaveBeenCalledOnce();
  });

  it('does not report success when ledger save fails and rolls extras back', async () => {
    const saveLedger = vi.fn().mockResolvedValue(false);
    const saveExtras = vi.fn().mockResolvedValue(true);
    const previousExtras = { profile: { name: 'Old' } };
    expect(await restorePayload({ people: [], extras: { profile: { name: 'New' } } }, { saveLedger, saveExtras, previousExtras })).toBe(false);
    expect(saveExtras).toHaveBeenNthCalledWith(2, previousExtras);
  });

  it('does not report success when extras cannot be saved', async () => {
    const saveLedger = vi.fn().mockResolvedValue(true);
    const saveExtras = vi.fn().mockResolvedValue(false);
    expect(await restorePayload({ people: [], extras: {} }, { saveLedger, saveExtras })).toBe(false);
    expect(saveLedger).not.toHaveBeenCalled();
  });

  it('restores older ledger-only backups without extras', async () => {
    const saveLedger = vi.fn().mockResolvedValue(true);
    expect(await restorePayload({ people: [] }, { saveLedger })).toBe(true);
  });
});
