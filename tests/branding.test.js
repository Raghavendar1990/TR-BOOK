import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('TR BOOK product identity and Drive key handling', () => {
  it('uses the approved TR BOOK identity across the web and Android shells', () => {
    const manifest = JSON.parse(read('../public/manifest.webmanifest'));
    const html = read('../index.html');
    const app = read('../src/App.jsx');
    const android = read('../.github/workflows/android.yml');

    expect(manifest.name).toBe('TR BOOK');
    expect(manifest.short_name).toBe('TR BOOK');
    expect(manifest.icons.some(icon => icon.src === 'tr-book-icon.svg')).toBe(true);
    expect(html).toContain('<title>TR BOOK</title>');
    expect(html).toContain('tr-book-icon.svg');
    expect(app).toContain('tr-book-icon.svg');
    expect(app).toContain('tr-book-portrait.svg');
    expect(android).toContain("app.set(ns + 'label', 'TR BOOK')");
    expect(android).toContain('convert public/tr-book-icon.svg');
    expect([html, app, android].join('\n')).not.toContain('tr-accountant-icon.svg');
  });

  it('requires a passphrase at runtime instead of saving a local encryption key', () => {
    const drive = read('../src/DriveUserMode.source.jsx');
    expect(drive).toContain('value={pass}');
    expect(drive).toContain('requirePassphrase()');
    expect(drive).not.toContain('trbook-drive-encryption-key');
  });
});
