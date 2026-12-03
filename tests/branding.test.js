import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gunzipSync } from 'node:zlib';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const readGzip = path => gunzipSync(readFileSync(new URL(path, import.meta.url))).toString('utf8');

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
    expect(app).toContain("import.meta.env.BASE_URL+'tr-book-portrait.svg'");
    expect(app).toContain('tr-book-portrait.svg');
    expect(android).toContain("app.set(ns + 'label', 'TR ACCOUNTANT')");
    expect(android).toContain('imagemagick');
    expect(android).toContain('cp public/tr-accountant-icon.svg /tmp/tr-book-icon.svg');
    expect(android).toContain('librsvg2-bin');
    expect(android).toContain('rsvg-convert -w 512 -h 512 -o /tmp/tr-book-icon.png /tmp/tr-book-icon.svg');
    expect(android).toContain('ic_launcher_foreground.png');
    expect(android).toContain("identify -format '%m %wx%h' /tmp/tr-book-icon.png | grep -qx 'PNG 512x512'");
    expect(android).toContain('stat -c%s /tmp/tr-book-icon.png');
    expect(android).toContain('android.intent.category.HOME');
    expect(android).toContain('android.intent.category.DEFAULT');
    const icon = read('../public/tr-accountant-icon.svg');
    expect(icon).toContain('<svg');
    expect(icon).toContain('<title>TR ACCOUNTANT</title>');
    expect(icon).toContain('ACCOUNTANT');
    expect(icon).not.toContain('ACCOUNTS BOOK');
    const embeddedIcon = icon.match(new RegExp('data:image/jpeg;base64,([^"]+)'))?.[1];
    expect(embeddedIcon).toBeTruthy();
    const iconBytes = Buffer.from(embeddedIcon, 'base64');
    expect(iconBytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(iconBytes.length).toBeGreaterThan(4000);
    expect(portrait).toContain('data:image/jpeg;base64,');
    expect(portrait.length).toBeGreaterThan(8000);
    expect([html, app, android].join('\n')).not.toContain('tr-accountant-icon.jpg');
  });

  it('mounts encrypted Google Drive backup and launch-mode controls in Settings', () => {
    const app = read('../src/App.jsx');
    const drive = read('../src/DriveUserMode.source.jsx');
    expect(app).toContain("import { DriveBackupPanel, UserModePanel } from './DriveUserMode.jsx'");
    expect(app).toContain('<DriveBackupPanel');
    expect(app).toContain('<UserModePanel');
    expect(app).toContain("expectedEmail={extras.profile?.email||''}");
    expect(app).toContain("clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID||''}");
    expect(drive).toContain('https://www.googleapis.com/auth/drive.file');
    expect(drive).toContain('encryptDriveBackup(backupData, passphrase)');
    expect(drive).toContain('decryptDriveBackup(envelope, passphrase)');
    expect(drive).toContain('setToken(accessToken)');
    expect(drive).toContain("setToken('')");
  });

});


  it('uses a user passphrase for encrypted local backup and keeps legacy restore support', () => {
    const app = read('../src/App.jsx');
    const crypto = read('../src/localBackupCrypto.js');
    const saveStart = app.indexOf('async function saveEncryptedBackup()');
    const saveEnd = app.indexOf('async function readLocalBackupFile()', saveStart);
    const saveFunction = app.slice(saveStart, saveEnd);
    const restoreStart = app.indexOf('async function runEncryptedRestore()');
    const restoreEnd = app.indexOf('async function restoreDriveBackup(value)', restoreStart);
    const restoreFunction = app.slice(restoreStart, restoreEnd);
    expect(app).toContain("const LOCAL_BACKUP_DIR = 'TR BOOK'");
    expect(app).toContain('const LOCAL_BACKUP_FILE = `${LOCAL_BACKUP_DIR}/backup.json`');
    expect(app).toContain("import { encryptLocalBackup, decryptLocalBackup } from './localBackupCrypto.js'");
    expect(saveFunction).toContain('encryptLocalBackup(backup, backupPassphrase)');
    expect(saveFunction).toContain('backupPassphraseConfirm');
    expect(app).toContain('path: LOCAL_BACKUP_FILE,');
    expect(restoreFunction).toContain('container?.version === 7');
    expect(restoreFunction).toContain('decryptLocalBackup(container, backupPassphrase)');
    expect(restoreFunction).toContain('container?.version === 6');
    expect(restoreFunction).toContain('makeLegacyBackupIdentity()');
    expect(restoreFunction).toContain('encryptLocalBackup(');
    expect(app).not.toContain('makeBackupIdentity()');
    expect(crypto).toContain('iterations: ITERATIONS');
    expect(crypto).toContain("name: 'PBKDF2'");
    expect(crypto).toContain("name: 'AES-GCM'");
    expect(crypto).toContain('at least 12 characters');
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


describe('PIN strength requirements', () => {
  it('requires six to eight digits for a new PIN while preserving existing cold-start unlock', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('d{6,8}$/.test(pinNew)');
    expect(app).toContain("PIN must be 6–8 digits");
    expect(app).not.toContain('d{4,8}$/.test(pinNew)');
    expect(app).toContain('async function unlockWithPin(pinValue = pinInput)');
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


describe('calculator history persistence', () => {
  it('saves interest and EMI history only after an explicit user action', () => {
    const patch = read('../scripts/patch-profile-tools.py');
    const profileTools = readGzip('../src/ProfileTools.jsx.gz');
    expect(patch).toContain('function saveInterest()');
    expect(patch).toContain("interest.periodUnit==='month'?duration:duration*12");
    expect(patch).toContain("interest.rateUnit==='month'?rate*12:rate");
    expect(patch).toContain("interest.mode==='compound'?p*Math.pow(1+annualRate/n,n*years):p+p*rate*periods");
    expect(patch).toContain("value={interest.rateUnit||'year'}");
    expect(patch).toContain("value={interest.periodUnit||'year'}");
    expect(patch).toContain("['interest',t('వడ్డీ','Interest')]");
    expect(patch).toContain('Compounding frequency per year');
    expect(patch).toContain('onClick={saveInterest}');
    expect(profileTools).toContain('function saveEmi()');
    expect(profileTools).toContain('onClick={saveEmi}');
    expect(profileTools).toContain("localStorage.getItem('tr-accountant-calc-history')");
    expect(profileTools).not.toContain('useEffect(');
    expect(patch).not.toContain('useEffect(()=>');
  });
});


describe('calculator history display', () => {
  it('limits each saved calculator entry to three readable text lines', () => {
    const styles = read('../src/style.css');
    expect(styles).toContain('.history .txdetail b');
    expect(styles).toContain('-webkit-line-clamp: 1');
    expect(styles).toContain('.history .txdetail small');
    expect(styles).toContain('-webkit-line-clamp: 2');
    expect(styles).toContain('.history .tx > b');
  });
});
