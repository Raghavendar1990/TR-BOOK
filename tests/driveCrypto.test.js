import { describe, expect, it } from 'vitest';
import { bytesToBase64, buildDriveMultipartBody } from '../src/driveCrypto.js';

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
