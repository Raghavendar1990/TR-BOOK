import { readFileSync } from 'node:fs';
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
    expect(manifest.icons.some(icon => icon.src === 'tr-accountant-icon.svg' && icon.type === 'image/svg+xml')).toBe(true);
    expect(html).toContain('<title>TR ACCOUNTANT</title>');
    expect(html).toContain('tr-accountant-icon.svg');
    expect(app).toContain('tr-accountant-icon.svg');
    expect(app).toContain('tr-book-portrait.svg');
    expect(android).toContain("app.set(ns + 'label', 'TR ACCOUNTANT')");
    expect(android).toContain('imagemagick');
    expect(android).toContain('cp public/tr-accountant-icon.svg /tmp/tr-book-icon.svg');
    expect(android).toContain('librsvg2-bin');
    expect(android).toContain('rsvg-convert -w 512 -h 512 -o /tmp/tr-book-icon.png /tmp/tr-book-icon.svg');
    expect(android).toContain('ic_launcher_foreground.png');
    expect(android).toContain("identify -format '%[opaque]' /tmp/tr-book-icon.png | grep -qx 'True'");
    expect(android).toContain('android.intent.category.HOME');
    expect(android).toContain('android.intent.category.DEFAULT');
    const icon = read('../public/tr-accountant-icon.svg');
    expect(icon).toContain('<svg');
    expect(icon).toContain('<title>TR ACCOUNTANT</title>');
    expect(icon).toContain('ACCOUNTANT');
    expect(icon).not.toContain('ACCOUNTS BOOK');
    const embeddedIcon = icon.match(/data:image\\/jpeg;base64,([^"]+)/)?.[1];
    expect(embeddedIcon).toBeTruthy();
    const iconBytes = Buffer.from(embeddedIcon, 'base64');
    expect(iconBytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(iconBytes.length).toBeGreaterThan(8000);
    expect(portrait).toContain('data:image/jpeg;base64,');
    expect(portrait.length).toBeGreaterThan(8000);
    expect([html, app, android].join('\n')).not.toContain('tr-accountant-icon.jpg');
  });

  it('keeps Google Drive backup and launcher mode out of Settings', () => {
    const app = read('../src/App.jsx');
    const panels = read('../src/DriveUserMode.source.jsx');
    expect(app).not.toContain("import { DriveBackupPanel, UserModePanel } from './DriveUserMode.jsx'");
    expect(app).not.toContain('<DriveBackupPanel');
    expect(app).not.toContain('<UserModePanel');
    expect(panels).toContain("scope: 'openid email https://www.googleapis.com/auth/drive.file'");
    expect(app).toContain("expectedEmail={extras.profile?.email || ''}");
    expect(panels).toContain('identity.email.trim().toLowerCase() !== expectedEmail.trim().toLowerCase()');
    expect(panels).toContain('identity.email_verified');
    expect(panels).toContain('if (!expectedEmail || !/');
    expect(panels).toContain('.test(expectedEmail)) {');
    expect(panels).toContain('encryptDriveBackup');
    expect(panels).toContain('decryptDriveBackup');
    expect(panels).toContain('passphrase.trim().length < 12');
    expect(app).not.toContain('Home / Default Launcher Mode');
    expect(panels).not.toContain('localStorage');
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
    expect(exportFunction).toContain('directory: Directory.Data');
    expect(app).toContain("const LOCAL_BACKUP_DIR = 'TR BOOK'");
    expect(app).toContain('const LOCAL_BACKUP_FILE = `${LOCAL_BACKUP_DIR}/backup.json`');
    expect(app).toContain('const identity = makeBackupIdentity()');
    expect(app).toContain('const encryptedPayload = await encryptData(key, value)');
    expect(app).toContain('data: JSON.stringify(container), directory: Directory.Data');
    expect(app).toContain("const email = (backupLoginId || profile.email || '').trim().toLowerCase()");
    expect(app).toContain('if (isValidBackup(container))');
    expect(restoreFunction).toContain('readLocalBackupFile()');
    expect(app).toContain("{ path: '.TR BOOK/backup.enc', directory: Directory.Documents }");
    expect(app).toContain("{ path: LOCAL_BACKUP_FILE, directory: Directory.Data }");
    expect(exportFunction).toContain('encryptData(key, backup)');
    expect(exportFunction).toContain("keyDerivation: 'PBKDF2-SHA256'");
    expect(exportFunction).toContain('iterations: 180000');
    expect(restoreFunction).toContain('deriveEncryptionKey(identity, container.salt)');
    expect(restoreFunction).toContain('decryptValue(key, container.payload)');
    expect(restoreFunction).toContain('container?.version === 6');
    expect(exportFunction).not.toContain('Share.share');
  });

  it('shows saved Gmail profile details instead of reopening sign-in', () => {
    const app = read('../src/App.jsx');
    const styles = read('../src/style.css');
    expect(app).toContain('if(extras.profile?.email&&extras.profile?.gmailPhoto){setGmailInfoOpen(true);}else{signInWithGmail();}');
    expect(app).toContain('Gmail ఖాతా');
    expect(app).toContain('extras.profile?.gmailPhoto');
    expect(styles).toContain('.gmailAccountAvatar');
    expect(styles).toContain('.gmailInfoPhoto');
  });

  it('validates first registration email and mobile with standard character classes', () => {
    const app = read('../src/App.jsx');
    const styles = read('../src/style.css');
    expect(app).toContain(String.raw`registrationMobile.replace(/\D/g, '')`);
    expect(app).toContain(String.raw`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`);
    expect(styles).toContain('.lockCard input:not(.field)');
    expect(styles).toContain('.lockCard .field{font-size:16px;letter-spacing:normal;text-align:left}');
  });

  it('allows fingerprint enrollment during initial Android PIN setup', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('checked={pinBiometric} onChange={e=>setPinBiometric(e.target.checked)}');
    expect(app).not.toContain('checked={pinBiometric} disabled={!lockConfig&&native}');
    expect(app).toContain('Fingerprint Lock is available only in the Android APK');
  });

  it('keeps PIN and fingerprint lock for cold launch only, never app switching', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('strongBiometryIsAvailable');
    expect(app).toContain('AndroidBiometryStrength.strong');
    expect(app).toContain('const [locked, setLocked] = useState(() => Boolean(readLock()))');
    expect(app).not.toContain('appSwitchLock');
    expect(app).not.toContain('appStateChange');
    expect(app).not.toContain('visibilitychange');
    expect(app).toContain("localStorage.removeItem('tr-accountant-app-switch-lock')");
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
  it('locks after a cold launch but does not relock when switching apps', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('const [locked, setLocked] = useState(() => Boolean(readLock()))');
    expect(app).toContain('setPeople(restored); setSessionKey(key); setLocked(false)');
    expect(app).toContain('await BiometricAuth.authenticate');
    expect(app).toContain("appMode: decoded.appMode === 'home' ? 'home' : 'regular'");
    expect(app).not.toContain('visibilitychange');
    expect(app).not.toContain('appStateChange');
    expect(app).not.toContain('appSwitchLock');
  });
});


describe('Chitti and member management actions', () => {
  it('provides modify and delete actions for each Chitti and member', () => {
    const patch = read('../scripts/patch-chitti.py');
    const styles = read('../src/style.css');
    expect(patch).toContain('Chitti and member edit/delete handlers');
    expect(patch).toContain('Chitti list action menu');
    expect(patch).toContain('Member list action menu');
    expect(patch).toContain('async function modifyChit(c)');
    expect(patch).toContain('async function deleteChit(c)');
    expect(patch).toContain('async function modifyMember(m)');
    expect(patch).toContain('async function deleteMember(m)');
    expect(styles).toContain('.chittiActionMenu');
    expect(styles).toContain('.dangerAction');
  });
});
