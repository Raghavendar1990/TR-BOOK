// Match the original proof-upload cap. Stored legacy proofs remain readable up to 8 MB.
export const MAX_LOAN_ATTACHMENT_BYTES = 700 * 1024;
const MAX_STORED_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function validateLoanAttachmentFile(file) {
  if (!file || !Number.isFinite(Number(file.size)) || Number(file.size) <= 0) return 'empty';
  if (!allowedTypes.has(String(file.type || '').toLowerCase())) return 'type';
  if (Number(file.size) > MAX_LOAN_ATTACHMENT_BYTES) return 'size';
  return null;
}

export function loanAttachmentToBlob(attachment) {
  const type = String(attachment?.type || '').toLowerCase();
  const dataUrl = String(attachment?.data || '');
  if (!allowedTypes.has(type)) throw new Error('unsupported attachment type');
  const prefix = 'data:' + type + ';base64,';
  if (!dataUrl.startsWith(prefix)) throw new Error('invalid attachment data');
  const encoded = dataUrl.slice(prefix.length);
  if (!encoded || encoded.length > Math.ceil(MAX_STORED_ATTACHMENT_BYTES * 4 / 3) + 8 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
    throw new Error('invalid attachment encoding');
  }
  const binary = atob(encoded);
  if (!binary.length || binary.length > MAX_STORED_ATTACHMENT_BYTES) throw new Error('attachment too large');
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  return new Blob([bytes], { type });
}
