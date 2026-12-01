import { describe, expect, it } from 'vitest';
import { bytesToBase64 } from '../src/driveCrypto.js';

describe('encrypted Drive backup base64 encoding', () => {
  it('round-trips payloads larger than the spread-argument limit', () => {
    const source = Uint8Array.from({ length: 2_000_000 }, (_, index) => index % 256);
    const encoded = bytesToBase64(source);
    const decoded = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    expect(encoded.length).toBe(Math.ceil(source.length / 3) * 4);
    expect(decoded).toEqual(source);
  }, 15000);
});
