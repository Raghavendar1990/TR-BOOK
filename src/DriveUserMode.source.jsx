import React, { useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Smartphone, House, ShieldCheck, RefreshCw, LogOut } from 'lucide-react';
import { buildDriveMultipartBody, decryptDriveBackup, encryptDriveBackup } from './driveCrypto.js';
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

export function DriveBackupPanel({ backupData, onRestore, clientId = '', expectedEmail = '', lang = 'te' }) {
  const te = lang === 'te';
  const t = (teText, enText) => te ? teText : enText;
  const [token, setToken] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [backups, setBackups] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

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
    if (!expectedEmail || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(expectedEmail)) {
      setStatus(t('ముందుగా ఇదే Gmail ఖాతాతో Login చేయండి','Sign in to your Gmail account first'));
      return;
    }
    if (!clientId) {
      setStatus(t('Google OAuth Client ID సెటప్ కాలేదు. GitHub Actions Variablesలో VITE_GOOGLE_CLIENT_ID జోడించాలి.',
        'Google OAuth Client ID is not configured. Add VITE_GOOGLE_CLIENT_ID to GitHub Actions Variables.'));
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      const google = await loadGoogleIdentity();
      const accessToken = await new Promise((resolve, reject) => {
        const client = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'openid email https://www.googleapis.com/auth/drive.file',
          include_granted_scopes: true,
          callback: response => {
            if (response.error || !response.access_token) {
              reject(new Error(response.error_description || response.error || 'Google Drive authorization was not granted'));
              return;
            }
            resolve(response.access_token);
          },
          error_callback: error => reject(new Error(error?.message || 'Google Drive authorization failed'))
        });
        client.requestAccessToken({ prompt: 'consent' });
      });
      const identityResponse = await driveRequest('https://www.googleapis.com/oauth2/v3/userinfo', accessToken);
      const identity = await identityResponse.json();
      if (!identity.email || !identity.email_verified || identity.email.trim().toLowerCase() !== expectedEmail.trim().toLowerCase()) {
        throw new Error(t('ప్రొఫైల్‌లోని Gmail ఖాతానే ఎంచుకోండి','Choose the same verified Gmail account used for this profile'));
      }
      setToken(accessToken);
      await listBackups(accessToken);
      setStatus(t('Google Drive అనుమతి విజయవంతంగా పొందబడింది','Google Drive connected with your permission'));
    } catch (error) {
      setToken('');
      setStatus(error.message || t('Google Drive కనెక్షన్ విఫలమైంది','Could not connect to Google Drive'));
    } finally {
      setBusy(false);
    }
  }

  async function createBackup() {
    if (!token) { setStatus(t('ముందుగా Google Drive Connect చేయండి','Connect Google Drive first')); return; }
    if (passphrase.trim().length < 12) { setStatus(t('కనీసం 12 అక్షరాల బ్యాకప్ పాస్‌ఫ్రేజ్ ఇవ్వండి','Enter a backup passphrase with at least 12 characters')); return; }
    setBusy(true);
    setStatus('');
    try {
      const encrypted = await encryptDriveBackup(backupData, passphrase);
      const boundary = 'traccountant_' + Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map(value => value.toString(16).padStart(2, '0')).join('');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const metadata = {
        name: 'TR ACCOUNTANT backup ' + stamp + '.enc',
        mimeType: 'application/json',
        appProperties: { trAccountant: 'backup-v2' },
        description: 'Encrypted TR ACCOUNTANT backup. Contents are protected by a user passphrase.'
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
    if (!selectedId) { setStatus(t('Restore చేయడానికి బ్యాకప్ ఎంచుకోండి','Select a backup to restore')); return; }
    if (passphrase.trim().length < 12) { setStatus(t('బ్యాకప్ పాస్‌ఫ్రేజ్ నమోదు చేయండి','Enter the backup passphrase')); return; }
    setBusy(true);
    setStatus('');
    try {
      const response = await driveRequest('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(selectedId) + '?alt=media', token);
      const envelope = await response.json();
      const value = await decryptDriveBackup(envelope, passphrase);
      if (!isValidBackup(value) || !['TR ACCOUNTANT', 'TR BOOK'].includes(value.app)) {
        throw new Error('The selected file is not a valid TR ACCOUNTANT backup');
      }
      await onRestore(value);
      setStatus(t('డేటా Google Drive నుంచి Restore అయింది','Data restored from Google Drive'));
    } catch (error) {
      if (/authorization expired/i.test(error.message)) setToken('');
      setStatus(error.message || t('Restore విఫలమైంది. పాస్‌ఫ్రేజ్ తనిఖీ చేయండి','Restore failed. Check the passphrase'));
    } finally {
      setBusy(false);
    }
  }

  return <section className="extraPanel driveBackupPanel">
    <div className="extraHeading">
      <div><h3>{t('ఎన్‌క్రిప్ట్ చేసిన Google Drive బ్యాకప్','Encrypted Google Drive Backup')}</h3><p>{t('మీ ప్రొఫైల్ Gmail ఖాతాకు, మీ అనుమతితో మాత్రమే కనెక్ట్ అవుతుంది','Connects only to your profile Gmail account, with your permission')}</p></div>
      <ShieldCheck size={22}/>
    </div>
    <div className="settingrow">
      <Cloud size={19}/>
      <div><b>{token ? t('Google Drive కనెక్ట్ అయింది','Google Drive connected') : t('Google Drive ఇంకా కనెక్ట్ కాలేదు','Google Drive not connected')}</b><small>{t('ఫైల్ కంటెంట్ AES-256-GCMతో ఎన్‌క్రిప్ట్ అవుతుంది','Backup contents are encrypted with AES-256-GCM')}</small></div>
    </div>
    {!token
      ? <button className="primary" type="button" onClick={connectDrive} disabled={busy}><Cloud size={17}/>{t('Google Drive Connect','Connect Google Drive')}</button>
      : <div className="extraTabs">
          <button type="button" onClick={() => listBackups().then(() => setStatus(t('బ్యాకప్ జాబితా నవీకరించబడింది','Backup list refreshed'))).catch(error => setStatus(error.message))} disabled={busy}><RefreshCw size={15}/>{t('Refresh','Refresh')}</button>
          <button type="button" onClick={() => { setToken(''); setBackups([]); setSelectedId(''); setStatus(t('ఈ సెషన్ నుంచి Drive డిస్‌కనెక్ట్ అయింది','Drive disconnected for this session')); }} disabled={busy}><LogOut size={15}/>{t('Disconnect','Disconnect')}</button>
        </div>}
    <label>{t('బ్యాకప్ పాస్‌ఫ్రేజ్ (కనీసం 12 అక్షరాలు)','Backup passphrase (at least 12 characters)')}</label>
    <input className="field" type="password" autoComplete="new-password" minLength={12} value={passphrase} onChange={event => setPassphrase(event.target.value)} placeholder={t('మీరు గుర్తుంచుకునే రహస్య పాస్‌ఫ్రేజ్','Choose a passphrase only you know')}/>
    <p className="lockNote">{t('ఈ పాస్‌ఫ్రేజ్ యాప్‌లో లేదా Google Driveలో సేవ్ చేయబడదు. Restore సమయంలో ఇదే పాస్‌ఫ్రేజ్ అవసరం.','The passphrase is never stored by the app or in Google Drive. You need the same passphrase to restore.')}</p>
    <div className="extraTabs">
      <button type="button" onClick={createBackup} disabled={busy || !token}><CloudUpload size={16}/>{t('Backup Now','Backup Now')}</button>
      <button type="button" onClick={restoreSelected} disabled={busy || !token || !selectedId}><CloudDownload size={16}/>{t('Restore Selected','Restore Selected')}</button>
    </div>
    <label>{t('Drive బ్యాకప్‌లు','Drive backups')}</label>
    <select className="field" value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={!token || busy}>
      <option value="">{t('బ్యాకప్ ఎంచుకోండి','Select a backup')}</option>
      {backups.map(file => <option key={file.id} value={file.id}>{file.name} • {file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : ''}</option>)}
    </select>
    {busy && <p className="lockNote">{t('దయచేసి వేచి ఉండండి…','Please wait…')}</p>}
    {status && <p className="lockNote" role="status">{status}</p>}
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
