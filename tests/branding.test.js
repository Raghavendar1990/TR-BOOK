import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('TR ACCOUNTANT product identity and Drive key handling', () => {
  it('uses the approved TR ACCOUNTANT identity across the web and Android shells', () => {
    const manifest = JSON.parse(read('../public/manifest.webmanifest'));
    const html = read('../index.html');
    const app = read('../src/App.jsx');
    const android = read('../.github/workflows/android.yml');
    const icon = read('../public/tr-book-icon.svg');
    const portrait = read('../public/tr-book-portrait.svg');

    expect(manifest.name).toBe('TR ACCOUNTANT');
    expect(manifest.short_name).toBe('TR ACCOUNTANT');
    expect(manifest.icons.some(icon => icon.src === 'tr-book-icon.svg')).toBe(true);
    expect(html).toContain('<title>TR ACCOUNTANT</title>');
    expect(html).toContain('tr-book-icon.svg');
    expect(app).toContain('tr-book-icon.svg');
    expect(app).toContain('tr-book-portrait.svg');
    expect(android).toContain("app.set(ns + 'label', 'TR ACCOUNTANT')");
    expect(android).toContain('imagemagick');
    expect(android).toContain('cp public/tr-accountant-icon.jpg /tmp/tr-book-icon.jpg');
    expect(android).toContain('ic_launcher_foreground.png');
    expect(android).toContain("identify -format '%[opaque]' /tmp/tr-book-icon.png | grep -qx 'True'");
    expect(android).toContain('android.intent.category.HOME');
    expect(android).toContain('android.intent.category.DEFAULT');
    expect(icon).toContain('aria-label="TR ACCOUNTANT"');
    expect(icon).toContain('<title>TR ACCOUNTANT</title>');
    expect(icon).not.toContain('<path');
    expect(icon).not.toContain('linearGradient id="cyan"');
    expect(icon).toContain('href="tr-accountant-icon.jpg"');
    expect(statSync(new URL('../public/tr-accountant-icon.jpg', import.meta.url)).size).toBeGreaterThan(5000);
    expect(portrait).toContain('data:image/jpeg;base64,');
    expect(portrait.length).toBeGreaterThan(8000);
    expect([html, app, android].join('\n')).not.toContain('tr-accountant-icon.svg');
  });

  it('explains both Android app-drawer and optional Home launcher modes', () => {
    const mode = read('../src/DriveUserMode.source.jsx');
    expect(mode).toContain('Home / Default Launcher');
    expect(mode).toContain('Default apps');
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

  it('writes private TR ACCOUNTANT backups as readable UTF-8 JSON and restores legacy backups', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain("path: 'TR BOOK/' + fileName, data: backup, directory: Directory.Data, encoding: Encoding.UTF8");
    expect(app).toContain('new TextDecoder().decode(decoded)');
    expect(app).toContain("for (const folder of ['TR BOOK', 'TR ACCOUNTANT'])");
  });
});


  it('keeps local backup in the branded folder without opening the share sheet', () => {
    const app = read('../src/App.jsx');
    const start = app.indexOf('async function exportBackup()');
    const end = app.indexOf('async function restoreLocalFolder()', start);
    const exportFunction = app.slice(start, end);
    expect(exportFunction).toContain("path: 'TR BOOK/' + fileName");
    expect(exportFunction).not.toContain('Share.share');
    expect(app).toContain("for (const folder of ['TR BOOK', 'TR ACCOUNTANT'])");
  });

  it('requires strong enrolled fingerprint for the fingerprint-only unlock action', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('strongBiometryIsAvailable');
    expect(app).toContain('AndroidBiometryStrength.strong');
    expect(app).not.toContain('visibilitychange');
    expect(app).not.toContain('appStateChange');
  });

  it('removes the old product name from generated Chitti statements and member selection labels', () => {
    const patch = read('../scripts/patch-chitti.py');
    const loans = read('../src/LoanAccounts.jsx');
    expect(patch).toContain('s = s.replace("TR BOOK", "TR ACCOUNTANT")');
    expect(patch).toContain('.replace("TR-BOOK-", "TR-ACCOUNTANT-")');
    expect(loans).not.toContain('TR BOOK');
    expect(loans).not.toContain('TR-BOOK');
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


describe('cold-start PIN and fingerprint lock behavior', () => {
  it('locks on process restart but does not add background/app-switch relock listeners', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('const [locked, setLocked] = useState(() => Boolean(readLock()))');
    expect(app).toContain('setPeople(restored); setSessionKey(key); setLocked(false)');
    expect(app).toContain('await BiometricAuth.authenticate');
    expect(app).not.toContain('visibilitychange');
    expect(app).not.toContain('appStateChange');
  });
});
