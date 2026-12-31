import React, { useEffect, useMemo, useState } from 'react';
import { translate } from './i18n.js';
import {
  Search, Plus, ArrowDownLeft, ArrowUpRight, Users, FileText, Settings, ChevronRight, Menu,
  Wallet, Download, Share2, X, Check, Languages, LockKeyhole, Trash2, Calculator, History, UserRound,
  Pencil, Paperclip, Mail, MessageCircle, ShieldCheck, BookOpen, AlertCircle, Fingerprint, Cloud
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { App as CapacitorApp } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { BiometricAuth, AndroidBiometryStrength } from '@aparajita/capacitor-biometric-auth';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { balanceFor, balanceSignFor, totalsFor, isValidBackup, normalizePeople } from './ledger.js';
import { restorePayload } from './restore.js';
import { ProfilePanel, ToolsPanel } from './ProfileTools.jsx';
import { LoanAccountsPanel } from './LoanAccounts.jsx';
import { BusinessPanel } from './Business.jsx';
import { SalaryManagerPanel } from './SalaryManager.jsx';
import { DriveBackupPanel } from './DriveUserMode.jsx';
import { encryptLocalBackup, decryptLocalBackup, encryptLocalBackupWithIdentity, decryptLocalBackupWithIdentity } from './localBackupCrypto.js';
import { calculateGst, getGstRateSelection } from './gstCalculator.js';

const DATA_KEY = 'trbook-data-v2';
const LOCK_KEY = 'trbook-lock';
const ENCRYPTED_KEY = 'trbook-secure-ledger';
const LEGACY_KEY = 'trbook-data';
const EXTRA_KEY = 'trbook-extra-data';
const CHITTI_PLAN2_KEY = 'tr-accountant-chitti-plan2-v1';
let googleLoginLoader;
let nativeGoogleLoginInitialized = false;
function loadGoogleLogin() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  if (!googleLoginLoader) googleLoginLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => window.google?.accounts?.oauth2 ? resolve(window.google) : reject(new Error('Google Login unavailable'));
    script.onerror = () => reject(new Error('Google Login could not load'));
    document.head.appendChild(script);
  }).catch(error => { googleLoginLoader = null; throw error; });
  return googleLoginLoader;
}
try { localStorage.removeItem('tr-accountant-chitti-version'); } catch {}
const extrasForBackup = value => { let chittiPlan2 = []; try { chittiPlan2 = JSON.parse(localStorage.getItem(CHITTI_PLAN2_KEY) || '[]'); if (!Array.isArray(chittiPlan2)) chittiPlan2 = []; } catch {} const clean = { ...(value || {}), chittiPlan2 }; delete clean.chitties; return clean; };
const ENCRYPTED_EXTRA_KEY = 'trbook-secure-extra';
const hashBusinessPrivacyPin = async pin => { const bytes = new TextEncoder().encode(String(pin)); const digest = await crypto.subtle.digest('SHA-256', bytes); return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join(''); };
const hashBusinessRecoveryAnswer = async (answer, salt) => { const normalized = String(answer).trim().toLocaleLowerCase().replace(/\s+/g, ' '); const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${normalized}`)); return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join(''); };
const BUSINESS_PRIVACY_QUESTIONS = [{ id: 'first-school', te: 'మీ మొదటి పాఠశాల పేరు ఏమిటి?', en: 'What was the name of your first school?' }, { id: 'childhood-friend', te: 'మీ చిన్ననాటి స్నేహితుడి పేరు ఏమిటి?', en: 'What was your childhood friend’s name?' }, { id: 'birth-city', te: 'మీరు పుట్టిన నగరం ఏది?', en: 'In which city were you born?' }, { id: 'first-pet', te: 'మీ మొదటి పెంపుడు జంతువు పేరు ఏమిటి?', en: 'What was the name of your first pet?' }];
const defaultExtras = { profile: { photo: '', name: '', mobile: '', address: '', dob: '', age: '', gender: '', email: '' }, loans: [], appMode: 'regular', recycleBins: {} };
const normalizeExtras = value => { const clean = { ...defaultExtras, ...(value || {}) }; delete clean.chitties; return ({ ...clean, profile: { ...defaultExtras.profile, ...((value || {}).profile || {}) }, chittiPlan2: Array.isArray((value || {}).chittiPlan2) ? value.chittiPlan2 : [], loans: Array.isArray((value || {}).loans) ? value.loans : [], appMode: (value || {}).appMode === 'home' ? 'home' : 'regular', recycleBins: (value || {}).recycleBins && typeof (value || {}).recycleBins === 'object' ? (value || {}).recycleBins : {} }); };
const readExtras = () => { if (readLock()) return defaultExtras; try { const value = JSON.parse(localStorage.getItem(EXTRA_KEY) || '{}'); const clean = normalizeExtras(value); if (Object.prototype.hasOwnProperty.call(value, 'chitties')) localStorage.setItem(EXTRA_KEY, JSON.stringify(clean)); return { ...defaultExtras, ...clean, profile: { ...defaultExtras.profile, ...(clean.profile || {}) }, chittiPlan2: Array.isArray(value.chittiPlan2) ? value.chittiPlan2 : [], appMode: value.appMode === 'home' ? 'home' : 'regular', recycleBins: value.recycleBins && typeof value.recycleBins === 'object' ? value.recycleBins : {} }; } catch { return defaultExtras; } };
const native = Capacitor.isNativePlatform();
const LOCAL_BACKUP_DIR = 'TR BOOK';
const LOCAL_BACKUP_FILE = `${LOCAL_BACKUP_DIR}/backup.json`;
const SUPPORTED_SECONDARY_LANGUAGES = ['hi','te','ta','kn','ml'];
const t = (lang, te, en) => translate(lang, en, te);
const readLock = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || 'null'); } catch { return null; } };
const readPlain = () => {
  try {
    const value = JSON.parse(localStorage.getItem(DATA_KEY) || localStorage.getItem(LEGACY_KEY) || '[]');
    return normalizePeople(Array.isArray(value) ? value : []);
  } catch { return []; }
};
const bytesToBase64 = (bytes) => {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < data.length; i += chunkSize) binary += String.fromCharCode(...data.subarray(i, i + chunkSize));
  return btoa(binary);
};
const base64ToBytes = (value) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
async function deriveEncryptionKey(pin, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: base64ToBytes(salt), iterations: 180000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptData(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return JSON.stringify({ iv: bytesToBase64(iv), data: bytesToBase64(cipher) });
}
async function decryptValue(key, encrypted) {
  const parsed = JSON.parse(encrypted);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(parsed.iv) }, key, base64ToBytes(parsed.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function decryptData(key, encrypted) { return normalizePeople(await decryptValue(key, encrypted)); }
const formatMoney = (value) => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const dateText = (value) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});
const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

export default function App() {
  const [people, setPeople] = useState(() => readLock() ? [] : readPlain());
  const [lockConfig, setLockConfig] = useState(readLock);
  const [extras, setExtras] = useState(readExtras);
  const [photoCrop, setPhotoCrop] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [locked, setLocked] = useState(() => Boolean(readLock()));
  const [sessionKey, setSessionKey] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [pinNew, setPinNew] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinCurrent, setPinCurrent] = useState('');
  const [pinError, setPinError] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [lockModal, setLockModal] = useState(false);
  const [privacyPinModal, setPrivacyPinModal] = useState(false);
  const [privacyPinCurrent, setPrivacyPinCurrent] = useState('');
  const [privacyPinNew, setPrivacyPinNew] = useState('');
  const [privacyPinConfirm, setPrivacyPinConfirm] = useState('');
  const [privacyPinError, setPrivacyPinError] = useState('');
  const [privacyPinQuestionId, setPrivacyPinQuestionId] = useState('first-school');
  const [privacyPinAnswer, setPrivacyPinAnswer] = useState('');
  const [privacyPinRecoveryMode, setPrivacyPinRecoveryMode] = useState(false);
  const [privacyPinRecoveryAnswer, setPrivacyPinRecoveryAnswer] = useState('');
  const [pinBiometric, setPinBiometric] = useState(Boolean(readLock()?.biometric));
  const [registrationRequired, setRegistrationRequired] = useState(() => {
    const p = readExtras().profile || {};
    return !readLock() && !(p.name && p.mobile && p.gender && p.dob);
  });
  const [registrationName, setRegistrationName] = useState('');
  const [registrationMobile, setRegistrationMobile] = useState('');
  const [registrationGender, setRegistrationGender] = useState('');
  const [registrationDob, setRegistrationDob] = useState('');
  const [registrationEmail, setRegistrationEmail] = useState('');
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState(() => { try { const saved = localStorage.getItem('trbook-active-language-v2'); return saved === 'en' || SUPPORTED_SECONDARY_LANGUAGES.includes(saved) ? saved : 'en'; } catch { return 'en'; } });
  const [secondaryLanguage, setSecondaryLanguage] = useState(() => { try { const saved = localStorage.getItem('trbook-secondary-language'); return SUPPORTED_SECONDARY_LANGUAGES.includes(saved) ? saved : 'te'; } catch { return 'te'; } });
  const [displayPrefs, setDisplayPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('pa-display-preferences') || '{}');
      return {
        fontSize: ['small','normal','large','xlarge'].includes(saved.fontSize) ? saved.fontSize : 'normal',
        fontStyle: ['system','rounded','serif','arial','verdana','georgia','tahoma','mono'].includes(saved.fontStyle) ? saved.fontStyle : 'system',
        screenZoom: [80,90,100,110,120].includes(Number(saved.screenZoom)) ? Number(saved.screenZoom) : 100,
        theme: ['normal','dark'].includes(saved.theme) ? saved.theme : 'normal'
      };
    } catch { return { fontSize: 'normal', fontStyle: 'system', screenZoom: 100, theme: 'normal' }; }
  });
  useEffect(() => {
    const scale = { small: 0.9, normal: 1, large: 1.1, xlarge: 1.2 }[displayPrefs.fontSize] || 1;
    const family = { system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', rounded: '"Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif', serif: 'Georgia, "Times New Roman", serif', arial: 'Arial, Helvetica, sans-serif', verdana: 'Verdana, Geneva, sans-serif', georgia: 'Georgia, "Times New Roman", serif', tahoma: 'Tahoma, Geneva, sans-serif', mono: '"Courier New", Courier, monospace' }[displayPrefs.fontStyle] || 'system-ui, sans-serif';
    document.documentElement.dataset.paTheme = displayPrefs.theme || 'normal';
    document.documentElement.style.colorScheme = displayPrefs.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.style.setProperty('--pa-font-scale', String(scale));
    document.documentElement.style.setProperty('--pa-font-family', family);
    document.documentElement.style.zoom = String(displayPrefs.screenZoom) + '%';
    try { localStorage.setItem('pa-display-preferences', JSON.stringify(displayPrefs)); } catch {}
  }, [displayPrefs]);

  const defaultTabOptions = ['home','business','salary','tools','gst','loans'];
  const [defaultTab, setDefaultTab] = useState(() => {
    try { const saved = localStorage.getItem('tr-accountant-default-page'); return defaultTabOptions.includes(saved) ? saved : 'home'; } catch { return 'home'; }
  });
  const [active, setActive] = useState(() => {
    if (native) return null;
    try { const saved = JSON.parse(localStorage.getItem('tr-accountant-last-screen') || '{}'); return saved.active || null; } catch { return null; }
  });
  const [tab, setTab] = useState(() => {
    try {
      // Restore the last open page in both the web app and Android APK.
      const lastScreen = JSON.parse(localStorage.getItem('tr-accountant-last-screen') || '{}');
      if (typeof lastScreen.tab === 'string' && defaultTabOptions.includes(lastScreen.tab)) return lastScreen.tab;
      const saved = localStorage.getItem('tr-accountant-default-page');
      return defaultTabOptions.includes(saved) ? saved : 'home';
    } catch {
      try {
        const saved = localStorage.getItem('tr-accountant-default-page');
        return defaultTabOptions.includes(saved) ? saved : 'home';
      } catch { return 'home'; }
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [calculatorFullscreen, setCalculatorFullscreen] = useState(false);
  const [calculatorHistoryPopupOpen, setCalculatorHistoryPopupOpen] = useState(false);
  const [modal, setModal] = useState('');
  const [editPerson, setEditPerson] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [txnTarget, setTxnTarget] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [type, setType] = useState('given');
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (!notice) return; const timeout = setTimeout(() => setNotice(''), 2000); return () => clearTimeout(timeout); }, [notice]);
  const [proofPreview, setProofPreview] = useState(null);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailStatus, setGmailStatus] = useState('');
  const [gmailInfoOpen, setGmailInfoOpen] = useState(false);
  const [googleAccessToken, setGoogleAccessToken] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  useEffect(()=>{
    const changeEmail=()=>connectGmail(true);
    window.addEventListener('tr-profile-email-change',changeEmail);
    return ()=>window.removeEventListener('tr-profile-email-change',changeEmail);
  },[extras.profile?.email]);

  useEffect(()=>{
    if(!profileMenuOpen) return;
    const closeProfileMenu=e=>{
      if(!e.target.closest?.('.profileTitleActions')) setProfileMenuOpen(false);
    };
    document.addEventListener('pointerdown',closeProfileMenu);
    return ()=>document.removeEventListener('pointerdown',closeProfileMenu);
  },[profileMenuOpen]);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profilePhotoPreviewOpen, setProfilePhotoPreviewOpen] = useState(false);
  const [backupDialog, setBackupDialog] = useState('');
  const [backupWarningOpen, setBackupWarningOpen] = useState(false);
  const [driveBackupOpen, setDriveBackupOpen] = useState(false);
  const [backupLoginId, setBackupLoginId] = useState('');
  const [backupPhone, setBackupPhone] = useState('');
  const [backupDob, setBackupDob] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [backupPassphraseConfirm, setBackupPassphraseConfirm] = useState('');
  const [pendingLocalImport, setPendingLocalImport] = useState(null);

  // Keep the last open screen across browser refreshes and Android WebView recreation.
  useEffect(() => {
    try {
      // A ledger needs its selected account object; fall back to the Accounts page on restart.
      const safeTab = tab === 'ledger' ? 'home' : tab;
      localStorage.setItem('tr-accountant-last-screen', JSON.stringify({
        tab: safeTab, active: null, savedAt: Date.now()
      }));
    } catch {}
  }, [tab, active]);

  useEffect(() => { localStorage.removeItem('tr-accountant-app-switch-lock'); }, []);

  // Expire soft-deleted records on startup and periodically while the app remains open.
  useEffect(() => {
    const prune = async () => {
      const bins = extras.recycleBins || {};
      const now = Date.now();
      const nextBins = Object.fromEntries(Object.entries(bins).map(([key,items]) => [key, Array.isArray(items) ? items.filter(item => !item.expiresAt || new Date(item.expiresAt).getTime() > now) : []]));
      if (JSON.stringify(nextBins) !== JSON.stringify(bins)) await saveExtras({ ...extras, recycleBins: nextBins });
    };
    prune();
    const timer = setInterval(prune, 60*60*1000);
    return () => clearInterval(timer);
  }, [extras]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let lastHomeBackAt = 0;
    let listener;
    CapacitorApp.addListener('backButton', () => {
      if (menuOpen) { setMenuOpen(false); return; }
      if (modal || lockModal || proofPreview || backupDialog) { setModal(''); setLockModal(false); setProofPreview(null); setBackupDialog(''); return; }
      if (tab === 'ledger' && active) { setActive(null); setTab('home'); return; }
      if (tab !== 'home') { setTab('home'); setActive(null); return; }
      const now = Date.now();
      if (now - lastHomeBackAt <= 2000) {
        CapacitorApp.exitApp();
        return;
      }
      lastHomeBackAt = now;
      setNotice(lang === 'te' ? 'యాప్‌ను మూసివేయడానికి మరోసారి Back నొక్కండి' : 'Press Back again to exit the app');
    }).then(handle => { listener = handle; });
    return () => { listener?.remove(); };
  }, [tab, active, menuOpen, modal, lockModal, proofPreview, backupDialog, lang]);

  const [gstAmount, setGstAmount] = useState('1000');
  const [gstRate, setGstRate] = useState('18');
  const [gstCustomRate, setGstCustomRate] = useState('18');
  const [gstMode, setGstMode] = useState('add');
  const [gstType, setGstType] = useState('intra');
  const [gstHistoryOpen, setGstHistoryOpen] = useState(false);
  const [gstHistory, setGstHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tr-accountant-gst-history') || '[]'); } catch { return []; }
  });
  const selectedGstRate = gstRate === 'custom' ? gstCustomRate : gstRate;
  const gstCalculation = calculateGst(gstAmount, selectedGstRate, gstMode);
  function saveGstHistory() {
    const amount = Number(gstAmount);
    const rate = Number(selectedGstRate);
    if (!Number.isFinite(amount) || amount <= 0 || String(selectedGstRate).trim() === '' || !Number.isFinite(rate) || rate < 0 || rate > 100) {
      setNotice(text('సరైన మొత్తం మరియు GST శాతం నమోదు చేయండి','Enter a valid amount and GST rate'));
      return;
    }
    const result = calculateGst(amount, rate, gstMode);
    const entry = { id: Date.now() + Math.random(), amount, rate, mode: gstMode, type: gstType, gst: result.tax, finalAmount: result.total, date: new Date().toISOString() };
    setGstHistory(previous => {
      const last = previous[0];
      if (last && last.amount === entry.amount && last.rate === entry.rate && last.mode === entry.mode && last.type === entry.type) return previous;
      const next = [entry, ...previous].slice(0, 50);
      try { localStorage.setItem('tr-accountant-gst-history', JSON.stringify(next)); } catch {}
      return next;
    });
    setGstHistoryOpen(true);
  }
  function restoreGstHistory(item) {
    setGstAmount(String(item.amount));
    const rateSelection = getGstRateSelection(item.rate);
    setGstRate(rateSelection.selection);
    setGstCustomRate(rateSelection.custom);
    setGstMode(item.mode === 'remove' ? 'remove' : 'add');
    setGstType(item.type === 'inter' ? 'inter' : 'intra');
    setGstHistoryOpen(false);
  }
  function clearGstHistory() {
    if (!window.confirm(text('GST హిస్టరీని తొలగించాలా?','Clear GST history?'))) return;
    setGstHistory([]);
    setGstHistoryOpen(false);
    try { localStorage.removeItem('tr-accountant-gst-history'); } catch {}
  }


  const totals = useMemo(() => totalsFor(people), [people]);
  const filtered = people.filter(p => p.name.toLowerCase().includes(query.toLowerCase()) || (p.phone || '').includes(query));
  const current = people.find(p => p.id === active?.id) || active;
  const text = (te, en) => t(lang, te, en);
  const balance = p => balanceFor(p?.history || []);

  useEffect(() => { try { localStorage.setItem('trbook-active-language-v2', lang); } catch {} }, [lang]);
  useEffect(() => { try { localStorage.setItem('trbook-secondary-language', secondaryLanguage); } catch {} }, [secondaryLanguage]);
  useEffect(() => {
    const panels = document.querySelectorAll('.app .extraPanel');
    panels.forEach(panel => panel.classList.toggle('calculatorFullscreen', calculatorFullscreen && (tab === 'tools' || tab === 'gst')));
    return () => panels.forEach(panel => panel.classList.remove('calculatorFullscreen'));
  }, [calculatorFullscreen, tab]);
  useEffect(() => { document.querySelectorAll('input[type="file"][capture]').forEach(input => input.removeAttribute('capture')); });
  useEffect(() => { const splash = document.getElementById('tr-book-splash'); if (splash) splash.remove(); }, []);

  // Lock is required only on a cold launch/restart; minimizing or switching apps keeps the session open.

  async function connectGmail(allowEmailChange = false) {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
    if (!clientId) {
      setGmailStatus(text('Google OAuth Client ID సెటప్ కాలేదు. GitHub Actions Variablesలో VITE_GOOGLE_CLIENT_ID జోడించాలి.','Google OAuth Client ID is not configured. Add VITE_GOOGLE_CLIENT_ID to GitHub Actions Variables.'));
      setGmailInfoOpen(true); return;
    }
    setGmailBusy(true); setGmailStatus('');
    let connected = false;
    try {
      let accessToken = '';
      if (native) {
        if (!nativeGoogleLoginInitialized) {
          await SocialLogin.initialize({ google: { webClientId: clientId, mode: 'online' } });
          nativeGoogleLoginInitialized = true;
        }
        const login = await SocialLogin.login({
          provider: 'google',
          options: {
            scopes: [
              'openid',
              'email',
              'https://www.googleapis.com/auth/drive.file',
              'https://www.googleapis.com/auth/drive.appdata'
            ]
          }
        });
        accessToken = login?.result?.accessToken?.token || (typeof login?.result?.accessToken === 'string' ? login.result.accessToken : '');
        if (!accessToken) {
          const cancelled = login?.result?.responseType === 'cancel' || login?.result?.cancelled === true;
          if (cancelled) return '';
          throw new Error('Google Sign-In completed without a Drive access token. Check the Android OAuth SHA-1 and requested Drive permissions.');
        }
      } else {
        const google = await loadGoogleLogin();
        accessToken = await new Promise((resolve, reject) => {
          const client = google.accounts.oauth2.initTokenClient({
            client_id: clientId, scope: 'openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata',
            callback: response => {
              if (response.error === 'popup_closed_by_user' || response.error === 'access_denied') return resolve('');
              if (response.error || !response.access_token) return reject(new Error(response.error_description || response.error || 'Google Login failed'));
              resolve(response.access_token);
            },
            error_callback: error => {
              const kind = String(error?.type || error?.error || '').toLowerCase();
              const message = String(error?.message || '').toLowerCase();
              if (kind.includes('popup_closed') || kind.includes('access_denied') || message.includes('popup window closed') || message.includes('popup closed')) return resolve('');
              reject(new Error(error?.message || 'Google Login failed'));
            }
          });
          client.requestAccessToken({ prompt: allowEmailChange ? 'select_account consent' : 'select_account' });
        });
        if (!accessToken) return '';
      }
      setGoogleAccessToken(accessToken);
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + accessToken } });
      if (!response.ok) throw new Error('Could not read Google account details');
      const identity = await response.json();
      const accountEmail = (identity.email || '').trim().toLowerCase();
      if (!identity.email_verified || !accountEmail) throw new Error('Use a verified Google account');
      const updatedProfile = { ...extras.profile, gmailConnected: true, gmailAccountEmail: accountEmail, gmailPhoto: identity.picture || '' };
      const saved = await saveExtras({ ...extras, profile: updatedProfile });
      if (!saved) throw new Error('Could not save Gmail login status');
      setGmailStatus(text('Google Drive కనెక్షన్ విజయవంతమైంది','Google Drive account connected'));
      setGmailInfoOpen(false);
      connected = true;
      return accessToken;
    } catch (error) {
      const kind = String(error?.code || error?.type || error?.error || '').toLowerCase();
      const message = String(error?.message || '');
      const cancelled = kind.includes('popup_closed') || kind.includes('access_denied') || /popup window closed|popup closed|user cancelled|user canceled|sign.?in cancelled|sign.?in canceled/i.test(message);
      setGoogleAccessToken('');
      if (!cancelled) {
        const notice = message || text('Google Drive కనెక్షన్ విఫలమైంది','Google Drive connection failed');
        setGmailStatus(notice);
        setNotice(notice);
      } else {
        setGmailStatus('');
        setGmailInfoOpen(false);
      }
      return '';
    } finally {
      setGmailBusy(false);
      if (connected && !allowEmailChange) setGmailInfoOpen(true);
    }
  }

  async function signOutGmail() {
    try {
      setGmailBusy(true);
      // Clear the shared OAuth token as well as the saved account identity so the
      // Drive panel cannot immediately reconnect using a stale access token.
      const accessToken = googleAccessToken;
      setGoogleAccessToken('');
      const updatedProfile = { ...extras.profile, gmailConnected: false, gmailAccountEmail: '', gmailPhoto: '' };
      const saved = await saveExtras({ ...extras, profile: updatedProfile });
      if (!saved) throw new Error('Could not update Gmail sign-in status');
      if (accessToken && window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(accessToken, () => {});
      }
      setGmailStatus(text('Gmail నుంచి Logout అయ్యారు','Signed out from Gmail in this app'));
    } catch (error) {
      const message = error?.message || text('Logout చేయలేకపోయాం','Could not sign out');
      setGmailStatus(message); setNotice(message);
    } finally { setGmailBusy(false); }
  }


  async function completeFirstRegistration() {
    const nameValue = registrationName.trim();
    const mobileValue = registrationMobile.replace(/\D/g, '');
    const emailValue = registrationEmail.trim().toLowerCase();
    if (!nameValue || mobileValue.length < 10 || !registrationGender || !registrationDob || (emailValue && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue))) {
      setNotice(text('పేరు, సరైన మొబైల్, జెండర్, DOB నమోదు చేయండి','Enter name, valid mobile, gender and DOB'));
      return;
    }
    const profile = { ...extras.profile, name: nameValue, mobile: mobileValue, gender: registrationGender, dob: registrationDob, email: emailValue };
    const saved = await saveExtras({ ...extras, profile: { ...profile, email: extras.profile?.email || profile?.email || '' } });
    if (!saved) return;
    setRegistrationRequired(false);
    setPinBiometric(native);
    setLockModal(true);
  }

  async function handleProfileSave(profile) {
    if (profile?.photo && profile.photo !== extras.profile?.photo) {
      setPhotoCrop(profile);
      setCropZoom(1); setCropX(0); setCropY(0);
      return;
    }
    await saveExtras({ ...extras, profile });
  }
  async function applyProfileCrop() {
    if (!photoCrop?.photo) return;
    try {
      const img = new Image();
      img.onload = async () => {
        const side = Math.min(img.naturalWidth, img.naturalHeight) / cropZoom;
        const maxX = (img.naturalWidth - side) / 2;
        const maxY = (img.naturalHeight - side) / 2;
        const sx = Math.max(0, Math.min(img.naturalWidth-side, maxX + cropX/100*maxX));
        const sy = Math.max(0, Math.min(img.naturalHeight-side, maxY + cropY/100*maxY));
        // Normalize every cropped profile image to a crisp 1024 × 1024 square.
        // High-quality resampling keeps the profile sharp while standardizing storage size.
        const outputSize = 1024;
        const canvas = document.createElement('canvas');
        canvas.width = outputSize; canvas.height = outputSize;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outputSize, outputSize);
        const photo = canvas.toDataURL('image/jpeg',0.94);
        const saved = await saveExtras({...extras,profile:{...photoCrop,photo}});
        if(saved) setNotice(text('ప్రొఫైల్ ఫోటో సేవ్ అయింది','Profile photo saved'));
        setPhotoCrop(null);
      };
      img.onerror=()=>setNotice(text('ఫోటో తెరవలేకపోయాం','Could not open photo'));
      img.src=photoCrop.photo;
    } catch { setNotice(text('ఫోటో క్రాప్ చేయలేకపోయాం','Could not crop photo')); }
  }
  useEffect(() => {
    if (tab !== 'profile') return;
    const interceptProfileFile = event => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
      const accept = (input.getAttribute('accept') || '').toLowerCase();
      if (!accept.includes('image/jpeg') || !accept.includes('image/png')) return;
      const file = input.files?.[0];
      if (!file) return;
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
      input.value = '';
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
        setNotice(text('JPG, PNG లేదా WEBP ఫోటో మాత్రమే ఎంచుకోండి','Choose a JPG, PNG or WEBP photo'));
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        setNotice(text('ఫోటో 2 MB లోపు ఉండాలి','Photo must be 2 MB or smaller'));
        return;
      }
      fileToDataUrl(file).then(photo => {
        setPhotoCrop({...extras.profile, photo});
        setCropZoom(1); setCropX(0); setCropY(0);
      }).catch(() => setNotice(text('ఫోటో తెరవలేకపోయాం','Could not read photo')));
    };
    document.addEventListener('change', interceptProfileFile, true);
    return () => document.removeEventListener('change', interceptProfileFile, true);
  }, [tab, extras.profile, lang]);
  async function changeProfilePhoto(file) {
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      setNotice(text('JPG, PNG లేదా WEBP ఫోటో మాత్రమే ఎంచుకోండి','Choose a JPG, PNG or WEBP photo'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setNotice(text('ఫోటో 2 MB లోపు ఉండాలి','Photo must be 2 MB or smaller'));
      return;
    }
    try {
      const photo = await fileToDataUrl(file);
      const saved = await saveExtras({ ...extras, profile: { ...extras.profile, photo } });
      if (saved) setNotice(text('ప్రొఫైల్ ఫోటో మార్చబడింది','Profile photo updated'));
    } catch {
      setNotice(text('ఫోటో మార్చలేకపోయాం','Could not update profile photo'));
    }
  }
  const verifyBusinessPrivacyPin = async pin => {
    const savedHash = extras.business?.privacyPinHash;
    if (!savedHash) return false;
    try { return await hashBusinessPrivacyPin(pin) === savedHash; } catch { return false; }
  };
  async function saveBusinessPrivacyPin() {
    setPrivacyPinError('');
    const existing = extras.business || {};
    if (existing.privacyPinHash && !privacyPinRecoveryMode && !(await verifyBusinessPrivacyPin(privacyPinCurrent))) { setPrivacyPinError(text('ప్రస్తుత Privacy PIN తప్పు','Current Privacy PIN is incorrect')); return; }
    if (privacyPinRecoveryMode) {
      if (!existing.privacyRecoveryHash || !existing.privacyRecoverySalt) { setPrivacyPinError(text('Recovery వివరాలు లేవు. సహాయం కోసం సంప్రదించండి.','Recovery details are unavailable. Please contact support.')); return; }
      const check = await hashBusinessRecoveryAnswer(privacyPinRecoveryAnswer, existing.privacyRecoverySalt);
      if (check !== existing.privacyRecoveryHash) { setPrivacyPinError(text('సమాధానం తప్పు','Incorrect answer')); return; }
    } else if (!existing.privacyRecoveryHash && !privacyPinAnswer.trim()) { setPrivacyPinError(text('Security Question సమాధానం నమోదు చేయండి','Enter the security answer')); return; }
    if (!/^\\d{4,8}$/.test(privacyPinNew)) { setPrivacyPinError(text('4 నుంచి 8 అంకెల PIN నమోదు చేయండి','Enter a 4 to 8 digit PIN')); return; }
    if (privacyPinNew !== privacyPinConfirm) { setPrivacyPinError(text('రెండు PINలు సరిపోలడం లేదు','PIN entries do not match')); return; }
    try {
      const privacyPinHash = await hashBusinessPrivacyPin(privacyPinNew);
      const recoverySalt = existing.privacyRecoverySalt || Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
      const recoveryHash = privacyPinRecoveryMode ? existing.privacyRecoveryHash : await hashBusinessRecoveryAnswer(privacyPinAnswer, recoverySalt);
      const saved = await saveExtras({ ...extras, business: { ...existing, privacyPinHash, privacyQuestionId: privacyPinRecoveryMode ? existing.privacyQuestionId : privacyPinQuestionId, privacyRecoverySalt: recoverySalt, privacyRecoveryHash: recoveryHash } });
      if (saved) { setPrivacyPinModal(false); setPrivacyPinCurrent(''); setPrivacyPinNew(''); setPrivacyPinConfirm(''); setPrivacyPinAnswer(''); setPrivacyPinRecoveryAnswer(''); setPrivacyPinRecoveryMode(false); setNotice(text('Business Privacy PIN సేవ్ అయింది','Business Privacy PIN saved')); }
    } catch { setPrivacyPinError(text('PIN సేవ్ కాలేదు','Could not save PIN')); }
  }
  async function saveExtras(next) {
    try {
      if (lockConfig) {
        if (!sessionKey) throw new Error('No active encryption key');
        localStorage.setItem(ENCRYPTED_EXTRA_KEY, await encryptData(sessionKey, next));
      } else {
        const clean = normalizeExtras(next); localStorage.setItem(EXTRA_KEY, JSON.stringify(clean));
        localStorage.removeItem(ENCRYPTED_EXTRA_KEY);
      }
      setExtras(normalizeExtras(next)); return true;
    } catch { setNotice(text('వివరాలు సేవ్ కాలేదు','Could not save details')); return false; }
  }

  async function persist(next) {
    const normalized = normalizePeople(next);
    try {
      if (lockConfig) {
        if (!sessionKey) throw new Error('Locked data has no active encryption key');
        localStorage.setItem(ENCRYPTED_KEY, await encryptData(sessionKey, normalized));
      } else {
        localStorage.setItem(DATA_KEY, JSON.stringify(normalized));
        localStorage.removeItem(LEGACY_KEY);
      }
      setPeople(normalized);
      return true;
    } catch {
      setNotice(text('డేటా సేవ్ కాలేదు. స్టోరేజ్ ఖాళీ ఉందో చూడండి.','Could not save data. Check available storage.'));
      return false;
    }
  }

  function openPerson(p) { setActive(p); setTab('ledger'); setModal(''); }

  function showPersonModal(p = null) {
    setEditPerson(p);
    setName(p?.name || '');
    setPhone(p?.phone || '');
    setModal('person');
  }

  async function savePerson() {
    if (!name.trim()) return;
    if (editPerson) {
      const updated = people.map(p => p.id === editPerson.id ? { ...p, name: name.trim(), phone: phone.trim() } : p);
      if (!await persist(updated)) return;
      setActive(updated.find(p => p.id === editPerson.id) || null);
    } else {
      const p = { id: crypto.randomUUID(), name: name.trim(), phone: phone.trim(), history: [] };
      if (!await persist([p, ...people])) return;
      openPerson(p);
    }
    setName(''); setPhone(''); setEditPerson(null); setModal('');
  }

  async function deletePerson(p) {
    if (!confirm(text('ఈ ఖాతాను Recycle Bin‌కు పంపాలా? 30 రోజుల తర్వాత శాశ్వతంగా తొలగించబడుతుంది.','Move this account to Recycle Bin? It will be permanently deleted after 30 days.'))) return;
    const deletedAt = new Date().toISOString();
    const bins = extras.recycleBins || {};
    const peopleBin = Array.isArray(bins.people) ? bins.people : [];
    const nextExtras = { ...extras, recycleBins: { ...bins, people: [{ id: crypto.randomUUID(), originalId: p.id, deletedAt, expiresAt: new Date(Date.now()+30*86400000).toISOString(), payload: p }, ...peopleBin] } };
    if (!await persist(people.filter(item => item.id !== p.id))) return;
    if (!await saveExtras(nextExtras)) { setNotice(text('Recycle Bin సేవ్ కాలేదు','Recycle Bin could not be saved')); return; }
    setActive(null); setTab('home');
  }

  async function restoreDeletedPerson(item) {
    if (people.some(p => p.id === item.payload?.id)) { setNotice(text('ఈ ఖాతా ఇప్పటికే ఉంది','This account already exists')); return; }
    if (!await persist([item.payload, ...people])) return;
    await saveExtras({ ...extras, recycleBins: { ...(extras.recycleBins||{}), people: (extras.recycleBins?.people||[]).filter(x=>x.id!==item.id) } });
  }
  async function permanentlyDeletePerson(item) {
    if (!confirm(text('ఈ ఖాతాను శాశ్వతంగా తొలగించాలా? తిరిగి పొందలేరు.','Permanently delete this account? This cannot be undone.'))) return;
    await saveExtras({ ...extras, recycleBins: { ...(extras.recycleBins||{}), people: (extras.recycleBins?.people||[]).filter(x=>x.id!==item.id) } });
  }

  function startTransaction(txType, target = current?.id || '') {
    setType(txType); setTxnTarget(target); setAmount(''); setNote(''); setProof(null); setModal('txn');
  }

  async function addTransaction() {
    const target = txnTarget || current?.id;
    const value = Number(amount);
    if (!target || !Number.isFinite(value) || value <= 0) {
      setNotice(text('ఖాతా మరియు సరైన మొత్తం ఎంచుకోండి','Select an account and a valid amount'));
      return;
    }
    const tx = { id: crypto.randomUUID(), type, amount: value, date: new Date().toISOString(), note: note.trim(), proof };
    const updated = people.map(p => p.id === target ? { ...p, history: [tx, ...(p.history || [])] } : p);
    if (!await persist(updated)) return;
    setActive(updated.find(p => p.id === target));
    setAmount(''); setNote(''); setProof(null); setModal('');
  }

  async function removeTransaction(person, tx) {
    if (!confirm(text('ఈ లావాదేవీ తొలగించాలా?','Delete this transaction?'))) return;
    const updated = people.map(p => p.id === person.id ? { ...p, history: p.history.filter(item => item.id !== tx.id) } : p);
    if (!await persist(updated)) return;
    setActive(updated.find(p => p.id === person.id));
  }

  async function handleProof(file) {
    if (!file) return;
    if (file.size > 700 * 1024) {
      setNotice(text('ప్రూఫ్ ఫైల్ 700 KB లోపు ఉండాలి','Proof file must be 700 KB or smaller'));
      return;
    }
    if (!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)) {
      setNotice(text('JPG, PNG, WEBP లేదా PDF ఫైల్ మాత్రమే','Only JPG, PNG, WEBP or PDF files are allowed'));
      return;
    }
    setProof({ name: file.name, mime: file.type, dataUrl: await fileToDataUrl(file) });
  }

  function openLocalBackupDialog(mode) {
    const profile = extras.profile || {};
    setBackupLoginId(profile.email || '');
    setBackupPhone(profile.mobile || '');
    setBackupDob(profile.dob || '');
    setBackupPassphrase('');
    setBackupPassphraseConfirm('');
    setBackupDialog(mode);
  }

  function localBackupIdentity() {
    const profile = extras.profile || {};
    return { dob: (profile.dob || '').trim(), mobile: (profile.mobile || '').replace(/\\D/g, '') };
  }

  async function saveAutomaticLocalBackup(source) {
    const { dob, mobile } = localBackupIdentity();
    if (!dob || mobile.length < 10) {
      throw new Error('Profile DOB and mobile number are required for automatic local backup');
    }
    if (!isValidBackup(source)) throw new Error('Backup data validation failed');
    const backup = { ...source, app: 'TR ACCOUNTANT', version: 6, exportedAt: new Date().toISOString() };
    const container = await encryptLocalBackupWithIdentity(backup, dob, mobile);
    await writeLocalBackupContainer(container);
  }

  async function exportBackup() {
    if (!native) {
      setNotice(text('ఎన్‌క్రిప్ట్ చేసిన మొబైల్ బ్యాకప్ Android యాప్‌లో మాత్రమే అందుబాటులో ఉంటుంది','Encrypted mobile backup is available in the Android app only'));
      return;
    }
    setBackupWarningOpen(true);
  }

  async function confirmLocalBackup() {
    setBackupWarningOpen(false);
    try {
      await saveAutomaticLocalBackup({
        app: 'TR ACCOUNTANT',
        version: 6,
        exportedAt: new Date().toISOString(),
        people,
        extras: extrasForBackup(extras)
      });
      setNotice(text('DOB, మొబైల్ నంబర్‌తో ఆటోమేటిక్ కీ తయారుచేసి TR BOOK ఫోల్డర్‌లో బ్యాకప్ సేవ్ అయింది','Backup saved in the TR BOOK folder using an automatic key from your DOB and mobile number'));
    } catch (error) {
      setNotice(error.message?.includes('DOB')
        ? text('ముందుగా ప్రొఫైల్‌లో DOB, మొబైల్ నంబర్ నమోదు చేయండి','Add your DOB and mobile number to Profile first')
        : text('స్థానిక బ్యాకప్ సేవ్ కాలేదు','Could not save local backup'));
    }
  }

  function makeLegacyBackupIdentity() {
    const profile = extras.profile || {};
    const email = (backupLoginId || profile.email || '').trim().toLowerCase();
    const phoneNumber = (backupPhone || profile.mobile || '').replace(/\D/g, '');
    const dob = (backupDob || profile.dob || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phoneNumber.length < 10 || !dob) {
      throw new Error('Legacy backup identity details are incomplete');
    }
    return JSON.stringify(['TR ACCOUNTANT BACKUP KEY V1', email, phoneNumber, dob]);
  }

  async function writeLocalBackupContainer(container) {
    await Filesystem.mkdir({ path: LOCAL_BACKUP_DIR, directory: Directory.Data, recursive: true });
    try {
      const current = await Filesystem.readFile({ path: LOCAL_BACKUP_FILE, directory: Directory.Data, encoding: Encoding.UTF8 });
      const currentText = typeof current.data === 'string' ? current.data : '';
      if (currentText) {
        JSON.parse(currentText);
        await Filesystem.writeFile({
          path: `${LOCAL_BACKUP_DIR}/backup_old.json`,
          data: currentText,
          directory: Directory.Data,
          encoding: Encoding.UTF8,
          recursive: true
        });
      }
    } catch (error) {
      if (error?.message && !/does not exist|not found|ENOENT/i.test(error.message)) throw error;
    }
    await Filesystem.writeFile({
      path: LOCAL_BACKUP_FILE,
      data: JSON.stringify(container),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true
    });
  }

  async function saveEncryptedBackup() {
    if (backupPassphrase.trim().length < 12) {
      setNotice(text('కనీసం 12 అక్షరాల పాస్‌ఫ్రేజ్ నమోదు చేయండి','Enter a passphrase with at least 12 characters'));
      return;
    }
    if (backupPassphrase !== backupPassphraseConfirm) {
      setNotice(text('రెండు పాస్‌ఫ్రేజ్‌లు సరిపోలలేదు','The passphrases do not match'));
      return;
    }
    const source = pendingLocalImport || {
      app: 'TR ACCOUNTANT',
      version: 6,
      exportedAt: new Date().toISOString(),
      people,
      extras: extrasForBackup(extras)
    };
    if (!isValidBackup(source)) {
      setNotice(text('బ్యాకప్ డేటా సరైనది కాదు','The backup data is not valid'));
      return;
    }
    try {
      if (pendingLocalImport) {
        const restored = await restorePayload(source, {
          saveLedger: savedPeople => persist(normalizePeople(savedPeople)),
          saveExtras: savedExtras => saveExtras(normalizeExtras(savedExtras)),
          previousExtras: extras
        });
        if (!restored) throw new Error('Imported backup could not be restored');
      }
      const backup = { ...source, app: 'TR ACCOUNTANT', version: 6, exportedAt: new Date().toISOString() };
      const container = await encryptLocalBackup(backup, backupPassphrase);
      await writeLocalBackupContainer(container);
      setBackupDialog('');
      setPendingLocalImport(null);
      setBackupPassphrase('');
      setBackupPassphraseConfirm('');
      setNotice(pendingLocalImport
        ? text('JSON Restore అయింది; TR BOOK ఫోల్డర్‌లో ఎన్‌క్రిప్ట్ చేసి సేవ్ చేశాం','JSON restored and encrypted in the TR BOOK folder')
        : text('TR BOOK ఫోల్డర్‌లో పాస్‌ఫ్రేజ్‌తో ఎన్‌క్రిప్ట్ చేసిన బ్యాకప్ సేవ్ అయింది','Passphrase-encrypted backup saved in the TR BOOK folder'));
    } catch {
      setNotice(text('ఎన్‌క్రిప్ట్ చేసిన బ్యాకప్ సేవ్ కాలేదు','Could not save the encrypted backup'));
    }
  }

  async function readLocalBackupFile(filePath = LOCAL_BACKUP_FILE) {
    const candidates = [
      { path: filePath, directory: Directory.Data },
      { path: 'TR BOOK/backup.enc', directory: Directory.Data },
      { path: '.TR BOOK/backup.enc', directory: Directory.Documents },
      { path: '.TR BOOK/backup.enc', directory: Directory.Data },
      { path: '.tr-accountant/backup.enc', directory: Directory.Documents },
      { path: '.tr-accountant/backup.enc', directory: Directory.Data }
    ];
    let lastError;
    for (const candidate of candidates) {
      try {
        return await Filesystem.readFile({ ...candidate, encoding: Encoding.UTF8 });
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('Local backup not found');
  }

  async function restoreLocalFolder(usePrevious = false) {
    if (!native) {
      setNotice(text('ఈ Restore ఎంపిక Android యాప్‌లో మాత్రమే','This restore option is available in the Android app only'));
      return;
    }
    try {
      const file = await readLocalBackupFile(usePrevious ? `${LOCAL_BACKUP_DIR}/backup_old.json` : LOCAL_BACKUP_FILE);
      const container = JSON.parse(file.data);
      if (container?.version === 8) {
        const { dob, mobile } = localBackupIdentity();
        const value = await decryptLocalBackupWithIdentity(container, dob, mobile);
        if (!isValidBackup(value)) throw new Error('Backup validation failed');
        const restored = await restorePayload(value, {
          saveLedger: savedPeople => persist(normalizePeople(savedPeople)),
          saveExtras: savedExtras => saveExtras(normalizeExtras(savedExtras)),
          previousExtras: extras
        });
        if (!restored) throw new Error('Backup restore failed');
        setNotice(usePrevious ? text('Previous Backup నుంచి Restore అయింది','Restored from Previous Backup') : text('DOB, మొబైల్ నంబర్‌తో ఆటోమేటిక్‌గా బ్యాకప్ Restore అయింది','Backup restored automatically using your DOB and mobile number'));
        return;
      }
      setPendingLocalImport(null);
      openLocalBackupDialog(container?.version === 6 ? 'legacy' : 'restore');
    } catch (error) {
      setNotice(error.message?.includes('DOB')
        ? text('ప్రొఫైల్‌లోని DOB, మొబైల్ నంబర్ సరిపోలడం లేదు లేదా నమోదు కాలేదు','Profile DOB and mobile number are missing or do not match this backup')
        : text('TR BOOK బ్యాకప్ తెరవలేకపోయాం. వివరాలు సరిపోల్చండి','Could not open the TR BOOK backup. Check your profile details'));
    }
  }

  async function runEncryptedRestore() {
    if (backupPassphrase.trim().length < 12) {
      setNotice(text('కనీసం 12 అక్షరాల పాస్‌ఫ్రేజ్ నమోదు చేయండి','Enter a passphrase with at least 12 characters'));
      return;
    }
    if (backupPassphrase !== backupPassphraseConfirm) {
      setNotice(text('రెండు పాస్‌ఫ్రేజ్‌లు సరిపోలలేదు','The passphrases do not match'));
      return;
    }
    try {
      const file = await readLocalBackupFile();
      const container = JSON.parse(file.data);
      let value;
      if (container?.version === 7) {
        value = await decryptLocalBackup(container, backupPassphrase);
      } else if (container?.version === 6 && container?.payload && container?.salt) {
        const identity = makeLegacyBackupIdentity();
        const key = await deriveEncryptionKey(identity, container.salt);
        value = await decryptValue(key, container.payload);
      } else if (container?.version === 5 && container?.wrappedKey && container?.payload && container?.salt) {
        throw new Error('This backup uses the previous password-based format');
      } else {
        const legacyKey = await SecureStorage.getItem('tr-accountant-local-backup-key');
        if (!legacyKey) throw new Error('Legacy backup key unavailable');
        const key = await crypto.subtle.importKey('raw', base64ToBytes(legacyKey), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
        value = await decryptValue(key, file.data);
      }
      if (!isValidBackup(value)) throw new Error('backup validation');
      const restored = await restorePayload(value, {
        saveLedger: savedPeople => persist(normalizePeople(savedPeople)),
        saveExtras: savedExtras => saveExtras(normalizeExtras(savedExtras)),
        previousExtras: extras
      });
      if (!restored) throw new Error('Backup restore failed');
      if (container?.version !== 7) {
        const migrated = await encryptLocalBackup({ ...value, app: 'TR ACCOUNTANT', version: 6, exportedAt: new Date().toISOString() }, backupPassphrase);
        await writeLocalBackupContainer(migrated);
      }
      setBackupDialog('');
      setBackupPassphrase('');
      setBackupPassphraseConfirm('');
      setNotice(text('బ్యాకప్ విజయవంతంగా Restore అయింది','Backup restored successfully'));
    } catch {
      setNotice(text('పాస్‌ఫ్రేజ్ తప్పు లేదా బ్యాకప్ ఫైల్ తెరవలేకపోయాం','The passphrase is incorrect or the backup could not be opened'));
    }
  }

  async function restoreBackup(file) {
    if (!file) return;
    try {
      const value = JSON.parse(await file.text());
      if (!isValidBackup(value)) throw new Error('backup validation');
      if (native) {
        await saveAutomaticLocalBackup(value);
        const restored = await restorePayload(value, {
          saveLedger: savedPeople => persist(normalizePeople(savedPeople)),
          saveExtras: savedExtras => saveExtras(normalizeExtras(savedExtras)),
          previousExtras: extras
        });
        if (!restored) throw new Error('Restore could not be saved');
        setNotice(text('JSON బ్యాకప్ Restore అయింది; DOB, మొబైల్ నంబర్‌తో ఆటోమేటిక్‌గా ఎన్‌క్రిప్ట్ చేసి సేవ్ చేశాం','JSON backup restored and automatically encrypted using your DOB and mobile number'));
        return;
      }
      const restored = await restorePayload(value, {
        saveLedger: savedPeople => persist(normalizePeople(savedPeople)),
        saveExtras: savedExtras => saveExtras(normalizeExtras(savedExtras)),
        previousExtras: extras
      });
      if (!restored) throw new Error('Restore could not be saved');
      setNotice(text('బ్యాకప్ విజయవంతంగా రీస్టోర్ అయింది','Backup restored successfully'));
    } catch {
      setNotice(text('ఈ బ్యాకప్ ఫైల్ సరైనది కాదు లేదా రీస్టోర్ కాలేదు','Invalid backup file or restore failed'));
    }
  }

  async function restoreDriveBackup(value) {
    try {
      if (!isValidBackup(value)) throw new Error('Backup validation failed');
      const restored = await restorePayload(value, {
        saveLedger: savedPeople => persist(normalizePeople(savedPeople)),
        saveExtras: savedExtras => saveExtras(normalizeExtras(savedExtras)),
        previousExtras: extras
      });
      if (!restored) throw new Error('Drive backup restore could not be saved');
      setNotice(text('Google Drive బ్యాకప్ విజయవంతంగా Restore అయింది','Google Drive backup restored successfully'));
    } catch (error) {
      setNotice(error.message || text('Google Drive Restore విఫలమైంది','Google Drive restore failed'));
      throw error;
    }
  }

  function statementText(person) {
    const due=balance(person),rows=(person.history||[]).slice().sort((a,b)=>new Date(a.date)-new Date(b.date)),te=lang==='te',totals=totalsFor([{history:rows}]);
    return [
      `TR-personalAccountant — ${te?'ఖాతా స్టేట్‌మెంట్':'Account statement'} — ${person.name}`,
      person.phone?`${te?'ఫోన్':'Phone'}: ${person.phone}`:'',
      `${te?'మొత్తం ఇచ్చినది':'Total given'}: ₹${formatMoney(totals.given)}`,
      `${te?'మొత్తం తీసుకున్నది':'Total received'}: ₹${formatMoney(totals.received)}`,
      `${te?'ప్రస్తుత బాకీ':'Current balance'}: ₹${formatMoney(Math.abs(due))} (${due>=0?(te?'తిరిగి రావాల్సినది':'Due from person'):(te?'అడ్వాన్స్':'Advance')})`,
      '',...rows.map(tx=>`${dateText(tx.date)} | ${tx.type==='given'?(te?'ఇచ్చినది':'Given'):(te?'తీసుకున్నది':'Received')} ₹${formatMoney(tx.amount)} | ${tx.note||''}`)
    ].filter(Boolean).join('\n');
  }

  async function makePdf(person,shareFile=false) {
    const {jsPDF}=await import('jspdf'),doc=new jsPDF({unit:'mm',format:'a4'}),te=lang==='te';
    const rows=(person.history||[]).slice().sort((a,b)=>new Date(a.date)-new Date(b.date)),due=balance(person),totals=totalsFor([{history:rows}]);
    // Light TR-personalAccountant watermark behind every statement page.
    let watermark='',watermarkBitmap=null;
    try {
      const response=await fetch(import.meta.env.BASE_URL+['tr-accountant','icon.jpg'].join('-'));
      if(response.ok){
        const source=await createImageBitmap(await response.blob());watermarkBitmap=source;
        const wm=document.createElement('canvas');wm.width=900;wm.height=900;
        const wctx=wm.getContext('2d');wctx.fillStyle='#fff';wctx.fillRect(0,0,900,900);
        wctx.globalAlpha=.075;wctx.drawImage(source,0,0,900,900);wctx.globalAlpha=1;
        watermark=wm.toDataURL('image/jpeg',.9);
      }
    } catch { /* Statement remains readable if watermark asset is unavailable. */ }
    if(te){
      // Canvas text is shaped by the Android/Web browser, preserving Telugu glyphs and conjuncts.
      const W=1240,H=1754,M=76,L=48,pages=[];let canvas,ctx,y;
      const newPage=()=>{canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);if(watermarkBitmap){ctx.save();ctx.globalAlpha=.075;ctx.drawImage(watermarkBitmap,W*.18,H*.27,W*.64,W*.64);ctx.restore();}ctx.fillStyle='#26384a';ctx.font='bold 36px "Noto Sans Telugu","Nirmala UI",sans-serif';ctx.fillText('TR-personalAccountant',M,88);y=150;};
      const add=(value,bold=false)=>{ctx.font=bold?'bold 27px "Noto Sans Telugu","Nirmala UI",sans-serif':'24px "Noto Sans Telugu","Nirmala UI",sans-serif';let lineText='';for(const word of String(value??'').split(' ')){const test=lineText?lineText+' '+word:word;if(lineText&&ctx.measureText(test).width>W-M*2){if(y>H-90){pages.push(canvas.toDataURL('image/jpeg',.93));newPage();}ctx.fillText(lineText,M,y);y+=L;lineText=word;}else lineText=test;}if(lineText){if(y>H-90){pages.push(canvas.toDataURL('image/jpeg',.93));newPage();}ctx.fillText(lineText,M,y);y+=L;}};
      newPage();add('ఖాతా స్టేట్‌మెంట్',true);add('పేరు: '+person.name,true);if(person.phone)add('ఫోన్: '+person.phone);add('స్టేట్‌మెంట్ తేదీ: '+dateText(new Date()));add('మొత్తం ఇచ్చినది: ₹'+formatMoney(totals.given),true);add('మొత్తం తీసుకున్నది: ₹'+formatMoney(totals.received),true);add('ప్రస్తుత బాకీ: ₹'+formatMoney(Math.abs(due))+' ('+(due>=0?'తిరిగి రావాల్సినది':'అడ్వాన్స్')+')',true);y+=14;add('తేదీ | వివరాలు | ఇచ్చినది | తీసుకున్నది | బాకీ',true);
      let running=0;for(const tx of rows){running+=tx.type==='given'?Number(tx.amount):-Number(tx.amount);add(dateText(tx.date)+' | '+(tx.note||(tx.type==='given'?'ఇచ్చినది':'తీసుకున్నది'))+' | '+(tx.type==='given'?'₹'+formatMoney(tx.amount):'-')+' | '+(tx.type==='received'?'₹'+formatMoney(tx.amount):'-')+' | '+balanceSignFor(running)+formatMoney(Math.abs(running)));}
      add('TR-personalAccountant ద్వారా రూపొందించబడింది');pages.push(canvas.toDataURL('image/jpeg',.93));pages.forEach((img,i)=>{if(i)doc.addPage();doc.addImage(img,'JPEG',0,0,210,297);});
    }else{
      if(watermark)doc.addImage(watermark,'JPEG',55,92,100,100);
      doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text('TR-personalAccountant',15,17);doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text('Account statement',15,23);doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(person.name,15,32);doc.setFont('helvetica','normal');doc.setFontSize(10);if(person.phone)doc.text('Phone: '+person.phone,15,38);let y=person.phone?48:42;doc.text('Statement generated: '+dateText(new Date()),15,y);y+=9;doc.setFont('helvetica','bold');doc.text('Total given: Rs. '+formatMoney(totals.given),15,y);doc.text('Total received: Rs. '+formatMoney(totals.received),100,y);y+=7;doc.text('Balance: Rs. '+formatMoney(Math.abs(due))+' ('+(due>=0?'Due':'Advance')+')',15,y);y+=10;
      const header=()=>{doc.setFillColor(25,99,210);doc.rect(15,y,180,8,'F');doc.setTextColor(255,255,255);doc.setFontSize(9);doc.text('Date',17,y+5.5);doc.text('Description',47,y+5.5);doc.text('Given',122,y+5.5);doc.text('Received',147,y+5.5);doc.text('Balance',175,y+5.5);doc.setTextColor(30,40,38);y+=13;};header();let running=0;for(const tx of rows){running+=tx.type==='given'?Number(tx.amount):-Number(tx.amount);if(y>278){doc.addPage();y=18;header();}doc.setFont('helvetica','normal');doc.text(dateText(tx.date),17,y);doc.text((tx.note||(tx.type==='given'?'Given':'Received')).slice(0,34),47,y);if(tx.type==='given')doc.text(formatMoney(tx.amount),122,y);if(tx.type==='received')doc.text(formatMoney(tx.amount),147,y);doc.text(balanceSignFor(running)+formatMoney(Math.abs(running)),175,y);y+=7;}doc.setFontSize(8);doc.text('Generated by TR-personalAccountant',15,287);
    }
    const fileName=`TR-PersonalAccountant-${person.name.replace(/[^a-z0-9-_]/gi,'_')}-statement.pdf`,blob=doc.output('blob');
    if(native){const data=await blobToBase64(blob),file=await Filesystem.writeFile({path:fileName,data,directory:Directory.Cache});if(shareFile)await Share.share({title:`TR-personalAccountant statement - ${person.name}`,text:statementText(person),files:[file.uri],dialogTitle:text('స్టేట్‌మెంట్ షేర్ చేయండి','Share statement')});else await Share.share({title:fileName,files:[file.uri],dialogTitle:text('PDF సేవ్ లేదా షేర్ చేయండి','Save or share PDF')});}
    else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  }

  async function shareWhatsApp(person) {
    const message = statementText(person);
    if (native) {
      await Share.share({ title: `TR-personalAccountant statement — ${person.name}`, text: message, dialogTitle: text('WhatsApp లేదా ఇతర యాప్ ద్వారా షేర్ చేయండి','Share with WhatsApp or another app') });
      return;
    }
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) window.location.href = url;
  }

  async function shareProof(proofFile) {
    if (!proofFile?.dataUrl) return;
    if (native) {
      const data = proofFile.dataUrl.split(',')[1] || '';
      const fileName = `TR-PersonalAccountant-proof-${Date.now()}-${proofFile.name.replace(/[^a-z0-9._-]/gi,'_')}`;
      const file = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
      await Share.share({ title: proofFile.name, files: [file.uri], dialogTitle: text('ప్రూఫ్ షేర్ చేయండి','Share proof') });
    } else {
      const a = document.createElement('a'); a.href = proofFile.dataUrl; a.download = proofFile.name; a.click();
    }
  }
  function shareEmail(person) {
    const subject = encodeURIComponent(`TR-personalAccountant account statement - ${person.name}`);
    const body = encodeURIComponent(statementText(person) + '\n\nPDF statement: please attach the PDF saved from TR-personalAccountant.');
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  function logoutToLogin() {
    const savedLock = readLock();
    setMenuOpen(false);
    setProfileMenuOpen(false);
    setTab('home');
    setActive(null);
    setModal('');
    setLockModal(false);
    setProofPreview(null);
    setBackupDialog('');
    setPinError('');
    setPinInput('');
    setPinCurrent('');
    setPinNew('');
    setPinConfirm('');
    setSessionKey(null);
    if (savedLock) {
      setLockConfig(savedLock);
      setPeople([]);
      setExtras(defaultExtras);
      setLocked(true);
    } else {
      setLocked(false);
      setPinBiometric(false);
      setLockModal(false);
      setNotice(text('Logout చేయడానికి ముందుగా Settings లో PIN Lock సెటప్ చేయండి','Set up PIN Lock in Settings before using Logout'));
    }
  }

  async function setupOrChangePin() {
    setPinError('');
    if (lockConfig) {
      try {
        const oldKey = await deriveEncryptionKey(pinCurrent, lockConfig.salt);
        const encrypted = localStorage.getItem(ENCRYPTED_KEY);
        if (!encrypted) throw new Error('missing data');
        await decryptData(oldKey, encrypted);
      } catch {
        setPinError(text('ప్రస్తుత PIN తప్పు లేదా డేటా తెరవలేకపోయాం','Current PIN is incorrect or data could not be unlocked'));
        return;
      }
    }
    if (!/^\d{4,6}$/.test(pinNew)) { setPinError(text('PIN 4 నుండి 6 అంకెలు ఉండాలి','PIN must be 4–6 digits')); return; }
    if (pinNew !== pinConfirm) { setPinError(text('రెండు PINలు సరిపోలలేదు','PINs do not match')); return; }
    if (pinBiometric && !native) { setPinError(text('Fingerprint lock Android యాప్‌లో మాత్రమే అందుబాటులో ఉంటుంది','Fingerprint lock is available only in the Android app')); return; }
    try {
      if (pinBiometric) {
        const biometry = await BiometricAuth.checkBiometry();
        if (!biometry.strongBiometryIsAvailable) {
          const detail = biometry.strongReason || biometry.reason;
          setPinError(detail ? text('ఈ మొబైల్‌లో యాప్‌లకు ఉపయోగించగల ఫింగర్‌ప్రింట్ నమోదు కాలేదు: ','No app-usable fingerprint is enrolled on this device: ') + detail : text('ఈ మొబైల్‌లో యాప్‌లకు ఉపయోగించగల ఫింగర్‌ప్రింట్ నమోదు కాలేదు','No app-usable fingerprint is enrolled on this device'));
          return;
        }
      }
      const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
      const key = await deriveEncryptionKey(pinNew, salt);
      const encrypted = await encryptData(key, people);
      const encryptedExtras = await encryptData(key, extras);
      const previousBiometricPin = native ? await SecureStorage.getItem('trbook-biometric-pin') : null;
      try {
        if (pinBiometric && native) await SecureStorage.setItem('trbook-biometric-pin', pinNew);
        else if (native) await SecureStorage.removeItem('trbook-biometric-pin');
        localStorage.setItem(ENCRYPTED_KEY, encrypted);
        localStorage.setItem(ENCRYPTED_EXTRA_KEY, encryptedExtras);
        localStorage.setItem(LOCK_KEY, JSON.stringify({ salt, biometric: pinBiometric && native }));
        localStorage.removeItem(EXTRA_KEY);
        localStorage.removeItem(DATA_KEY); localStorage.removeItem(LEGACY_KEY);
      } catch (storageError) {
        if (native) {
          if (previousBiometricPin !== null) await SecureStorage.setItem('trbook-biometric-pin', previousBiometricPin);
          else await SecureStorage.removeItem('trbook-biometric-pin');
        }
        throw storageError;
      }
      const config = { salt, biometric: pinBiometric && native };
      setLockConfig(config); setSessionKey(key); setLocked(false);
      setLockModal(false); setPinCurrent(''); setPinNew(''); setPinConfirm('');
      setNotice(text('PIN Lock ప్రారంభించబడింది. డేటా AES-GCM తో encrypt చేయబడింది.','PIN lock enabled. Ledger is encrypted with AES-GCM.'));
    } catch { setPinError(text('PIN సెటప్ చేయలేకపోయాం','Could not set up PIN')); }
  }

  async function unlockWithPin(pinValue = pinInput) {
    setPinError('');
    try {
      const key = await deriveEncryptionKey(pinValue, lockConfig.salt);
      const encrypted = localStorage.getItem(ENCRYPTED_KEY);
      if (!encrypted) throw new Error('missing');
      const restored = await decryptData(key, encrypted);
      const extraEncrypted = localStorage.getItem(ENCRYPTED_EXTRA_KEY);
      if (extraEncrypted) { try { const decoded = await decryptValue(key, extraEncrypted); const cleaned = normalizeExtras(decoded); setExtras(cleaned); await encryptData(key, cleaned).then(value => localStorage.setItem(ENCRYPTED_EXTRA_KEY, value)); } catch { setExtras(defaultExtras); } } else setExtras(defaultExtras);
      setPeople(restored); setSessionKey(key); setLocked(false); setPinInput('');
    } catch { setPinInput(''); setPinError(text('PIN తప్పు. మళ్లీ ప్రయత్నించండి','Incorrect PIN. Try again')); }
  }

  async function unlockWithBiometric() {
    setPinError('');
    try {
      if (!native) throw new Error(text('Android యాప్‌లో మాత్రమే','Android app only'));
      const availability = await BiometricAuth.checkBiometry();
      if (!availability.strongBiometryIsAvailable) {
        const detail = availability.strongReason || availability.reason;
        throw new Error(detail ? text('ఫింగర్‌ప్రింట్ అందుబాటులో లేదు: ','Fingerprint is not available: ') + detail : text('ఫింగర్‌ప్రింట్ నమోదు కాలేదు లేదా యాప్‌కు అనుమతి లేదు','Fingerprint is not enrolled or unavailable to apps'));
      }
      await BiometricAuth.authenticate({ reason: 'Unlock TR-personalAccountant', cancelTitle: 'Cancel', allowDeviceCredential: false, androidTitle: 'TR-personalAccountant', androidSubtitle: 'Use fingerprint to unlock', androidBiometryStrength: AndroidBiometryStrength.strong, androidConfirmationRequired: false });
      const savedPin = await SecureStorage.getItem('trbook-biometric-pin');
      if (!savedPin) throw new Error(text('Fingerprint PIN secure storageలో లేదు. PINతో unlock చేసి మళ్లీ enable చేయండి.','No biometric PIN saved. Unlock with PIN and enable fingerprint again.'));
      await unlockWithPin(savedPin);
    } catch (error) {
      if (error?.code !== 'userCancel') setPinError(error?.message || text('Fingerprint unlock విఫలమైంది','Fingerprint unlock failed'));
    }
  }

  async function disableLock() {
    setPinError('');
    try {
      const key = await deriveEncryptionKey(pinCurrent, lockConfig.salt);
      const restored = await decryptData(key, localStorage.getItem(ENCRYPTED_KEY));
      const extraEncrypted = localStorage.getItem(ENCRYPTED_EXTRA_KEY);
      const restoredExtras = normalizeExtras(extraEncrypted ? await decryptValue(key, extraEncrypted) : defaultExtras);
      localStorage.setItem(DATA_KEY, JSON.stringify(restored));
      localStorage.setItem(EXTRA_KEY, JSON.stringify(restoredExtras));
      localStorage.removeItem(ENCRYPTED_KEY); localStorage.removeItem(ENCRYPTED_EXTRA_KEY); localStorage.removeItem(LOCK_KEY);
      if (native) await SecureStorage.removeItem('trbook-biometric-pin');
      setPeople(restored); setExtras(restoredExtras); setLockConfig(null); setSessionKey(null); setLocked(false);
      setLockModal(false); setPinCurrent('');
      setNotice(text('PIN Lock తొలగించబడింది','PIN lock disabled'));
    } catch { setPinError(text('PIN తప్పు','Incorrect PIN')); }
  }

  if (registrationRequired) return <div className="lockPage registrationPage"><div className="registrationBrand"><img className="lockLogoImg" src={import.meta.env.BASE_URL + 'tr-accountant-icon.jpg'} alt="TR-personalAccountant"/><h1>TR-personalAccountant</h1><p>{text('మొదటిసారి నమోదు చేసుకోండి','First-time registration')}</p></div><div className="lockCard registrationCard">{gmailStatus&&<small className="lockNote">{gmailStatus}</small>}<form onSubmit={e=>{e.preventDefault();completeFirstRegistration();}}><label>{text('పేరు','Name')}</label><input className="field" autoComplete="name" value={registrationName} onChange={e=>setRegistrationName(e.target.value)} required/><label>{text('మొబైల్ నంబర్','Mobile number')}</label><input className="field" type="tel" inputMode="tel" autoComplete="tel" value={registrationMobile} onChange={e=>setRegistrationMobile(e.target.value)} required/><label>{text('జెండర్','Gender')}</label><select className="field" value={registrationGender} onChange={e=>setRegistrationGender(e.target.value)} required><option value="">{text('ఎంచుకోండి','Select')}</option><option value="male">{text('పురుషుడు','Male')}</option><option value="female">{text('స్త్రీ','Female')}</option><option value="other">{text('ఇతరులు','Other')}</option></select><label>{text('పుట్టిన తేదీ (DOB)','Date of birth (DOB)')}</label><input className="field" type="date" value={registrationDob} onChange={e=>setRegistrationDob(e.target.value)} required/><label>{text('Gmail ID (ఐచ్చికం)','Gmail ID (Optional)')}</label><input className="field" type="email" autoComplete="email" value={registrationEmail} onChange={e=>setRegistrationEmail(e.target.value)} placeholder="example@gmail.com"/><button className="primary" type="submit"><Check size={18}/>{text('Next','Next')}</button></form><small className="lockNote">{text('తర్వాత PIN కీ మరియు Fingerprint Lock సెటప్ చేయాలి','Next, set up your PIN key and fingerprint lock')}</small></div></div>;

  if (locked) return <div className="lockPage"><div className="lockCard"><img className="lockLogoImg" src={import.meta.env.BASE_URL + 'tr-accountant-icon.jpg'} alt="TR-personalAccountant"/><h1>TR-personalAccountant</h1><p>{text('మీ ఖాతాలను చూడడానికి unlock చేయండి','Unlock to view your ledger')}</p><form onSubmit={e=>{e.preventDefault();unlockWithPin();}}><label>{text('PIN','PIN')}</label><input autoFocus inputMode="numeric" type="password" maxLength={8} value={pinInput} onChange={e=>setPinInput(e.target.value.replace(/\D/g,''))} placeholder="••••"/><button className="primary" type="submit"><LockKeyhole size={18}/>{text('PIN ద్వారా Unlock','Unlock with PIN')}</button></form>{lockConfig?.biometric&&native&&<button className="primary unlockBio" onClick={unlockWithBiometric}><Fingerprint size={18}/>{text('Fingerprint ద్వారా Unlock','Unlock with fingerprint')}</button>}{pinError&&<div className="errorMsg"><AlertCircle size={16}/>{pinError}</div>}<small className="lockNote">{text('ఈ డివైస్‌లో మీ లావాదేవీలు encrypt చేసి సేవ్ చేయబడతాయి','Your ledger is stored encrypted on this device')}</small></div></div>;

  return <div className={"app"+(displayPrefs.theme==="dark"?" theme-dark":"")}>
    <header className="top"><button type="button" className="iconbtn menuTrigger" onClick={()=>setMenuOpen(true)} aria-label="Open navigation menu" title="Menu"><Menu size={23}/></button><div className="topActions"><div className="headerGmailWrap" style={{position:"relative"}}><button type="button" className={"iconbtn headerGmailButton"+(extras.profile?.gmailConnected?" isConnected":"")} onClick={()=>extras.profile?.gmailConnected ? setGmailInfoOpen(value=>!value) : connectGmail()} disabled={gmailBusy} title={text("Google ఖాతా","Google account")} aria-label={text("Google ఖాతా","Google account")} ><svg className="headerGoogleG" width="22" height="22" viewBox="0 0 48 48" role="img" aria-label="Google"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4.1 6v5h6.6c3.9-3.6 6.1-8.8 6.1-14.7z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2C9.2 39.6 16.1 44 24 44z"/><path fill="#FBBC05" d="M12.6 27.8a12 12 0 0 1 0-7.6V15H5.8a20 20 0 0 0 0 18z"/><path fill="#EA4335" d="M24 11.8c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.8 29.5 4 24 4 16.1 4 9.2 8.4 5.8 15l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg></button>{gmailInfoOpen&&<div role="presentation" onPointerDown={()=>setGmailInfoOpen(false)} onClick={()=>setGmailInfoOpen(false)} style={{position:"fixed",inset:0,zIndex:10000,background:"transparent",display:"block",padding:0,boxSizing:"border-box"}}><section role="dialog" aria-modal="false" aria-label={text("రిజిస్టర్ చేసిన ఇమెయిల్","Registered email")} onClick={e=>e.stopPropagation()} style={{position:"absolute",top:"34px",right:"12px",width:"fit-content",maxWidth:"calc(100vw - 32px)",boxSizing:"border-box",padding:"9px 13px",borderRadius:10,background:"#e5f1ff",border:"1px solid #b9d5f4",boxShadow:"0 3px 10px rgba(20,85,150,.12)",textAlign:"center",color:"#155b98"}}><div aria-disabled="true" style={{fontSize:13,fontWeight:600,lineHeight:1.4,overflowWrap:"anywhere",wordBreak:"break-word",pointerEvents:"none"}}>{extras.profile?.gmailConnected ? (extras.profile?.gmailAccountEmail || extras.profile?.email || text("ఇమెయిల్ అందుబాటులో లేదు","Email unavailable")) : (gmailStatus || text("Gmail కనెక్ట్ కాలేదు","Gmail not connected"))}</div></section></div>}</div><button type="button" className="iconbtn" onClick={()=>setLang(current=>current==='en'?secondaryLanguage:'en')} title="Language" aria-label="Language"><Languages size={19}/></button></div></header>
    {tab==='business'&&<BusinessPanel data={extras.business||{}} lang={lang} onSave={business=>saveExtras({...extras,business})} verifyPrivacyPin={verifyBusinessPrivacyPin}/>}
    {tab==='salary'&&<SalaryManagerPanel data={extras.personalSalary||{}} lang={lang} onToggleLanguage={()=>setLang(current=>current==='en'?secondaryLanguage:'en')} onSave={personalSalary=>saveExtras({...extras,personalSalary})}/>}{tab==='home'&&<>
      <section className="hero"><div className="heroTop"><span>{text('మొత్తం బాకీ','Total outstanding')}</span><Wallet size={20}/></div><h1>₹{formatMoney(people.reduce((sum,p)=>sum+Math.max(balance(p),0),0))}</h1><div className="heroStats"><div><small>{text('మొత్తం ఇచ్చినవి','Gross given')}</small><b>₹{formatMoney(totals.given)}</b></div><div><small>{text('మొత్తం తిరిగి వచ్చినవి','Gross received')}</small><b>₹{formatMoney(totals.received)}</b></div></div></section>
      <div className="quick"><button onClick={()=>startTransaction('given','')}><span className="qicon green"><ArrowUpRight/></span><b>{text('ఇచ్చాను','You gave')}</b></button><button onClick={()=>startTransaction('received','')}><span className="qicon blue"><ArrowDownLeft/></span><b>{text('వచ్చాయి','You received')}</b></button><button onClick={()=>showPersonModal()}><span className="qicon orange"><Plus/></span><b>{text('కొత్త ఖాతా','New account')}</b></button></div>
      <div className="sectionTitle"><h2>{text('ఖాతాలు','Accounts')} <span>{people.length}</span></h2><button className="textbtn" onClick={()=>showPersonModal()}>{text('జోడించు +','Add +')}</button></div>
      {!!(extras.recycleBins?.people||[]).length&&<section className="extraPanel"><div className="sectionTitle"><h3>{text('Recycle Bin','Recycle Bin')} ({extras.recycleBins.people.length})</h3></div>{extras.recycleBins.people.map(item=><div className="person" key={item.id}><div className="personText"><b>{item.payload?.name||text('ఖాతా','Account')}</b><small>{text('తొలగించిన తేదీ: ','Deleted: ')}{new Date(item.deletedAt).toLocaleString()} · {text('గడువు: ','Expires: ')}{new Date(item.expiresAt).toLocaleDateString()}</small></div><button className="personMenu" onClick={()=>restoreDeletedPerson(item)}>{text('Restore','Restore')}</button><button className="personMenu" onClick={()=>permanentlyDeletePerson(item)}><Trash2 size={16}/></button></div>)}</section>}<div className="search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={text('పేరు లేదా నంబర్ వెతకండి','Search name or number')}/></div>
      <div className="people">{filtered.map(p=><div className="person" key={p.id}><button className="personMain" onClick={()=>openPerson(p)}><div className="avatar">{p.name.slice(0,1).toUpperCase()}</div><div className="personText"><b>{p.name}</b><small>{p.phone||text('లావాదేవీలు చూడండి','View ledger')}</small></div><div className="personBal"><b className={balance(p)>=0?'due':'credit'}>₹{formatMoney(Math.abs(balance(p)))}</b><small>{balance(p)>=0?text('బాకీ ఉంది','Due'):text('అడ్వాన్స్','Advance')}</small></div><ChevronRight size={18} className="chev"/></button><button className="personMenu" title={text('సవరించు','Edit')} onClick={()=>showPersonModal(p)}><Pencil size={16}/></button></div>)}{filtered.length===0&&<div className="empty">{text('ఖాతాలు లేవు','No accounts yet')}</div>}</div>
    </>}
    {tab==='ledger'&&current&&<><div className="ledgerHead"><button className="back" onClick={()=>{setActive(null);setTab('home')}}>‹</button><div className="avatar large">{current.name.slice(0,1)}</div><h2>{current.name}</h2>{current.phone&&<p>{current.phone}</p>}<div className="ledgerBalance"><small>{text('ప్రస్తుత బ్యాలెన్స్','Current balance')}</small><strong>₹{formatMoney(Math.abs(balance(current)))}</strong><span>{balance(current)>=0?text('మీరు ఇవ్వాలి','Due from person'):text('మీకు రావాలి','Advance')}</span></div><div className="editPersonLine"><button onClick={()=>showPersonModal(current)}><Pencil size={15}/>{text('ఖాతా వివరాలు సవరించు','Edit account')}</button><button onClick={()=>deletePerson(current)}><Trash2 size={15}/>{text('ఖాతా తొలగించు','Delete account')}</button></div></div><div className="ledgerActions"><button onClick={()=>startTransaction('given',current.id)}><ArrowUpRight/>{text('ఇచ్చాను','Gave')}</button><button onClick={()=>startTransaction('received',current.id)}><ArrowDownLeft/>{text('వచ్చాయి','Received')}</button><button onClick={()=>makePdf(current)}><FileText/>{text('PDF','PDF')}</button></div><div className="shareActions"><button onClick={()=>shareWhatsApp(current)}><MessageCircle size={18}/>{text('WhatsApp','WhatsApp')}</button><button onClick={()=>shareEmail(current)}><Mail size={18}/>{text('Email','Email')}</button><button onClick={()=>makePdf(current,true)}><Share2 size={18}/>{text('PDF Share','Share PDF')}</button></div><div className="sectionTitle"><h2>{text('లావాదేవీలు','Transactions')} <span>{current.history.length}</span></h2></div><div className="history">{current.history.slice().sort((a,b)=>new Date(b.date)-new Date(a.date)).map(tx=><div className="tx" key={tx.id}><div className={'txicon '+tx.type}>{tx.type==='given'?<ArrowUpRight/>:<ArrowDownLeft/>}</div><div className="txdetail"><b>{tx.note||(tx.type==='given'?text('ఇచ్చారు','Given'):text('తిరిగి ఇచ్చారు','Received'))}</b><small>{dateText(tx.date)}{tx.proof?' • 📎 '+tx.proof.name:''}</small>{tx.proof&&<button className="proofLink" onClick={()=>setProofPreview(tx.proof)}><Paperclip size={13}/>{text('ప్రూఫ్ చూడండి','View proof')}</button>}</div><b className={tx.type==='given'?'due':'credit'}>{tx.type==='given'?'+':'−'}₹{formatMoney(tx.amount)}</b><button className="deleteTx" title={text('తొలగించు','Delete')} onClick={()=>removeTransaction(current,tx)}><Trash2 size={15}/></button></div>)}{current.history.length===0&&<div className="empty">{text('లావాదేవీలు ఇంకా లేవు','No transactions yet')}</div>}</div></>}
    {tab==='profile'&&<><button type="button" className="profileBackButton" onClick={()=>{setTab('home');setActive(null);setProfileEditing(false);setProfileMenuOpen(false);}} aria-label={text('వెనక్కి','Back')}>‹ <span>{text('వెనక్కి','Back')}</span></button><div className="profileCardShell"><div className="profileTitleActions"><button type="button" className="iconbtn" aria-label="Profile options" onClick={()=>setProfileMenuOpen(v=>!v)}><UserRound size={20}/></button>{profileMenuOpen&&<div className="profileOptionsMenu"><button type="button" onClick={()=>{setProfileMenuOpen(false);setProfileEditing(true);}}><Pencil size={20} aria-label="Edit Profile"/></button></div>}</div><div className={profileEditing?'profileEditMode':'profileReadOnly'} onClick={e=>{if(e.target.closest('.profilePhotoWrap img')&&extras.profile?.photo)setProfilePhotoPreviewOpen(true);}}><ProfilePanel profile={{...extras.profile,email:extras.profile?.gmailConnected?(extras.profile?.gmailAccountEmail||''):''}} lang={lang} onChangeEmail={()=>connectGmail(true)} onDisconnectEmail={signOutGmail} onSave={async profile=>{await handleProfileSave(profile);setProfileEditing(false);}}/></div>{profilePhotoPreviewOpen&&extras.profile?.photo&&<div className="profilePhotoPreviewOverlay" onClick={e=>{if(e.target===e.currentTarget)setProfilePhotoPreviewOpen(false);}}><img src={extras.profile.photo} alt="Profile photo preview" onClick={e=>e.stopPropagation()}/>{profileEditing&&<div className="profilePhotoPreviewActions" onClick={e=>e.stopPropagation()}><button type="button" className="profilePhotoPreviewAction" aria-label="Save photo to gallery" onClick={async()=>{try{const photo=extras.profile?.photo;if(!photo)return;const match=String(photo).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);if(!match)throw new Error('Invalid image');const ext=match[1].split('/')[1].replace('jpeg','jpg');if(native){const fileName='TR_Profile_Photo_'+Date.now()+'.'+ext;await Filesystem.writeFile({path:fileName,data:match[2],directory:Directory.Cache,recursive:true});const file=await Filesystem.getUri({path:fileName,directory:Directory.Cache});await Share.share({title:'Save profile photo',url:file.uri,dialogTitle:'Save profile photo to Gallery'});}else{const link=document.createElement('a');link.href=photo;link.download='TR_Profile_Photo.'+ext;document.body.appendChild(link);link.click();link.remove();}setNotice(text('ఫోటోను గ్యాలరీలో సేవ్ చేయడానికి షేర్ ఆప్షన్ ఎంచుకోండి','Choose a save destination to store the photo in your gallery'));}catch(err){setNotice(text('ఫోటో సేవ్ చేయలేకపోయాం','Could not save photo')+': '+String(err?.message||err));}}}><Download size={20}/></button><label className="profilePhotoPreviewAction" aria-label="Change photo"><Pencil size={19}/><input type="file" accept="image/*" hidden onChange={async e=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=async()=>{await handleProfileSave({...extras.profile,photo:String(reader.result||'')});};reader.readAsDataURL(file);e.target.value='';}}/></label><button type="button" className="profilePhotoPreviewAction" aria-label="Remove photo" onClick={async()=>{await handleProfileSave({...extras.profile,photo:''});setProfilePhotoPreviewOpen(false);}}><Trash2 size={19}/></button></div>}</div>}</div></>}
    {tab==='tools'&&<div className={`calculatorToolsWrap${calculatorHistoryPopupOpen?' calculatorHistoryPopupOpen':''}`}><button type="button" className="extraSecondary calculatorHistoryToggle" onClick={()=>{const opening=!calculatorHistoryPopupOpen;setCalculatorHistoryPopupOpen(opening);const target=Array.from(document.querySelectorAll('.calculatorToolsWrap .calcHistoryControls button')).find(button=>/history|హిస్టరీ/i.test(button.textContent||''));if(target)target.click();}} aria-label={text('హిస్టరీ','History')} title={text('హిస్టరీ','History')}><History size={26}/></button><button type="button" className={`extraSecondary calculatorFullToggle${calculatorFullscreen?' calculatorFullToggleActive':''}`} onClick={()=>setCalculatorFullscreen(v=>!v)} aria-label={calculatorFullscreen?text("పూర్తి స్క్రీన్ నుంచి బయటకు","Exit full screen"):text("పూర్తి స్క్రీన్","Full screen")} title={calculatorFullscreen?text("బయటకు","Exit"):text("పూర్తి స్క్రీన్","Full screen")} aria-pressed={calculatorFullscreen}>{calculatorFullscreen?'↙':'⛶'}</button><ToolsPanel lang={lang}/></div>}
    {tab==='gst'&&<section className="extraPanel">
      <div className="extraHeading"><div><h2>{text('GST Calculator','GST Calculator')}</h2><p>{text('GST కలపండి లేదా తీసివేయండి','Add GST or remove GST')}</p></div><button type="button" className="extraSecondary calculatorFullToggle" onClick={()=>setCalculatorFullscreen(v=>!v)} aria-pressed={calculatorFullscreen}>{calculatorFullscreen?'↙':'⛶'}</button><Calculator size={25}/></div>
      <div className="extraTabs"><button className={gstMode==='add'?'on':''} onClick={()=>setGstMode('add')}>{text('GST కలపండి','Add GST')}</button><button className={gstMode==='remove'?'on':''} onClick={()=>setGstMode('remove')}>{text('GST తీసివేయండి','Remove GST')}</button></div>
      <label>{text(gstMode==='add'?'మూల మొత్తం (GST ముందు)':'GSTతో కలిపిన మొత్తం','Amount '+(gstMode==='add'?'before GST':'including GST'))}</label>
      <input className="extraField" inputMode="decimal" type="number" min="0" value={gstAmount} onChange={e=>setGstAmount(e.target.value)} placeholder="Enter amount"/>
      <label>{text('GST శాతం','GST Rate')}</label>
      <select className="extraField" value={gstRate} onChange={e=>setGstRate(e.target.value)}><option value="0">0%</option><option value="3">3%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option><option value="custom">{text('Custom','Custom')}</option></select>
      {gstRate==='custom'&&<input className="extraField" inputMode="decimal" type="number" min="0" max="100" value={gstCustomRate} placeholder={text('GST శాతం నమోదు చేయండి','Enter custom GST rate')} onChange={e=>setGstCustomRate(e.target.value)}/>}
      <label>{text('పన్ను విధానం','Tax type')}</label>
      <div className="extraTabs"><button className={gstType==='intra'?'on':''} onClick={()=>setGstType('intra')}>CGST + SGST</button><button className={gstType==='inter'?'on':''} onClick={()=>setGstType('inter')}>IGST</button></div>
      <div className="financeResult">
        <div><small>{text('మూల మొత్తం','Base amount')}</small><b>₹{formatMoney(gstCalculation.base)}</b></div>
        <div><small>{text('GST మొత్తం','GST amount')}</small><b>₹{formatMoney(gstCalculation.tax)}</b></div>
        {gstType==='intra'?<><div><small>CGST ({Number(selectedGstRate||0)/2}%)</small><b>₹{formatMoney(gstCalculation.tax/2)}</b></div><div><small>SGST ({Number(selectedGstRate||0)/2}%)</small><b>₹{formatMoney(gstCalculation.tax/2)}</b></div></>:<div className="fullWidth"><small>IGST ({Number(selectedGstRate||0)}%)</small><b>₹{formatMoney(gstCalculation.tax)}</b></div>}
      </div>
      <div className="emiResult"><small>{text(gstMode==='add'?'GSTతో కలిపిన మొత్తం':'GST తీసివేసిన తర్వాత మొత్తం','Final amount')}</small><strong>₹{formatMoney(gstCalculation.total)}</strong><span>{text('లెక్కింపు తక్షణమే మారుతుంది','Calculation updates instantly')}</span></div>
      <button type="button" className="extraPrimary" onClick={saveGstHistory}>{text('హిస్టరీలో సేవ్','Save to History')}</button>
      <div className="sectionTitle"><h3>{text('GST History','GST History')} <span>{gstHistory.length}</span></h3><div className="calcHistoryControls"><button type="button" className="extraSecondary" onClick={()=>setGstHistoryOpen(value=>!value)}>{text('హిస్టరీ','History')} ({gstHistory.length})</button><button className="extraSecondary" type="button" disabled={!gstHistory.length} onClick={clearGstHistory}><Trash2 size={15}/>{text('క్లియర్ హిస్టరీ','Clear History')}</button></div></div>
      {gstHistoryOpen&&<div className="history">{gstHistory.map(item=><div className="tx gstHistoryItem" role="button" tabIndex={0} key={item.id} title={text('ఈ లెక్కను తిరిగి తెరవండి','Restore this calculation')} style={{cursor:'pointer'}} onClick={()=>restoreGstHistory(item)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();restoreGstHistory(item);}}}><div className="txdetail"><b>{item.mode==='add'?text('GST కలిపారు','GST Added'):text('GST తీసివేశారు','GST Removed')} • {item.rate}%</b><small>₹{formatMoney(item.amount)} • {new Date(item.date).toLocaleString()}</small></div><b className="credit">₹{formatMoney(item.finalAmount)}</b></div>)}{!gstHistory.length&&<div className="empty">{text('హిస్టరీ లేదు','No history yet')}</div>}</div>}
    </section>}
    {tab==='loans'&&<LoanAccountsPanel lang={lang} loans={extras.loans||[]} ownerName={extras.profile?.name||''} onSave={loans=>saveExtras({...extras,loans})}/>}
    {tab==='settings'&&<div className="settings"><h2>{text('సెట్టింగ్స్','Settings')}</h2><div className="settingrow"><Settings/><div><b>{text('డిఫాల్ట్ హోమ్ పేజీ','Default Home Page')}</b><select className="extraField" value={defaultTab} onChange={e=>{const value=e.target.value;if(defaultTabOptions.includes(value)){setDefaultTab(value);try{localStorage.setItem('tr-accountant-default-page',value);}catch{};setTab(value);setActive(null);}}}><option value="home">{text('Accounts','Accounts')}</option><option value="business">BUSINESS</option><option value="salary">{text('శాలరీ & ఖర్చుల మోడ్','Salary & Expense Manager')}</option><option value="tools">{text('Change / Calculator','Change / Calculator')}</option><option value="gst">{text('GST Calculator','GST Calculator')}</option><option value="loans">{text('వడ్డీ / అప్పుల ఖాతాలు','Interest / Loan Accounts')}</option></select></div></div><div className="settingrow"><Languages/><div><b>{text('భాష మార్చండి','Change Language')}</b><select className="extraField" aria-label="App language" value={lang} onChange={e=>{const value=e.target.value;if(value==='en'){setLang('en');}else if(SUPPORTED_SECONDARY_LANGUAGES.includes(value)){setSecondaryLanguage(value);setLang(value);}}}><option value="en">English</option><option value="hi">हिन्दी (Hindi)</option><option value="te">తెలుగు (Telugu)</option><option value="ta">தமிழ் (Tamil)</option><option value="kn">ಕನ್ನಡ (Kannada)</option><option value="ml">മലയാളം (Malayalam)</option></select></div><ChevronRight/></div><details className="displaySettingsDisclosure"><summary><span>{text('డిస్‌ప్లే సెట్టింగ్స్','Display Settings')}</span><span className="displaySettingsChevron">⌄</span></summary>
      <div className="settingrow displaySettingRow"><Settings/><div><b>{text("థీమ్","Theme")}</b><select className="extraField" value={displayPrefs.theme} onChange={e=>setDisplayPrefs(p=>({...p,theme:e.target.value}))}><option value="normal">{text("నార్మల్ మోడ్","Normal Mode")}</option><option value="dark">{text("డార్క్ మోడ్","Dark Mode")}</option></select></div></div>
       <div className="settingrow displaySettingRow"><Settings/><div><b>{text('ఫాంట్ సైజ్','Font Size')}</b><select className="extraField" value={displayPrefs.fontSize} onChange={e=>setDisplayPrefs(p=>({...p,fontSize:e.target.value}))}><option value="small">{text('చిన్నది','Small')}</option><option value="normal">{text('సాధారణం','Normal')}</option><option value="large">{text('పెద్దది','Large')}</option><option value="xlarge">{text('చాలా పెద్దది','Extra Large')}</option></select></div></div>
      <div className="settingrow displaySettingRow"><Languages/><div><b>{text('ఫాంట్ స్టైల్','Font Style')}</b><select className="extraField" value={displayPrefs.fontStyle} onChange={e=>setDisplayPrefs(p=>({...p,fontStyle:e.target.value}))}><option value="system">{text('సిస్టమ్ డిఫాల్ట్','System Default')}</option><option value="rounded">{text('రౌండెడ్','Rounded')}</option><option value="serif">{text('సెరిఫ్','Serif')}</option><option value="arial">Arial</option><option value="verdana">Verdana</option><option value="georgia">Georgia</option><option value="tahoma">Tahoma</option><option value="mono">Monospace</option></select></div></div>
      <div className="settingrow displaySettingRow zoomSettingRow"><Search/><div className="zoomSettingContent"><div className="zoomSettingHeading"><b>{text('స్క్రీన్ జూమ్','Screen Zoom')}</b><strong>{displayPrefs.screenZoom}%</strong></div><input className="zoomSlider" type="range" min="80" max="120" step="5" value={displayPrefs.screenZoom} onChange={e=>setDisplayPrefs(p=>({...p,screenZoom:Number(e.target.value)}))} aria-label={text('స్క్రీన్ జూమ్','Screen Zoom')}/><div className="zoomSliderLabels"><span>80%</span><span>100%</span><span>120%</span></div></div></div>
      </details>
      <div className="settingrow" onClick={()=>{setPinError('');setPinCurrent('');setPinNew('');setPinConfirm('');setPinBiometric(Boolean(lockConfig?.biometric));setLockModal(true)}}><LockKeyhole/><div><b>{lockConfig?text('PIN మార్చు / Lock తొలగించు','Change PIN / Disable lock'):text('PIN Lock ప్రారంభించు','Set PIN lock')}</b></div><ChevronRight/></div><div className="settingrow" onClick={()=>{setPrivacyPinCurrent('');setPrivacyPinNew('');setPrivacyPinConfirm('');setPrivacyPinError('');setPrivacyPinModal(true);}}><LockKeyhole/><div><b>{extras.business?.privacyPinHash?text('Business Privacy PIN మార్చు','Change Business Privacy PIN'):text('Business Privacy PIN సెటప్','Set Business Privacy PIN')}</b></div><ChevronRight/></div><div className="settingGroupTitle">{text('బ్యాకప్ / రీస్టోర్','Backup / Restore')}</div><div className="settingrow" onClick={exportBackup}><Download/><div><b>{text('Local Backup','Local Backup')}</b></div><ChevronRight/></div><div className="settingrow" onClick={()=>restoreLocalFolder(true)}><Download/><div><b>{text('Previous Backup Restore','Restore Previous Backup')}</b></div><ChevronRight/></div><button className="settingrow driveBackupDisclosure" type="button" onClick={()=>setDriveBackupOpen(value=>!value)} aria-expanded={driveBackupOpen}><Cloud/><div><b>{text('Google Drive Backup','Google Drive Backup')}</b></div><span>{driveBackupOpen?'⌃':'⌄'}</span></button>{driveBackupOpen&&<DriveBackupPanel backupData={{ app: 'TR ACCOUNTANT', version: 6, exportedAt: new Date().toISOString(), people, extras: extrasForBackup(extras) }} onRestore={restoreDriveBackup} clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''} expectedEmail={extras.profile?.gmailAccountEmail || ''} sharedAccessToken={googleAccessToken} onGoogleLogin={(force)=>connectGmail(!!force)} onGoogleLogout={signOutGmail} lang={lang}/>}</div>}
    {menuOpen&&<div className="drawerBackdrop" onClick={()=>setMenuOpen(false)}><aside className="sideDrawer" onClick={e=>e.stopPropagation()}><div className="drawerBrand"><button type="button" className="drawerPhotoButton" onClick={e=>{e.preventDefault();e.stopPropagation();setTab('profile');setActive(null);setProfileEditing(false);setProfilePhotoPreviewOpen(false);setMenuOpen(false);}} aria-label={text('ప్రొఫైల్ తెరవండి','Open profile')}>{extras.profile?.photo?<img className="drawerProfilePhoto" src={extras.profile.photo} alt="Profile"/>:<UserRound className="drawerProfilePhoto" size={30} strokeWidth={1.8} aria-hidden="true"/>}</button><div><b>TR-personalAccountant</b><small>{text('వ్యక్తిగత ఖాతా','Personal Ledger')}</small></div><button className="iconbtn" onClick={()=>setMenuOpen(false)}><X size={19}/></button></div>{[{id:'home',label:text('ఖాతాలు','Accounts'),Icon:Users},{id:'business',label:'BUSINESS',Icon:BookOpen},{id:'salary',label:text('Personal Salary & Expense Manager','Personal Salary & Expense Manager'),Icon:Wallet},{id:'tools',label:text('Change / Calculator','Change / Calculator'),Icon:Calculator},{id:'gst',label:text('GST Calculator','GST Calculator'),Icon:Calculator},{id:'loans',label:text('వడ్డీ / అప్పుల ఖాతాలు','Interest / Loan Accounts'),Icon:Wallet},{id:'settings',label:text('సెట్టింగ్స్','Settings'),Icon:Settings}].map(item=><button key={item.id} className={'drawerItem '+(tab===item.id?'selected':'')} onClick={()=>{setTab(item.id);setActive(null);setMenuOpen(false);}}><item.Icon size={20}/><span>{item.label}</span><ChevronRight size={17}/></button>)}<button className="drawerItem drawerSubItem" onClick={logoutToLogin}><LockKeyhole size={20}/><span>{text('లాగౌట్','Logout')}</span><ChevronRight size={17}/></button></aside></div>}
    
    {modal&&<div className="overlay" onClick={()=>setModal('')}><div className="sheet" onClick={e=>e.stopPropagation()}><div className="sheetHead"><h3>{modal==='person'?(editPerson?text('ఖాతా సవరించు','Edit account'):text('కొత్త ఖాతా','New account')):text(type==='given'?'మీరు ఇచ్చారు':'మీకు వచ్చాయి',type==='given'?'You gave':'You received')}</h3><button onClick={()=>setModal('')}><X/></button></div>{modal==='person'?<><label>{text('పేరు','Name')}</label><input className="field" value={name} onChange={e=>setName(e.target.value)} placeholder={text('పేరు నమోదు చేయండి','Enter name')}/><label>{text('ఫోన్ (ఐచ్చికం)','Phone (optional)')}</label><input className="field" inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Phone number"/><button className="primary" onClick={savePerson}><Check/>{editPerson?text('సేవ్ చేయి','Save changes'):text('ఖాతా సృష్టించు','Create account')}</button></>:<><div className="typeSwitch"><button className={type==='given'?'on':''} onClick={()=>setType('given')}>{text('ఇచ్చాను','Gave')}</button><button className={type==='received'?'on':''} onClick={()=>setType('received')}>{text('వచ్చాయి','Received')}</button></div>{!current&&<><label>{text('ఖాతా','Account')}</label><select className="field" value={txnTarget} onChange={e=>setTxnTarget(e.target.value)}><option value="">{text('ఖాతా ఎంచుకోండి','Select account')}</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></>}<label>{text('మొత్తం','Amount')}</label><input className="field amount" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="₹ 0"/><label>{text('వివరాలు (ఐచ్చికం)','Note (optional)')}</label><input className="field" value={note} onChange={e=>setNote(e.target.value)} placeholder={text('వివరాలు నమోదు చేయండి','Add a note')}/><label>{text('ప్రూఫ్ (ఐచ్చికం, 700 KB వరకు)','Proof (optional, up to 700 KB)')}</label><label className="filePick"><Paperclip size={17}/>{proof?proof.name:text('ఫైల్ ఎంచుకోండి','Choose file')}<input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>handleProof(e.target.files?.[0])}/></label>{proof&&<button className="removeProof" onClick={()=>setProof(null)}>{text('ప్రూఫ్ తొలగించు','Remove proof')}</button>}<button className="primary" onClick={addTransaction}><Check/>{text('సేవ్ చేయి','Save transaction')}</button></>}</div></div>}
    {backupWarningOpen&&<div className="overlay" onClick={()=>setBackupWarningOpen(false)}><div className="sheet lockSheet" role="alertdialog" aria-modal="true" onClick={e=>e.stopPropagation()}><div className="sheetHead"><h3>{text('ముఖ్యమైన హెచ్చరిక','Important warning')}</h3><button type="button" onClick={()=>setBackupWarningOpen(false)}><X/></button></div><p className="lockNote">{text('యాప్‌ను Reset లేదా Uninstall చేస్తే, ఈ డివైస్‌లోని పాత డేటా మొత్తం పోవచ్చు. ముందుగా Backup తీసుకుని, ఆ బ్యాకప్ ఫైల్‌ను యాప్‌కు బయట సురక్షితమైన చోటు/మరొక డివైస్‌లో భద్రపరచకపోతే డేటాను తిరిగి Recover చేయలేరు.','If the app is reset or uninstalled, old data stored on this device may be lost. Create a backup and keep a copy somewhere safe outside the app or on another device; otherwise, the data may not be recoverable.')}</p><div className="sheetActions"><button type="button" className="secondary" onClick={()=>setBackupWarningOpen(false)}>{text('రద్దు చేయి','Cancel')}</button><button type="button" className="primary" onClick={confirmLocalBackup}><Download/>{text('Backup కొనసాగించు','Continue Backup')}</button></div></div></div>}{backupDialog&&<div className="overlay" onClick={()=>{setBackupDialog('');setPendingLocalImport(null);}}><div className="sheet lockSheet" onClick={e=>e.stopPropagation()}><div className="sheetHead"><h3>{backupDialog==='backup'?text('స్థానిక బ్యాకప్','Local backup'):backupDialog==='import'?text('JSONను ఎన్‌క్రిప్ట్ చేసి Restore చేయి','Encrypt JSON and restore'):text('స్థానిక బ్యాకప్ Restore','Restore local backup')}</h3><button onClick={()=>{setBackupDialog('');setPendingLocalImport(null);}}><X/></button></div>{backupDialog==='legacy'&&<><p className="lockNote">{text('ఇది పాత బ్యాకప్. పాత కీని తెరవడానికి అప్పటి Gmail, ఫోన్, DOB వివరాలు అవసరం. Restore అయిన తర్వాత కొత్త పాస్‌ఫ్రేజ్‌తో మళ్లీ ఎన్‌క్రిప్ట్ అవుతుంది.','This is a legacy backup. The original Gmail, phone and DOB are needed to unlock it. After restore it will be re-encrypted with your new passphrase.')}</p><label>{text('పాత బ్యాకప్ Gmail ID','Original backup Gmail ID')}</label><input className="field" type="email" autoComplete="email" value={backupLoginId} onChange={e=>setBackupLoginId(e.target.value)} placeholder="example@gmail.com"/><label>{text('పాత బ్యాకప్ ఫోన్ నంబర్','Original backup phone number')}</label><input className="field" type="tel" inputMode="tel" value={backupPhone} onChange={e=>setBackupPhone(e.target.value)}/><label>{text('పాత బ్యాకప్ DOB','Original backup date of birth')}</label><input className="field" type="date" value={backupDob} onChange={e=>setBackupDob(e.target.value)}/></> }<label>{text('కొత్త బ్యాకప్ పాస్‌ఫ్రేజ్ (కనీసం 12 అక్షరాలు)','Backup passphrase (at least 12 characters)')}</label><input className="field" type="password" autoComplete="new-password" minLength={12} value={backupPassphrase} onChange={e=>setBackupPassphrase(e.target.value)} placeholder={text('మీరు మాత్రమే తెలిసిన రహస్య పదం','Choose a secret only you know')}/><label>{text('పాస్‌ఫ్రేజ్ మళ్లీ నమోదు చేయండి','Confirm passphrase')}</label><input className="field" type="password" autoComplete="new-password" minLength={12} value={backupPassphraseConfirm} onChange={e=>setBackupPassphraseConfirm(e.target.value)}/><p className="lockNote">{text('ఈ పాస్‌ఫ్రేజ్ యాప్‌లో సేవ్ చేయబడదు. కొత్త ఫోన్‌లో Restore చేయడానికి ఇదే పాస్‌ఫ్రేజ్ అవసరం.','The passphrase is never saved by the app. You need the same passphrase to restore on another phone.')}</p><button className="primary" onClick={backupDialog==='restore'||backupDialog==='legacy'?runEncryptedRestore:saveEncryptedBackup}><LockKeyhole/>{backupDialog==='restore'||backupDialog==='legacy'?text('Restore చేయి','Restore'):backupDialog==='import'?text('ఎన్‌క్రిప్ట్ చేసి Restore చేయి','Encrypt and restore'):text('బ్యాకప్ సేవ్ చేయి','Save backup')}</button></div></div>}{privacyPinModal&&<div className="overlay" onClick={()=>setPrivacyPinModal(false)}><div className="sheet lockSheet" onClick={e=>e.stopPropagation()}><div className="sheetHead"><h3>{extras.business?.privacyPinHash?text(privacyPinRecoveryMode?'Privacy PIN రీసెట్ చేయి':'Business Privacy PIN మార్చు',privacyPinRecoveryMode?'Reset Privacy PIN':'Change Business Privacy PIN'):text('Business Privacy PIN సెటప్','Set Business Privacy PIN')}</h3><button type="button" onClick={()=>setPrivacyPinModal(false)}><X/></button></div>{privacyPinRecoveryMode&&extras.business?.privacyPinHash&&<><label>{text('Security Question','Security Question')}</label><p className="lockNote">{(BUSINESS_PRIVACY_QUESTIONS.find(q=>q.id===extras.business?.privacyQuestionId)||BUSINESS_PRIVACY_QUESTIONS[0])[lang==='te'?'te':'en']}</p><label>{text('సమాధానం','Answer')}</label><input className="field" autoComplete="off" value={privacyPinRecoveryAnswer} onChange={e=>setPrivacyPinRecoveryAnswer(e.target.value)}/></>}{extras.business?.privacyPinHash&&!privacyPinRecoveryMode&&<><label>{text('ప్రస్తుత Privacy PIN','Current Privacy PIN')}</label><input className="field" type="password" inputMode="numeric" maxLength={8} value={privacyPinCurrent} onChange={e=>setPrivacyPinCurrent(e.target.value.replace(/\\D/g,''))}/></>}{!privacyPinRecoveryMode&&(!extras.business?.privacyPinHash||!extras.business?.privacyRecoveryHash)&&<><label>{text('Security Question ఎంచుకోండి','Choose a Security Question')}</label><select className="field" value={privacyPinQuestionId} onChange={e=>setPrivacyPinQuestionId(e.target.value)}>{BUSINESS_PRIVACY_QUESTIONS.map(q=><option key={q.id} value={q.id}>{q[lang==='te'?'te':'en']}</option>)}</select><label>{text('సమాధానం','Answer')}</label><input className="field" autoComplete="off" value={privacyPinAnswer} onChange={e=>setPrivacyPinAnswer(e.target.value)}/></>}<label>{text('కొత్త Privacy PIN (4–8 అంకెలు)','New Privacy PIN (4–8 digits)')}</label><input className="field" type="password" inputMode="numeric" maxLength={8} value={privacyPinNew} onChange={e=>setPrivacyPinNew(e.target.value.replace(/\\D/g,''))}/><label>{text('PIN మళ్లీ నమోదు చేయండి','Confirm PIN')}</label><input className="field" type="password" inputMode="numeric" maxLength={8} value={privacyPinConfirm} onChange={e=>setPrivacyPinConfirm(e.target.value.replace(/\\D/g,''))}/>{privacyPinError&&<div className="errorMsg">{privacyPinError}</div>}<button className="primary" type="button" onClick={saveBusinessPrivacyPin}><LockKeyhole/>{text(privacyPinRecoveryMode?'కొత్త PIN సేవ్ చేయి':'Privacy PIN సేవ్ చేయి',privacyPinRecoveryMode?'Save new PIN':'Save Privacy PIN')}</button>{extras.business?.privacyPinHash&&!privacyPinRecoveryMode&&<button className="secondary" type="button" onClick={()=>{setPrivacyPinRecoveryMode(true);setPrivacyPinError('');setPrivacyPinCurrent('');}}>{text('Privacy PIN మర్చిపోయారా?','Forgot Privacy PIN?')}</button>}</div></div>}{lockModal&&<div className="overlay" onClick={()=>{if(lockConfig)setLockModal(false);}}><div className="sheet lockSheet" onClick={e=>e.stopPropagation()}><div className="sheetHead"><h3>{lockConfig?text('PIN మార్చడం / Lock తొలగించడం','Change PIN / Disable lock'):text('Login Key సెటప్','Set login key')}</h3>{lockConfig&&<button onClick={()=>setLockModal(false)}><X/></button>}</div>{lockConfig&&<><label>{text('ప్రస్తుత PIN','Current PIN')}</label><input className="field" type="password" inputMode="numeric" maxLength={8} value={pinCurrent} onChange={e=>setPinCurrent(e.target.value.replace(/\D/g,''))}/></>}<label>{text('కొత్త PIN','New PIN')}</label><input className="field" type="password" inputMode="numeric" maxLength={6} value={pinNew} onChange={e=>setPinNew(e.target.value.replace(/\D/g,''))}/><label>{text('PIN మళ్లీ నమోదు చేయండి','Confirm PIN')}</label><input className="field" type="password" inputMode="numeric" maxLength={6} value={pinConfirm} onChange={e=>setPinConfirm(e.target.value.replace(/\D/g,''))}/>{pinError&&<div className="errorMsg"><AlertCircle size={16}/>{pinError}</div>}{native&&<label className="biometricToggle"><input type="checkbox" checked={pinBiometric} onChange={e=>setPinBiometric(e.target.checked)}/><span><b>{text('Fingerprint Lock','Fingerprint Lock')}</b><small>{text('PIN కీతో పాటు Fingerprint తప్పనిసరి','Fingerprint is required along with PIN')}</small></span></label>}<button className="primary" onClick={setupOrChangePin}><LockKeyhole/>{text('PIN సేవ్ చేయి','Save PIN')}</button>{lockConfig&&<button className="dangerButton" onClick={disableLock}>{text('PIN Lock తొలగించు','Disable PIN lock')}</button>}</div></div>}
    {photoCrop&&<div className="overlay" onClick={()=>setPhotoCrop(null)}><div className="sheet photoCropSheet" onClick={e=>e.stopPropagation()}><div className="sheetHead"><h3>{text('ఫోటో క్రాప్ చేయండి','Crop photo')}</h3><button type="button" onClick={()=>setPhotoCrop(null)}>×</button></div><div style={{width:260,height:260,margin:'12px auto',borderRadius:'50%',overflow:'hidden',position:'relative',border:'3px solid #d7eafa',background:'#eef6ff'}}><img src={photoCrop.photo} alt="Crop preview" style={{position:'absolute',width:(100*cropZoom)+'%',height:(100*cropZoom)+'%',maxWidth:'none',objectFit:'cover',left:(50-cropZoom*50-cropX*0.35)+'%',top:(50-cropZoom*50-cropY*0.35)+'%'}}/></div><label>{text('జూమ్','Zoom')}</label><input type="range" min="1" max="3" step="0.05" value={cropZoom} onChange={e=>setCropZoom(Number(e.target.value))}/><label>{text('ఎడమ / కుడి','Left / Right')}</label><input type="range" min="-100" max="100" value={cropX} onChange={e=>setCropX(Number(e.target.value))}/><label>{text('పై / కింద','Up / Down')}</label><input type="range" min="-100" max="100" value={cropY} onChange={e=>setCropY(Number(e.target.value))}/><button className="primary" type="button" onClick={applyProfileCrop}>{text('క్రాప్ చేసి సేవ్ చేయి','Crop & Save')}</button></div></div>}
    {proofPreview&&<div className="overlay proofOverlay" onClick={()=>setProofPreview(null)}><div className="proofViewer" onClick={e=>e.stopPropagation()}><div className="proofViewerHead"><b>{proofPreview.name}</b><button onClick={()=>setProofPreview(null)}><X size={18}/></button></div>{proofPreview.mime?.startsWith('image/')?<img src={proofPreview.dataUrl} alt={proofPreview.name}/>:<iframe title={proofPreview.name} sandbox="allow-downloads" src={proofPreview.dataUrl}/>}<button className="secondary" onClick={()=>shareProof(proofPreview)}><Share2 size={17}/>{text('ప్రూఫ్ షేర్ / సేవ్','Share or save proof')}</button></div></div>}
    {notice&&<div className="toast" onClick={()=>setNotice('')}>{notice}<button><X size={16}/></button></div>}
  </div>;
}
