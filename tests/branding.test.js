import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('TR ACCOUNTANT product identity and Drive key handling', () => {
  it('uses the approved TR ACCOUNTANT identity across the web and Android shells', () => {
    const manifest = JSON.parse(read('../public/manifest.webmanifest'));
    const html = read('../index.html');
    const app = read('../src/App.jsx');
    const android = read('../.github/workflows/android.yml');
    const portrait = read('../public/tr-book-portrait.svg');

    expect(manifest.name).toBe('TR ACCOUNTANT');
    expect(manifest.short_name).toBe('TR ACCOUNTANT');
    expect(manifest.icons.some(icon => icon.src === 'tr-accountant-icon.jpg')).toBe(true);
    expect(html).toContain('<title>TR ACCOUNTANT</title>');
    expect(html).toContain('tr-accountant-icon.jpg');
    expect(app).toContain('tr-accountant-icon.jpg');
    expect(app).toContain('tr-book-portrait.svg');
    expect(android).toContain("app.set(ns + 'label', 'TR ACCOUNTANT')");
    expect(android).toContain('imagemagick');
    expect(android).toContain('cp public/tr-accountant-icon.jpg /tmp/tr-book-icon.jpg');
    expect(android).toContain('ic_launcher_foreground.png');
    expect(android).toContain("identify -format '%[opaque]' /tmp/tr-book-icon.png | grep -qx 'True'");
    expect(android).toContain('android.intent.category.HOME');
    expect(android).toContain('android.intent.category.DEFAULT');
    const iconPath = new URL('../public/tr-accountant-icon.jpg', import.meta.url);
    expect(statSync(iconPath).size).toBeGreaterThan(4000);
    expect(readFileSync(iconPath).subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(portrait).toContain('data:image/jpeg;base64,');
    expect(portrait.length).toBeGreaterThan(8000);
    expect([html, app, android].join('\n')).not.toContain('tr-accountant-icon.svg');
  });

  it('exposes Regular and optional Home Launcher guidance in Settings', () => {
    const app = read('../src/App.jsx');
    const android = read('../.github/workflows/android.yml');
    expect(app).toContain('UserModePanel');
    expect(app).toContain("import { DriveBackupPanel, UserModePanel }");
    expect(android).toContain('android.intent.category.HOME');
    expect(android).toContain('android.intent.category.DEFAULT');
  });

  it('requires a passphrase at runtime instead of saving a local encryption key', () => {
    const drive = read('../src/DriveUserMode.source.jsx');
    expect(drive).toContain('value={pass}');
    expect(drive).toContain('requirePassphrase()');
    expect(drive).not.toContain('trbook-drive-encryption-key');
  });

  it('offers explicitly user-authorized encrypted Google Drive backup and restore', () => {
    const app = read('../src/App.jsx');
    const drive = read('../src/DriveUserMode.source.jsx');
    expect(app).toContain('<DriveBackupPanel');
    expect(app).toContain('profileEmail={extras.profile?.email||\'\'}');
    expect(drive).toContain('https://www.googleapis.com/auth/drive.file');
    expect(drive).toContain('requirePassphrase()');
    expect(drive).toContain('encryptDriveBackup');
    expect(drive).toContain('decryptDriveBackup');
    expect(drive).toContain('onRestore(payload)');
  });

  it('stores one AES-GCM encrypted backup in the same hidden private path for restore', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain("const LOCAL_BACKUP_DIR = '.TR BOOK'");
    expect(app).toContain('const LOCAL_BACKUP_FILE = `${LOCAL_BACKUP_DIR}/backup.enc`');
    expect(app).toContain('directory: Directory.Documents');
    expect(app).toContain("path: '.tr-accountant/backup.enc', directory: Directory.Data");
    expect(app).toContain("name: 'AES-GCM'");
    expect(app).toContain('wrappedKey');
    expect(app).toContain('encryptData(dataKey, backup)');
    expect(app).toContain('decryptValue(passwordKey, container.wrappedKey)');
    expect(app).not.toContain("path: 'TR BOOK/' + fileName");
  });

});


  it('uses the same hidden encrypted file path for local backup and restore', () => {
    const app = read('../src/App.jsx');
    const start = app.indexOf('async function exportBackup()');
    const end = app.indexOf('async function restoreLocalFolder()', start);
    const exportFunction = app.slice(start, end);
    const restoreStart = app.indexOf('async function restoreLocalFolder()');
    const restoreEnd = app.indexOf('async function restoreBackup(file)', restoreStart);
    const restoreFunction = app.slice(restoreStart, restoreEnd);
    expect(exportFunction).toContain('const fileName = LOCAL_BACKUP_FILE');
    expect(restoreFunction).toContain('readLocalBackupFile()');
    expect(exportFunction).toContain('encryptData(dataKey, backup)');
    expect(exportFunction).toContain('wrappedKey');
    expect(restoreFunction).toContain('decryptValue(passwordKey, container.wrappedKey)');
    expect(restoreFunction).toContain('decryptValue(dataKey, container.payload)');
    expect(exportFunction).not.toContain('Share.share');
  });

  it('requires strong enrolled fingerprint for the fingerprint-only unlock action', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('strongBiometryIsAvailable');
    expect(app).toContain('AndroidBiometryStrength.strong');
    expect(app).toContain('appStateChange');
    expect(app).toContain('visibilitychange');
    expect(app).toContain('appSwitchLock');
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
