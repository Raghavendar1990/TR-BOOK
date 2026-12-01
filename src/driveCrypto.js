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
