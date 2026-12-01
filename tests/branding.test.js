import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('TR BOOK product identity and Drive key handling', () => {
  it('uses the approved TR BOOK identity across the web and Android shells', () => {
    const manifest = JSON.parse(read('../public/manifest.webmanifest'));
    const html = read('../index.html');
    const app = read('../src/App.jsx');
    const android = read('../.github/workflows/android.yml');

    expect(manifest.name).toBe('TR ACCOUNTANT');
    expect(manifest.short_name).toBe('TR ACCOUNTANT');
    expect(manifest.icons.some(icon => icon.src === 'tr-book-icon.svg')).toBe(true);
    expect(html).toContain('<title>TR ACCOUNTANT</title>');
    expect(html).toContain('tr-book-icon.svg');
    expect(app).toContain('tr-book-icon.svg');
    expect(app).toContain('tr-book-portrait.svg');
    expect(android).toContain("app.set(ns + 'label', 'TR ACCOUNTANT')");
    expect(android).toContain("Path('public/tr-book-icon.svg')");
    expect(android).toContain('base64.b64decode');
    expect(android).toContain('convert /tmp/tr-book-icon.jpg');
    expect([html, app, android].join('\n')).not.toContain('tr-accountant-icon.svg');
  });

  it('requires a passphrase at runtime instead of saving a local encryption key', () => {
    const drive = read('../src/DriveUserMode.source.jsx');
    expect(drive).toContain('value={pass}');
    expect(drive).toContain('requirePassphrase()');
    expect(drive).not.toContain('trbook-drive-encryption-key');
  });

  it('binds Drive authorization to the verified Gmail in the profile', () => {
    const drive = read('../src/DriveUserMode.source.jsx');
    const app = read('../src/App.jsx');
    expect(drive).toContain("scope: 'openid email profile https://www.googleapis.com/auth/drive.file'");
    expect(drive).toContain('user.email_verified');
    expect(drive).toContain('profileEmail');
    expect(drive).toContain('onAccountEmail');
    expect(app).toContain("profileEmail={extras.profile?.email || ''}");
  });

  it('writes private TR BOOK backups as readable UTF-8 JSON and restores older base64 backups', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain("path: 'TR BOOK/' + fileName, data: backup, directory: Directory.Data, encoding: Encoding.UTF8");
    expect(app).toContain('new TextDecoder().decode(decoded)');
    expect(app).toContain("for (const folder of ['TR BOOK', 'TR ACCOUNTANT'])");
  });
});


describe('Chitti creation navigation', () => {
  it('uses a full-screen creation page instead of the bottom-sheet modal', () => {
    const patch = read('../scripts/patch-chitti.py');
    const styles = read('../src/style.css');
    expect(patch).toContain('className="extraModalOverlay"');
    expect(patch).toContain('className="chittiCreateOverlay"');
    expect(patch).toContain('className="chittiCreatePage"');
    expect(patch.indexOf('full-screen Chitti creation overlay')).toBeLessThan(patch.lastIndexOf('p.write_text(s)'));
    expect(styles).toContain('.chittiCreateOverlay{position:fixed;inset:0');
    expect(styles).toContain('min-height:100%;max-height:none');
  });
});


describe('Profile DOB and gender fields', () => {
  it('patches the generated profile module before it is written', () => {
    const patch = read('../scripts/patch-profile-tools.py');
    expect(patch).toContain('calculateAgeFromDob');
    expect(patch).toContain('draft.gender');
    expect(patch.indexOf('DOB age and gender fields')).toBeLessThan(patch.lastIndexOf('p.write_text(s, encoding='));
  });
});
