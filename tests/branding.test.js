import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gunzipSync } from 'node:zlib';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const readGzip = path => gunzipSync(readFileSync(new URL(path, import.meta.url))).toString('utf8');

describe('Personal Accountant product identity and Drive key handling', () => {
  it('uses the approved Personal Accountant identity across the web and Android shells', () => {
    const manifest = JSON.parse(read('../public/manifest.webmanifest'));
    const html = read('../index.html');
    const app = read('../src/App.jsx');
    const android = read('../.github/workflows/android.yml');
    const portrait = read('../public/tr-book-portrait.svg');

    expect(manifest.name).toBe('TR-personalAccountant');
    expect(manifest.short_name).toBe('TR-personalAccountant');
    expect(manifest.icons.some(icon => icon.src === 'tr-accountant-icon.jpg' && icon.type === 'image/jpeg')).toBe(true);
    expect(html).toContain('<title>TR-personalAccountant</title>');
    expect(html).toContain('tr-accountant-icon.jpg');
    expect(app).toContain("import.meta.env.BASE_URL + 'tr-accountant-icon.jpg'");
    expect(app).toContain('className="drawerPhotoButton"');
    expect(app).toContain('className="drawerProfilePhoto"');
    expect(android).toContain("app.set(ns + 'label', 'TR-personalAccountant')");
    expect(android).toContain('imagemagick');
    expect(android).toContain('convert -background none public/tr-accountant-icon.jpg -resize 512x512^ -gravity center -extent 512x512 /tmp/tr-book-icon.png');
    expect(android).toContain('identify -format');
    expect(android).toContain('ic_launcher_foreground.png');
    expect(android).toContain('ic_launcher_foreground.png');
    expect(android).toContain("identify -format '%m %wx%h' /tmp/tr-book-icon.png | grep -qx 'PNG 512x512'");
    expect(android).toContain('stat -c%s /tmp/tr-book-icon.png');
    expect(android).toContain('android.intent.category.HOME');
    expect(android).toContain('android.intent.category.DEFAULT');
    const iconAsset = read('../public/tr-accountant-icon.jpg');
    expect(iconAsset.length).toBeGreaterThan(3500);
    expect(portrait).toContain('data:image/jpeg;base64,');
    expect(portrait.length).toBeGreaterThan(8000);
    expect([html, app].join('\n')).toContain('tr-accountant-icon.jpg');
  });

  it('integrates encrypted Google Drive backup in Settings', () => {
    const app = read('../src/App.jsx');
    const drive = read('../src/DriveUserMode.source.jsx');
    const crypto = read('../src/driveCrypto.js');
    const webWorkflow = read('../.github/workflows/web-deploy.yml');
    const androidWorkflow = read('../.github/workflows/android.yml');
    expect(app).toContain("import { DriveBackupPanel } from './DriveUserMode.jsx'");
    expect(app).toContain('<DriveBackupPanel');
    expect(app).toContain("text('Google Drive Backup','Google Drive Backup')");
    expect(app).toContain('clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID ||');
    expect(app).toContain('onRestore={restoreDriveBackup}');
    expect(drive).toContain('encryptDriveBackupWithKey(backupData, encryptionKey)');
    expect(drive).toContain('decryptDriveBackupWithKey(envelope, encryptionKey)');
    expect(crypto).toContain('AES-GCM');
    expect(drive).toContain('https://www.googleapis.com/auth/drive.appdata');
    expect(drive).toContain('tr-personal-account-drive-key-v1.json');
    expect(drive).not.toContain('passphrase');
    expect(webWorkflow).toContain('cp src/DriveUserMode.source.jsx src/DriveUserMode.jsx');
    expect(androidWorkflow).toContain('cp src/DriveUserMode.source.jsx src/DriveUserMode.jsx');
  });
});


  it('uses automatic DOB and mobile encryption for local backup', () => {
    const app = read('../src/App.jsx');
    const crypto = read('../src/localBackupCrypto.js');
    expect(app).toContain("const LOCAL_BACKUP_DIR = 'TR BOOK'");
    expect(app).toContain('encryptLocalBackupWithIdentity(backup, dob, mobile)');
    expect(app).toContain('decryptLocalBackupWithIdentity(container, dob, mobile)');
    expect(app).toContain('async function saveAutomaticLocalBackup(source)');
    expect(app).toContain('async function exportBackup()');
    expect(app).toContain('async function restoreLocalFolder(usePrevious = false)');
    expect(crypto).toContain("keySource: 'PROFILE-DOB-MOBILE'");
    expect(crypto).toContain('normalizeIdentity(dob, mobile)');
    expect(crypto).toContain("name: 'AES-GCM'");
  });

  it('opens the Profile page from the single drawer photo/profile control', () => {
    const app = read('../src/App.jsx');
    const start = app.indexOf('className="drawerPhotoButton"');
    const end = app.indexOf('</button>', start);
    const control = app.slice(start, end);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(control).toContain('setTab(\'profile\')');
    expect(control).toContain('setMenuOpen(false)');
    expect(control).toContain('setProfilePhotoPreviewOpen(false)');
    expect(control).toContain('e.stopPropagation()');
    expect(control).toContain('extras.profile?.photo');
    expect(control).toContain('<UserRound');
    expect(app).not.toContain('signInWithGmail()');
  });

  it('places Logout below Settings in the navigation drawer, not in the profile menu', () => {
    const app = read('../src/App.jsx');
    const profileStart = app.indexOf('className="profileOptionsMenu"');
    const profileEnd = profileStart < 0 ? -1 : app.indexOf('</div>', profileStart);
    const profileMenu = profileStart < 0 ? '' : app.slice(profileStart, profileEnd);
    const drawerStart = app.indexOf('className="sideDrawer"');
    const drawerEnd = drawerStart < 0 ? -1 : app.indexOf('</aside>', drawerStart);
    const drawer = drawerStart < 0 ? '' : app.slice(drawerStart, drawerEnd);
    expect(profileMenu).not.toContain("text('లాగౌట్','Logout')");
    expect(drawer).toContain("text('లాగౌట్','Logout')");
    expect(drawer.indexOf("id:'settings'")).toBeLessThan(drawer.indexOf("text('లాగౌట్','Logout')"));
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
    expect(app).not.toContain('Fingerprint Lock is available only in the Android APK');
    expect(app).not.toContain('The ledger is AES-GCM encrypted with your PIN');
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
  it('allows four to six digits for a new PIN while preserving existing cold-start unlock', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('d{4,6}$/.test(pinNew)');
    expect(app).toContain("PIN must be 4–6 digits");
    expect(app).toContain('maxLength={6} value={pinNew}');
    expect(app).toContain('maxLength={6} value={pinConfirm}');
    expect(app).toContain('async function unlockWithPin(pinValue = pinInput)');
  });
});

describe('cold-start PIN and fingerprint lock behavior', () => {
  it('locks after a cold launch but does not relock when switching apps', () => {
    const app = read('../src/App.jsx');
    expect(app).toContain('const [locked, setLocked] = useState(() => Boolean(readLock()))');
    expect(app).toContain('setPeople(restored); setSessionKey(key); setLocked(false)');
    expect(app).toContain('await BiometricAuth.authenticate');
    expect(app).toContain("appMode: (value || {}).appMode === 'home' ? 'home' : 'regular'");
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
