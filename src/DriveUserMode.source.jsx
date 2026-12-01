import React, { useState } from 'react';
import { HardDrive, DownloadCloud, UploadCloud, Home, Smartphone, Settings } from 'lucide-react';
import { isValidBackup } from './ledger.js';
import { bytesToBase64 } from './driveCrypto.js';
import { Capacitor } from '@capacitor/core';

const labels = (te, en, lang) => lang === 'te' ? te : en;

function encryptDriveBackup(value, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
    .then(material => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 180000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt']))
    .then(async key => {
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value)));
      
      return JSON.stringify({ format: 'TRBOOK-DRIVE-ENCRYPTED-v1', salt: bytesToBase64(salt), iv: bytesToBase64(iv), cipher: bytesToBase64(cipher) });
    });
}

async function decryptDriveBackup(envelope, passphrase) {
  if (envelope?.format !== 'TRBOOK-DRIVE-ENCRYPTED-v1') throw new Error('Unsupported encrypted backup format');
  const b64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(envelope.salt), iterations: 180000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(envelope.iv) }, key, b64(envelope.cipher));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return window.google;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Google Identity Services failed to load'));
    document.head.appendChild(script);
  });
  if (!window.google?.accounts?.oauth2) throw new Error('Google Identity Services is unavailable');
  return window.google;
}

export function DriveBackupPanel({ people, extras, onRestore, lang }) {
  const t = (te, en) => labels(te, en, lang);
  const configuredClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const [clientIdInput, setClientIdInput] = useState(() => localStorage.getItem('trbook-drive-client-id') || configuredClientId);
  const [token, setToken] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  function saveClientId(value) {
    setClientIdInput(value);
    setToken('');
    setStatus('');
    if (value.trim()) localStorage.setItem('trbook-drive-client-id', value.trim());
    else localStorage.removeItem('trbook-drive-client-id');
  }

  async function connect() {
    const chosenClientId = clientIdInput.trim();
    if (!chosenClientId) {
      setStatus(t('Google OAuth Client ID నమోదు చేయండి', 'Enter a Google OAuth Client ID'));
      return;
    }
    localStorage.setItem('trbook-drive-client-id', chosenClientId);
    try {
      setBusy(true);
      setStatus('');
      const google = await loadGoogleIdentity();
      const client = google.accounts.oauth2.initTokenClient({
        client_id: chosenClientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: response => {
          setBusy(false);
          if (response.error) {
            setStatus(response.error_description || response.error);
            setToken('');
          } else {
            setToken(response.access_token);
            setStatus(t('Google Drive కనెక్ట్ అయింది', 'Google Drive connected'));
          }
        }
      });
      client.requestAccessToken({ prompt: 'consent' });
    } catch (error) {
      setBusy(false);
      setStatus(t('Google Drive కనెక్షన్ విఫలమైంది', 'Google Drive connection failed') + ': ' + error.message);
    }
  }

  async function upload() {
    if (!token || pass.length < 8) {
      setStatus(t('Drive కనెక్ట్ చేసి కనీసం 8 అక్షరాల passphrase నమోదు చేయండి', 'Connect Drive and enter a passphrase of at least 8 characters'));
      return;
    }
    try {
      setBusy(true);
      setStatus('');
      const encrypted = await encryptDriveBackup({ app: 'TR BOOK', version: 3, exportedAt: new Date().toISOString(), people, extras }, pass);
      const backupName = 'TR BOOK encrypted backup';
      const search = await fetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("name contains '" + backupName + "' and mimeType='application/json' and trashed=false") + '&orderBy=modifiedTime desc&pageSize=10&fields=files(id,name,modifiedTime)', { headers: { Authorization: 'Bearer ' + token } });
      if (!search.ok) throw new Error('Drive backup search HTTP ' + search.status);
      const existing = (await search.json()).files || [];
      const boundary = 'TRBOOK' + crypto.randomUUID().replace(/-/g, '');
      const body = '--' + boundary + '\\r\\nContent-Type: application/json; charset=UTF-8\\r\\n\\r\\n' +
        JSON.stringify({ name: backupName, mimeType: 'application/json' }) +
        '\\r\\n--' + boundary + '\\r\\nContent-Type: application/json\\r\\n\\r\\n' + encrypted + '\\r\\n--' + boundary + '--';
      const fileId = existing[0]?.id;
      const response = await fetch('https://www.googleapis.com/upload/drive/v3/files' + (fileId ? '/' + encodeURIComponent(fileId) : '') + '?uploadType=multipart&fields=id,name,modifiedTime', {
        method: fileId ? 'PATCH' : 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'multipart/related; boundary=' + boundary },
        body
      });
      if (!response.ok) throw new Error('Drive upload HTTP ' + response.status);
      setStatus(fileId ? t('పాత బ్యాకప్‌ను తాజా ఎన్‌క్రిప్ట్ చేసిన బ్యాకప్‌తో అప్డేట్ చేశాం', 'Updated the existing encrypted Drive backup') : t('ఎన్‌క్రిప్ట్ చేసిన బ్యాకప్ Driveలో సేవ్ అయింది', 'Encrypted backup uploaded to Drive'));
    } catch (error) {
      setStatus(t('Drive బ్యాకప్ విఫలమైంది', 'Drive backup failed') + ': ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (!token || pass.length < 8) {
      setStatus(t('Drive కనెక్ట్ చేసి కనీసం 8 అక్షరాల passphrase నమోదు చేయండి', 'Connect Drive and enter a passphrase of at least 8 characters'));
      return;
    }
    try {
      setBusy(true);
      setStatus('');
      const list = await fetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("name contains 'TR BOOK encrypted backup' and mimeType='application/json' and trashed=false") + '&orderBy=modifiedTime desc&pageSize=10&fields=files(id,name,modifiedTime)', { headers: { Authorization: 'Bearer ' + token } });
      if (!list.ok) throw new Error('Drive list HTTP ' + list.status);
      const files = (await list.json()).files || [];
      if (!files.length) throw new Error('No encrypted TR BOOK backup found');
      const response = await fetch('https://www.googleapis.com/drive/v3/files/' + files[0].id + '?alt=media', { headers: { Authorization: 'Bearer ' + token } });
      if (!response.ok) throw new Error('Drive download HTTP ' + response.status);
      const payload = await decryptDriveBackup(await response.json(), pass);
      if (!isValidBackup({ people: payload.people })) throw new Error('Backup data validation failed');
      if (!confirm(t('Drive బ్యాకప్ మీ ప్రస్తుత ఖాతాలను భర్తీ చేస్తుంది. కొనసాగించాలా?', 'Drive backup will replace current ledger data. Continue?'))) return;
      const restored = await onRestore(payload);
      if (restored === false) throw new Error('Restore could not be saved on this device');
      setStatus(t('Drive బ్యాకప్ రీస్టోర్ అయింది', 'Drive backup restored'));
    } catch (error) {
      setStatus(t('Drive restore విఫలమైంది', 'Drive restore failed') + ': ' + error.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="drivePanel">
    <div className="extraHeading"><div><h3>{t('Google Drive Backup', 'Google Drive Backup')}</h3><p>{t('ఎన్‌క్రిప్ట్ చేసిన బ్యాకప్ మాత్రమే', 'Encrypted backups only')}</p></div><HardDrive size={21}/></div>
    <p className="driveHint">{t('బ్యాకప్ ఫైల్ AES-GCMతో encrypt అవుతుంది. Passphraseను Driveలో సేవ్ చేయదు.', 'Backup is AES-GCM encrypted. The passphrase is never stored in Drive.')}</p>
    <label>{t('Google OAuth Client ID', 'Google OAuth Client ID')}</label>
    <input className="extraField" type="text" value={clientIdInput} onChange={e => saveClientId(e.target.value)} placeholder="xxxxx.apps.googleusercontent.com"/>
    <small className="driveHint">{t('Google Cloud Consoleలో Web OAuth Client ID సృష్టించి ఈ app originను Authorized JavaScript originsలో చేర్చండి.', 'Create a Web OAuth Client ID in Google Cloud Console and add this app origin to Authorized JavaScript origins.')}</small>
    <button className="extraSecondary" disabled={busy} onClick={connect}><DownloadCloud size={17}/>{token ? t('Drive కనెక్ట్ అయింది', 'Drive connected') : t('Google Drive కనెక్ట్', 'Connect Google Drive')}</button>
    <label>{t('బ్యాకప్ encryption passphrase', 'Backup encryption passphrase')}</label>
    <input className="extraField" type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder={t('కనీసం 8 అక్షరాలు', 'At least 8 characters')}/>
    <div className="driveActions"><button className="extraPrimary" disabled={busy || !token || pass.length < 8} onClick={upload}><UploadCloud size={16}/>{t('Driveలో Backup', 'Back up to Drive')}</button><button className="extraSecondary" disabled={busy || !token || pass.length < 8} onClick={restore}><DownloadCloud size={16}/>{t('Drive Restore', 'Restore from Drive')}</button></div>
    {status && <p className="driveStatus">{status}</p>}
  </div>;
}

export function UserModePanel({ mode, onChange, lang }) {
  const t = (te, en) => labels(te, en, lang);
  return <div className="drivePanel"><div className="extraHeading"><div><h3>{t('User Mode', 'User Mode')}</h3><p>{t('సాధారణ యాప్ లేదా Home App', 'Regular app or Home app')}</p></div><Home size={21}/></div>
    <div className="modeCards"><button className={mode === 'regular' ? 'active' : ''} onClick={() => onChange('regular')}><Smartphone/><b>{t('Regular App Mode', 'Regular App Mode')}</b><small>{t('సాధారణ Android యాప్', 'Normal Android app behavior')}</small></button><button className={mode === 'home' ? 'active' : ''} onClick={() => onChange('home')}><Home/><b>{t('Home App Mode', 'Home App Mode')}</b><small>{t('Android Default Homeగా ఎంచుకోవడానికి Settings తెరుస్తుంది', 'Opens Android Home settings to select TR BOOK')}</small></button></div>
    {mode === 'home' && <button className="extraSecondary" onClick={() => { if (Capacitor.isNativePlatform()) window.location.href = 'intent:#Intent;action=android.settings.HOME_SETTINGS;end'; else alert(t('Home App Mode Android యాప్‌లో మాత్రమే', 'Home App mode is available only in the Android app')); }}><Settings size={17}/>{t('Android Home Settings తెరవండి', 'Open Android Home settings')}</button>}
    <p className="driveHint">{t('Home App mode Android default launcher API ద్వారా పనిచేస్తుంది. ఇది kiosk/lockdown కాదు; Home appని మీరు Android Settingsలో ఎంపిక చేయాలి.', 'Home App mode uses Android’s default launcher selection. It is not kiosk/lockdown; you must choose the Home app in Android Settings.')}</p>
  </div>;
}
