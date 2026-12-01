import React, { useEffect, useState } from 'react';
import { HardDrive, DownloadCloud, UploadCloud, Home, Smartphone, Settings } from 'lucide-react';
import { isValidBackup } from './ledger.js';
import { buildDriveMultipartBody, encryptDriveBackup, decryptDriveBackup } from './driveCrypto.js';
import { Capacitor } from '@capacitor/core';

const labels = (te, en, lang) => lang === 'te' ? te : en;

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

export function DriveBackupPanel({ people, extras, onRestore, lang, profileEmail = '', onAccountEmail }) {
  const t = (te, en) => labels(te, en, lang);
  const configuredClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const [token, setToken] = useState('');
  const [connectedEmail, setConnectedEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const expected = String(profileEmail || '').trim().toLowerCase();
    if (connectedEmail && expected && connectedEmail.toLowerCase() !== expected) {
      setToken('');
      setConnectedEmail('');
      setStatus(t('ప్రొఫైల్ Gmail మారింది. అదే Gmailతో Driveను మళ్లీ కనెక్ట్ చేయండి.','Profile Gmail changed. Reconnect Drive with the same Gmail account.'));
    }
  }, [profileEmail, connectedEmail]);

  function requirePassphrase() {
    if (pass.trim().length < 12) {
      setStatus(t('బ్యాకప్ పాస్‌ఫ్రేజ్ కనీసం 12 అక్షరాలు ఉండాలి','Enter a backup passphrase with at least 12 characters'));
      return false;
    }
    return true;
  }

  async function connect() {
    const chosenClientId = configuredClientId.trim();
    if (!chosenClientId) { setStatus(t('Google Drive కనెక్షన్ ఇంకా సెటప్ కాలేదు', 'Google Drive connection is not configured yet')); return; }
    try {
      setBusy(true);
      setStatus('');
      const google = await loadGoogleIdentity();
      const client = google.accounts.oauth2.initTokenClient({
        client_id: chosenClientId,
        scope: 'openid email profile https://www.googleapis.com/auth/drive.file',
        callback: async response => {
          try {
            if (response.error || !response.access_token) throw new Error(response.error_description || response.error || 'Google authorization failed');
            const identity = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: 'Bearer ' + response.access_token }
            });
            if (!identity.ok) throw new Error('Could not verify the selected Google account');
            const user = await identity.json();
            if (!user.email || !user.email_verified) throw new Error('A verified Google email is required');
            const expected = String(profileEmail || '').trim().toLowerCase();
            if (expected && expected !== user.email.toLowerCase()) {
              throw new Error(t('ప్రొఫైల్‌లోని Gmailతోనే Drive కనెక్ట్ చేయండి','Connect Drive using the same Gmail saved in your profile'));
            }
            if (!expected && onAccountEmail) {
              const saved = await onAccountEmail(user.email);
              if (saved === false) throw new Error('Could not save the verified Gmail address to your profile');
            }
            setToken(response.access_token);
            setConnectedEmail(user.email);
            setStatus(t('అదే Gmail ఖాతాతో Google Drive కనెక్ట్ అయింది','Google Drive connected to the same Gmail account') + ': ' + user.email);
          } catch (error) {
            setToken('');
            setConnectedEmail('');
            setStatus(t('Google Drive కనెక్షన్ విఫలమైంది','Google Drive connection failed') + ': ' + error.message);
          } finally {
            setBusy(false);
          }
        }
      });
      client.requestAccessToken({ prompt: 'select_account' });
    } catch (error) {
      setBusy(false);
      setStatus(t('Google Drive కనెక్షన్ విఫలమైంది', 'Google Drive connection failed') + ': ' + error.message);
    }
  }

  async function upload() {
    if (!token) {
      setStatus(t('ముందుగా Google Drive కనెక్ట్ చేయండి', 'Connect Google Drive first'));
      return;
    }
    if (!requirePassphrase()) return;
    try {
      setBusy(true);
      setStatus('');
      const encrypted = await encryptDriveBackup({ app: 'TR BOOK', version: 3, exportedAt: new Date().toISOString(), people, extras }, pass);
      const backupName = 'TR BOOK encrypted backup';
      const search = await fetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("name contains '" + backupName + "' and mimeType='application/json' and trashed=false") + '&orderBy=modifiedTime desc&pageSize=10&fields=files(id,name,modifiedTime)', { headers: { Authorization: 'Bearer ' + token } });
      if (!search.ok) throw new Error('Drive backup search HTTP ' + search.status);
      const existing = (await search.json()).files || [];
      const boundary = 'TRBOOK' + crypto.randomUUID().replace(/-/g, '');
      const body = buildDriveMultipartBody(boundary, { name: backupName, mimeType: 'application/json' }, encrypted);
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
    if (!token) {
      setStatus(t('ముందుగా Google Drive కనెక్ట్ చేయండి', 'Connect Google Drive first'));
      return;
    }
    if (!requirePassphrase()) return;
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
    <div className="extraHeading"><div><h3>{t('Google Drive Backup', 'Google Drive Backup')}</h3><p>{t('మీ Google Driveలో బ్యాకప్', 'Backup to your Google Drive')}</p></div><HardDrive size={21}/></div>
    <label htmlFor="drive-backup-passphrase">{t('బ్యాకప్ రహస్య పాస్‌ఫ్రేజ్','Backup encryption passphrase')}</label>
    <input id="drive-backup-passphrase" className="extraField" type="password" autoComplete="new-password" value={pass} onChange={event => setPass(event.target.value)} placeholder={t('కనీసం 12 అక్షరాలు','At least 12 characters')} />
    <p className="driveHint">{t('ఈ పాస్‌ఫ్రేజ్ సేవ్ చేయబడదు. Restore కోసం ఇదే పాస్‌ఫ్రేజ్ గుర్తుంచుకోండి.','This passphrase is never saved. Keep it safe; you need the same passphrase to restore on any device.')}</p>
    <button className="extraSecondary" disabled={busy} onClick={connect}><DownloadCloud size={17}/>{token ? connectedEmail : t('Google Drive కనెక్ట్', 'Connect Google Drive')}</button>
    <div className="driveActions"><button className="extraPrimary" disabled={busy || !token} onClick={upload}><UploadCloud size={16}/>{t('Backup', 'Back up')}</button><button className="extraSecondary" disabled={busy || !token} onClick={restore}><DownloadCloud size={16}/>{t('Restore', 'Restore')}</button></div>
    {status && <p className="driveStatus">{status}</p>}
  </div>;
}

export function UserModePanel({ mode, onChange, lang }) {
  const t = (te, en) => labels(te, en, lang);
  return <div className="drivePanel"><div className="extraHeading"><div><h3>{t('User Mode', 'User Mode')}</h3><p>{t('సాధారణ యాప్ లేదా Home App', 'Regular app or Home app')}</p></div><Home size={21}/></div>
    <div className="modeCards"><button className={mode === 'regular' ? 'active' : ''} onClick={() => onChange('regular')}><Smartphone/><b>{t('Regular App Mode', 'Regular App Mode')}</b><small>{t('సాధారణ Android యాప్', 'Normal Android app behavior')}</small></button><button className={mode === 'home' ? 'active' : ''} onClick={() => onChange('home')}><Home/><b>{t('Home App Mode', 'Home App Mode')}</b><small>{t('Android Default Homeగా ఎంచుకోవడానికి Settings తెరుస్తుంది', 'Opens Android Home settings to select TR BOOK')}</small></button></div>
    {mode === 'home' && <button className="extraSecondary" onClick={() => { if (Capacitor.isNativePlatform()) window.location.href = 'intent:#Intent;action=android.settings.HOME_SETTINGS;end'; else alert(t('Home App Mode Android యాప్‌లో మాత్రమే', 'Home App mode is available only in the Android app')); }}><Settings size={17}/>{t('Android Home Settings తెరవండి', 'Open Android Home settings')}</button>}
    {mode === 'regular' && <button className="extraSecondary" onClick={() => { if (Capacitor.isNativePlatform()) window.location.href = 'intent:#Intent;action=android.settings.HOME_SETTINGS;end'; else alert(t('Home App Mode Android యాప్‌లో మాత్రమే', 'Home App mode is available only in the Android app')); }}><Settings size={17}/>{t('Home Appను మార్చండి', 'Change Android Home app')}</button>}
    <p className="driveHint">{t('Home App mode Android default launcher API ద్వారా పనిచేస్తుంది. ఇది kiosk/lockdown కాదు; Home appని మీరు Android Settingsలో ఎంపిక చేయాలి.', 'Home App mode uses Android’s default launcher selection. It is not kiosk/lockdown; you must choose the Home app in Android Settings.')}</p>
  </div>;
}
