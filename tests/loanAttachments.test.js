import { describe, expect, it } from 'vitest';
import { MAX_LOAN_ATTACHMENT_BYTES, validateLoanAttachmentFile, loanAttachmentToBlob } from '../src/loanAttachments.js';

describe('loan proof attachment validation', () => {
  it('accepts supported non-empty files up to the configured 700 KB limit', () => {
    expect(validateLoanAttachmentFile({ type: 'image/png', size: 1 })).toBe(null);
    expect(validateLoanAttachmentFile({ type: 'application/pdf', size: MAX_LOAN_ATTACHMENT_BYTES })).toBe(null);
    expect(MAX_LOAN_ATTACHMENT_BYTES).toBe(700 * 1024);
  });
  it('rejects empty, unsupported, and oversized uploads', () => {
    expect(validateLoanAttachmentFile({ type: 'image/png', size: 0 })).toBe('empty');
    expect(validateLoanAttachmentFile({ type: 'image/svg+xml', size: 20 })).toBe('type');
    expect(validateLoanAttachmentFile({ type: 'image/png', size: MAX_LOAN_ATTACHMENT_BYTES + 1 })).toBe('size');
  });
  it('converts valid base64 attachments into safe blobs', () => {
    const blob = loanAttachmentToBlob({ type: 'image/png', data: 'data:image/png;base64,AAEC' });
    expect(blob.type).toBe('image/png');
    expect(blob.size).toBe(3);
  });
  it('rejects mismatched MIME types and non-base64 data URLs', () => {
    expect(() => loanAttachmentToBlob({ type: 'image/png', data: 'data:image/svg+xml;base64,AAEC' })).toThrow();
    expect(() => loanAttachmentToBlob({ type: 'application/pdf', data: 'javascript:alert(1)' })).toThrow();
    expect(() => loanAttachmentToBlob({ type: 'application/pdf', data: 'data:application/pdf;base64,@@@' })).toThrow();
  });
});
