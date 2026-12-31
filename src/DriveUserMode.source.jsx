import React, { useEffect, useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Smartphone, House, ShieldCheck, Clock, ChevronDown } from 'lucide-react';
import { buildDriveMultipartBody, createDriveEncryptionKey, decryptDriveBackupWithKey, encryptDriveBackupWithKey, bytesToBase64 } from './driveCrypto.js';
import { isValidBackup } from './ledger.js';

let googleIdentityPromise;
function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  if (!googleIdentityPromise) {
    googleIdentityPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-tr-google-identity]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.google), { once: true });
        existing.addEventListener('error', () => reject(new Error('Google sign-in could not load')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.dataset.trGoogleIdentity = 'true';
      script.onload = () => window.google?.accounts?.oauth2
        ? resolve(window.google)
        : reject(new Error('Google authorization is unavailable'));
      script.onerror = () => reject(new Error('Google sign-in could not load'));
      document.head.appendChild(script);
    }).catch(error => {
      googleIdentityPromise = null;
      throw error;
    });
  }
  return googleIdentityPromise;
}

async function driveRequest(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + token,
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Google Drive authorization expired. Connect again.');
    let detail = '';
    try { detail = (await response.json()).error?.message || ''; } catch { /* use status below */ }
    throw new Error(detail || 'Google Drive request failed (' + response.status + ')');
  }
  return response;
}

// Shared OAuth scopes are requested by App.jsx: openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata
export function DriveBackupPanel({ backupData, onRestore, clientId = '', expectedEmail = '', sharedAccessToken = '', onGoogleLogin, onGoogleLogout, lang = 'te' }) {
  const te = lang === 'te';
  const t = (teText, enText) => te ? teText : enText;
  const [token, setToken] = useState('');
  const [encryptionKey, setEncryptionKey] = useState(null);
  const [backups, setBackups] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [sectionOpen, setSectionOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoEnabled, setAutoEnabled] = useState(() => localStorage.getItem('tr-drive-auto-enabled') === 'true');
  const [autoFrequency, setAutoFrequency] = useState(() => localStorage.getItem('tr-drive-auto-frequency') || 'daily');
  const [autoDay, setAutoDay] = useState(() => localStorage.getItem('tr-drive-auto-day') || '1');
  const [autoTime, setAutoTime] = useState(() => localStorage.getItem('tr-drive-auto-time') || '21:00');

  function saveAutoBackupSettings() {
    localStorage.setItem('tr-drive-auto-enabled', String(autoEnabled));
    localStorage.setItem('tr-drive-auto-frequency', autoFrequency);
    localStorage.setItem('tr-drive-auto-day', autoDay);
    localStorage.setItem('tr-drive-auto-time', autoTime);
    setAutoOpen(false);
    setStatus(t('Auto Backup సెట్టింగ్స్ సేవ్ అయ్యాయి','Auto Backup settings saved'));
  }

  async function listBackups(accessToken = token) {
    if (!accessToken) return;
    const query = "appProperties has { key='trAccountant' and value='backup-v2' } and trashed=false";
    const url = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(query) +
      '&orderBy=modifiedTime%20desc&pageSize=20&fields=files(id,name,modifiedTime,size)';
    const response = await driveRequest(url, accessToken);
    const result = await response.json();
    const files = Array.isArray(result.files) ? result.files : [];
    setBackups(files);
    setSelectedId(current => files.some(file => file.id === current) ? current : (files[0]?.id || ''));
    return files;
  }

  async function connectDrive() {
    if (token) {
      setStatus(t('Google Drive ఇప్పటికే కనెక్ట్ అయింది','Google Drive is already connected'));
      return;
    }
    if (!sharedAccessToken) {
      await onGoogleLogin?.();
      return; // sharedAccessToken effect completes Drive setup after the common login
    }
    setStatus(t('Google Drive కనెక్షన్ సిద్ధమవుతోంది…','Google Drive connection is being prepared…'));
  }

  useEffect(() => {
    if (!sharedAccessToken) return;
    let active = true;
    (async () => {
      try {
        const identityResponse = await driveRequest('https://www.googleapis.com/oauth2/v3/userinfo', sharedAccessToken);
        const identity = await identityResponse.json();
        if (!identity.email || !identity.email_verified) {
          throw new Error(t('ధృవీకరించిన Google ఖాతాను ఎంచుకోండి','Choose a verified Google account to connect Drive'));
        }
        const key = await getOrCreateDriveEncryptionKey(sharedAccessToken);
        if (!active) return;
        setToken(sharedAccessToken);
        setEncryptionKey(key);
        await listBackups(sharedAccessToken);
        if (active) setStatus('');
      } catch (error) {
        if (active) { setToken(''); setEncryptionKey(null); setStatus(error.message || t('Google Drive కనెక్షన్ విఫలమైంది','Could not connect to Google Drive')); }
      }
    })();
    return () => { active = false; };
  }, [sharedAccessToken, expectedEmail]);

  async function getOrCreateDriveEncryptionKey(accessToken = token) {
    const keyName = 'tr-personal-account-drive-key-v1.json';
    const query = "name='" + keyName + "' and trashed=false";
    const listUrl = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(query) + '&spaces=appDataFolder&pageSize=10&fields=files(id,name)';
    const listResponse = await driveRequest(listUrl, accessToken);
    const list = await listResponse.json();
    const existing = list.files?.[0];
    if (existing) {
      const response = await driveRequest('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(existing.id) + '?alt=media', accessToken);
      const saved = await response.json();
      if (saved?.format !== 'TR-PERSONAL-ACCOUNT-KEY-v1' || typeof saved.key !== 'string') throw new Error('Drive recovery key file is invalid.');
      const raw = Uint8Array.from(atob(saved.key), character => character.charCodeAt(0));
      if (raw.length !== 32) throw new Error('Drive recovery key is damaged.');
      return raw;
    }
    const raw = createDriveEncryptionKey();
    const keyPayload = JSON.stringify({ format: 'TR-PERSONAL-ACCOUNT-KEY-v1', key: bytesToBase64(raw) });
    const boundary = 'trkey_' + Array.from(crypto.getRandomValues(new Uint8Array(16))).map(value => value.toString(16).padStart(2, '0')).join('');
    const metadata = { name: keyName, mimeType: 'application/json', parents: ['appDataFolder'] };
    const body = buildDriveMultipartBody(boundary, metadata, keyPayload);
    await driveRequest('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', accessToken, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body });
    return raw;
  }
  async function createBackup() {
    if (!token) { setStatus(t('ముందుగా Google Drive కనెక్ట్ చేయండి','Connect Google Drive first')); return; }
    if (!encryptionKey) { setStatus(t('ఎన్‌క్రిప్షన్ కీ సిద్ధంగా లేదు. మళ్లీ Google Drive Connect చేయండి','Encryption key is unavailable. Reconnect Google Drive')); return; }
    setBusy(true);
    setStatus('');
    try {
      const encrypted = await encryptDriveBackupWithKey(backupData, encryptionKey);
      const boundary = 'traccountant_' + Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map(value => value.toString(16).padStart(2, '0')).join('');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const metadata = {
        name: 'TR ACCOUNTANT backup ' + stamp + '.enc',
        mimeType: 'application/json',
        appProperties: { trAccountant: 'backup-v2' },
        description: 'Encrypted TR Personal Account backup. Recovery key is stored in this Google account app data.'
      };
      const body = buildDriveMultipartBody(boundary, metadata, encrypted);
      await driveRequest('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime', token, {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body
      });
      await listBackups(token);
      setStatus(t('ఎన్‌క్రిప్ట్ చేసిన బ్యాకప్ Google Driveలో సేవ్ అయింది','Encrypted backup saved to Google Drive'));
    } catch (error) {
      if (/authorization expired/i.test(error.message)) setToken('');
      setStatus(error.message || t('బ్యాకప్ సేవ్ కాలేదు','Could not save backup'));
    } finally {
      setBusy(false);
    }
  }

  async function restoreSelected() {
    if (!token) { setStatus(t('ముందుగా Google Drive Connect చేయండి','Connect Google Drive first')); return; }
    let restoreId = selectedId;
    if (!restoreId) {
      const available = await listBackups(token);
      restoreId = available?.[0]?.id || '';
    }
    if (!restoreId) { setStatus(t('Driveలో బ్యాకప్ లేదు','No backup found in Google Drive')); return; }
    if (!encryptionKey) { setStatus(t('ఎన్‌క్రిప్షన్ కీ సిద్ధంగా లేదు. మళ్లీ Google Drive Connect చేయండి','Encryption key is unavailable. Reconnect Google Drive')); return; }
    setBusy(true);
    setStatus('');
    try {
      const response = await driveRequest('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(restoreId) + '?alt=media', token);
      const envelope = await response.json();
      const value = await decryptDriveBackupWithKey(envelope, encryptionKey);
      if (!isValidBackup(value) || !['TR ACCOUNTANT', 'TR BOOK'].includes(value.app)) {
        throw new Error('The selected file is not a valid TR ACCOUNTANT backup');
      }
      await onRestore(value);
      setStatus(t('డేటా Google Drive నుంచి Restore అయింది','Data restored from Google Drive'));
    } catch (error) {
      if (/authorization expired/i.test(error.message)) setToken('');
      setStatus(error.message || t('Restore విఫలమైంది. పాస్‌ఫ్రేజ్ తనిఖీ చేయండి','Restore failed. Check the selected backup and reconnect Google Drive'));
    } finally {
      setBusy(false);
    }
  }

  return <section className="driveBackupPanel driveBackupRows">
    <button className="settingrow driveBackupHeading" type="button" aria-expanded={sectionOpen} onClick={() => setSectionOpen(value => !value)}>
      <Cloud size={19}/><div><b>{t('Google Drive Backup','Google Drive Backup')}</b></div><ChevronDown size={18} style={{ transform: sectionOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform .2s ease' }}/>
    </button>
    {sectionOpen && <>
    <div className="settingrow driveEmailLoginRow">
      <Cloud size={19}/>
      <div className="driveEmailIdentity"><b>{expectedEmail || t('మెయిల్ అడ్రస్ లేదు','No email address')}</b></div>
      <button className="secondary driveEmailLoginButton" type="button" onClick={expectedEmail ? async () => { await onGoogleLogout?.(); setToken(''); setEncryptionKey(null); setBackups([]); setSelectedId(''); setStatus(''); } : connectDrive} disabled={busy}>
        {expectedEmail ? t('లాగౌట్','Logout') : t('లాగిన్','Login')}
      </button>
    </div>
    {token && (
      <>
        <button className="settingrow" type="button" onClick={createBackup} disabled={busy}>
          <CloudUpload size={19}/><div><b>{t('Backup Now','Backup Now')}</b></div><span>›</span>
        </button>
        <button className="settingrow" type="button" onClick={restoreSelected} disabled={busy}>
          <CloudDownload size={19}/><div><b>{t('Restore Now','Restore Now')}</b></div><span>›</span>
        </button>
        <button className="settingrow" type="button" onClick={() => setAutoOpen(value => !value)}>
          <Clock size={19}/><div><b>{t('Auto Backup','Auto Backup')}</b><small>{autoEnabled ? t('ఆన్','On') : t('ఆఫ్','Off')}</small></div><span>›</span>
        </button>
        {autoOpen && (
          <div className="driveAutoSettings">
            <label className="driveAutoToggle"><input type="checkbox" checked={autoEnabled} onChange={event => setAutoEnabled(event.target.checked)}/>{t('Automatic Backup ON','Automatic Backup ON')}</label>
            <label>{t('ఎంత తరచుగా?','Frequency')}</label>
            <select className="field" value={autoFrequency} onChange={event => setAutoFrequency(event.target.value)}>
              <option value="daily">{t('Daily','Daily')}</option><option value="weekly">{t('Weekly','Weekly')}</option>
            </select>
            {autoFrequency === 'weekly' && <>
              <label>{t('వారం రోజు','Day of week')}</label>
              <select className="field" value={autoDay} onChange={event => setAutoDay(event.target.value)}>
                {['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day,index) => <option key={day} value={String(index)}>{t(['ఆదివారం','సోమవారం','మంగళవారం','బుధవారం','గురువారం','శుక్రవారం','శనివారం'][index],day)}</option>)}
              </select>
            </>}
            <label>{t('బ్యాకప్ సమయం','Backup time')}</label>
            <input className="field" type="time" value={autoTime} onChange={event => setAutoTime(event.target.value)}/>
            <button className="secondary" type="button" onClick={saveAutoBackupSettings}>{t('Save','Save')}</button>
          </div>
        )}
      </>
    )}
    {busy && <p className="lockNote">{t('దయచేసి వేచి ఉండండి…','Please wait…')}</p>}
    {status && <p className="lockNote" role="status">{status}</p>}
    </>}
  </section>;
}

export function UserModePanel({ mode = 'regular', onChange, native = false, lang = 'te' }) {
  const te = lang === 'te';
  const t = (teText, enText) => te ? teText : enText;
  return <section className="extraPanel userModePanel">
    <div className="extraHeading">
      <div><h3>{t('యాప్ ప్రారంభ మోడ్','App launch mode')}</h3><p>{t('సాధారణ యాప్ లేదా Home / Default Launcher','Regular app or Home / Default Launcher')}</p></div>
      <Smartphone size={22}/>
    </div>
    <button type="button" className={'settingrow ' + (mode === 'regular' ? 'selected' : '')} onClick={() => onChange?.('regular')}>
      <Smartphone size={19}/><div><b>{t('Regular App Mode','Regular App Mode')}</b><small>{t('సాధారణ యాప్‌లా App Drawer నుంచి తెరవండి','Open normally from the app drawer')}</small></div><span>{mode === 'regular' ? '✓' : ''}</span>
    </button>
    <button type="button" className={'settingrow ' + (mode === 'home' ? 'selected' : '')} onClick={() => onChange?.('home')} disabled={!native}>
      <House size={19}/><div><b>{t('Home / Default Launcher Mode','Home / Default Launcher Mode')}</b><small>{native ? t('Android Home App ఎంపికకు సిద్ధం','Available for Android Home app selection') : t('Android APKలో మాత్రమే అందుబాటులో ఉంటుంది','Available in the Android APK only')}</small></div><span>{mode === 'home' ? '✓' : ''}</span>
    </button>
    {mode === 'home' && native && <p className="lockNote">{t('Android Settings → Apps → Default apps → Home appలో TR ACCOUNTANT ఎంచుకోండి. Android సిస్టమ్ అనుమతి ఇచ్చిన తర్వాతే ఇది Default Home అవుతుంది.','Open Android Settings → Apps → Default apps → Home app and select TR ACCOUNTANT. Android must approve it before it becomes the default Home app.')}</p>}
  </section>;
}
