# TR Personal Accountant

A mobile-first personal ledger with a Khatabook-inspired flow (original implementation and styling).

## Included
- Person-wise accounts, edit/delete, given/received transactions and balance calculation
- Telugu / English language toggle
- Local-first storage; optional user-authorized Google Drive backup is encrypted
- JSON backup and validated restore, including proof attachments
- Optional transaction proof (JPG, PNG, WEBP or PDF; max 700 KB per attachment)
- PDF statement export/share, WhatsApp summary sharing and optional email draft
- PIN lock using PBKDF2-derived AES-GCM encryption for ledger data
- Optional Android fingerprint authentication for cold-start unlock when enabled
- Android debug APK build via GitHub Actions
- Android launcher role: remains a normal app-drawer app and can also be selected manually as the Android Home app
- Android launcher icon assets are rasterized directly from `public/tr-accountant-icon.jpg` into regular, round and foreground icon layers
- The same JPEG is used directly for the browser favicon, app splash, header logo and lock screen.
- Android local JSON backups are stored in the app-private `TR BOOK` folder; restore also checks the legacy `TR Personal Accountant` folder


## Web deployment (GitHub Pages)

The Web build is ready to deploy, but GitHub Pages must be enabled once in repository settings:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` or rerun **TR Personal Accountant Web Deploy**.

If you want the workflow to enable Pages automatically, add a repository secret named `PAGES_ENABLEMENT_TOKEN` containing a GitHub token with repository administration and Pages write permissions. The workflow uses it only for Pages setup; it never prints the token. This is optional—manual setup above is sufficient when Pages is already enabled. A private repository still requires a supported paid plan, and the hosted Pages site is public.

This repository is currently public temporarily so GitHub Free can host the Pages build. The published website is public. After the app is fully verified, do not switch this repository to Private until hosting has been moved to a provider/plan that supports the required deployment; GitHub Free requires a public repository for Pages. TR Personal Accountant stores ledger data locally in the browser/device. Google Drive backup is optional and user-authorized; it is not automatic real-time cloud sync.

## Development
```bash
npm ci
npm test
npm run build
npm run dev
```

## Android APK
GitHub Actions runs tests, web build, Capacitor Android generation, debug APK assembly and signature verification. The installable APK is published as the `TR-PersonalAccountant-debug-apk` workflow artifact.

## Storage and security notes
Ledger data is stored locally first. Optional Google Drive backups are AES-GCM encrypted using a separate passphrase before upload. When PIN lock is enabled, the ledger payload is encrypted locally with AES-GCM using a key derived from the PIN (PBKDF2-SHA-256). Proofs are included in the encrypted ledger and backups. Use a strong 6–8 digit PIN and keep backups in a safe place. Forgetting the PIN means the encrypted local data cannot be recovered without a backup. Fingerprint can unlock a cold start when enabled and enrolled; otherwise enter the PIN. The app does not re-lock on minimize, recent apps, or app switching while the process remains active. This version has no cloud sync.


## Feature update

- Profile tab: photo, name, mobile, address, DOB, email.
- Change tab: standard calculator, simple/compound interest, and EMI calculator.
- Chitti: Local and Fixed, Auto/Manual, member serial winner schedule, payments/partial/pending, member statement, and PDF share. Auction/discount formulas are not guessed; taker revised monthly amounts require the agreed rule or a manual amount.
- Profile fields include photo, name, mobile, address, DOB, automatically calculated age, gender and email. Profile and Chitti data are included in local JSON backup and encrypted with ledger data when PIN protection is enabled.
- New local backups are stored in the app-private `TR BOOK/backup.json` path using AES-256-GCM with a user-chosen passphrase (minimum 12 characters), PBKDF2-SHA-256 (310,000 iterations), a random 16-byte salt and 12-byte IV. The passphrase is never stored by the app. Restore uses the same passphrase; legacy v6 backups can still be unlocked with the original registered Gmail, phone and DOB, then migrated to the new passphrase format. Imported plain JSON files are immediately re-encrypted before being stored in the private app folder. JSON files exported for manual transfer may contain plaintext and must be kept secure.
- Google Drive backup/restore uses versioned AES-256-GCM with PBKDF2-SHA-256 (180,000 iterations) and remains compatible with earlier encrypted backups and a user-entered passphrase of at least 12 characters. The passphrase is never saved by the app; keep it safe and use the same passphrase when restoring on another device. Configure the repository variable `VITE_GOOGLE_CLIENT_ID` with a Google OAuth web client ID and authorized origin before Drive connection is available. New loan-proof uploads are capped at 700 KB, matching transaction proofs; validated legacy stored attachments remain readable within the 8 MB compatibility limit.
- Regular App Mode remains the default. Android builds also expose an optional Home / Default Launcher role; the user must still select TR Personal Accountant in Android Settings → Apps → Default apps → Home app.
- The approved TR Personal Accountant icon asset (`tr-book-icon.svg`) is used for the app header, web splash, PWA and Android launcher. The separate `tr-book-portrait.svg` asset is used as the header profile fallback.

GitHub Pages uses `/TR-personalAccountant/` base path at `https://raghavendar1990.github.io/TR-personalAccountant/`. The latest verified Pages workflow must pass before considering the web deployment current.

## Completion checklist (kept in scope)

### Personal ledger
- [x] Telugu and English UI
- [x] Person-wise ledger and local-first storage
- [x] JSON backup and validated restore (including legacy backup formats)
- [x] PDF statement
- [x] WhatsApp sharing and optional email draft
- [x] Loan proof attachment type/size validation and safe preview (700 KB new-upload cap; legacy restore compatible)
- [x] Proof attachments (JPG, PNG, WEBP, PDF; 700 KB cap)
- [x] Profile photo/name/mobile/address/DOB/age/gender/email

### Lock and Android
- [x] PIN-encrypted local ledger (AES-GCM/PBKDF2)
- [x] Fingerprint unlock on cold start when enabled
- [x] No background/app-switch re-lock listener (regression test added)
- [x] Android safe-area CSS and Android packaging
- [x] Local device date for loan entry dates (avoids UTC day drift)
- [x] Regular app and optional Android Home/default-launcher mode
- [ ] Release signing keystore / signed release APK
- [ ] Physical Android install, cold-start, app-switch, PIN and fingerprint testing

### Brand and calculators
- [x] Blue/Cyan brand, TR logo, splash, PWA/Android icon and header portrait
- [x] TR Personal Accountant app label
- [x] Standard calculator
- [x] Simple and compound interest calculators
- [x] EMI calculator
- [x] Verified the new embedded original portrait icon in the latest Android APK and Pages artifact

### Chitti
- [x] Local and Fixed Chitti types
- [x] Auto and Manual modes
- [x] Member names, phones, WhatsApp links and optional photos
- [x] Full-screen Chitti creation flow
- [x] Serial winner/taker schedule
- [x] Separate old obligation, revised post-taking installment, and post-taking remaining balance
- [x] Manual rule input when auction/discount formula is unknown (no formula guessed)
- [x] Member balance sheets/statements and PDF/WhatsApp sharing

### Backup and deployment
- [x] App-private TR BOOK backup folder with AES-256-GCM container, user-selected 12+ character passphrase, and compatible legacy encrypted backup locations
- [x] Encrypted, user-authorized Google Drive backup/restore panel mounted in Settings; access token is session-only and Drive file content is encrypted before upload
- [x] Google OAuth Client ID is injected into the current Pages build
- [ ] Actual Gmail/Drive authorization and Drive upload/restore tested with a real account on Android
- [x] GitHub Pages build/deploy uses `/TR-personalAccountant/` base path
- [x] Latest recorded Pages workflow succeeded
- [ ] Direct live URL/browser verification (network access unavailable in this run)
- [ ] Repository private visibility (currently Public; the available GitHub connection has admin permission but no repository-visibility write action)
- [ ] Confirm private hosting plan/provider before changing visibility; Pages site is public

### Business mode and GST invoice
- [x] TR BUSINESS accounts and customer records
- [x] Company name, GST number, phone, address, optional company logo and optional digital signature
- [x] Item-wise GST rates with intra-state CGST/SGST and inter-state IGST
- [x] A4 GST invoice PDF generation and Android share sheet (including optional Gmail/Email app)
- [x] Additional office phone numbers included in the company profile and A4 invoice header
- [ ] Physical-device validation of invoice rendering/sharing

**Verified build currently available:** Debug APK only; self-signed debug certificate. No release signing, OAuth, or physical-device verification yet.

## Latest verification (2026-12-01 21:13 UTC)

- Android workflow run: `46745787897` — Lint passed; 6 test files / 51 tests passed; high-severity dependency audit passed with 0 vulnerabilities; Web bundle built; Android project generated; APK assembled.
- APK signature verification in the CI log: v1 and v2 schemes both verified; one signer. AAPT confirmed application label `TR Personal Accountant`.
- Android artifact: `15541905061` (`TR-PersonalAccountant-debug-apk`, ZIP 6,508,439 bytes; expires 2026-12-31). APK extracted and ZIP integrity checked in the working container; APK size 7,759,105 bytes. APK SHA-256: `4ea57d90157633ed1e132d862bde2f0ee04892d6dccb76102e12ae9cfdd1bfd2`. This is a debug-signed APK, not a release build.
- Pages workflow run: `46745788009` — build and deploy jobs both succeeded. Web artifact `15540765444`; deployment artifact `15540475831`.
- Pages build contains the `/TR-personalAccountant/` base path, `TR Personal Accountant` label, manifest and icon/portrait assets. Direct live URL fetch was attempted but the network/web reader could not access the URL; do not claim direct browser verification.
- Repository visibility remains Public; the available GitHub connection has no repository-visibility write action. The current Pages build includes `VITE_GOOGLE_CLIENT_ID`, but real Gmail/Drive authorization and physical-device verification remain pending. Release signing is also pending.
- Latest commit: `87c34cb` — proof upload cap aligned to 700 KB. Proof attachment tests confirm exactly 700 KB is accepted and 700 KB + 1 byte rejected.

## Latest verification (2026-12-02 04:55 IST)

- Android workflow run: `46767805802`, source commit `d2b187d950707544f5f1162e8264ea829629ba41`. Dependency audit reported 0 vulnerabilities; static lint passed; Vitest reported 6 test files and 51 tests passed; Vite web bundle and Android project generation succeeded; Gradle reported `BUILD SUCCESSFUL`.
- APK signature verification: v1 and v2 schemes true; v3+ schemes are not enabled for this debug APK. AAPT confirmed `application-label:'TR Personal Accountant'`. Artifact `15549964281` (`TR-PersonalAccountant-debug-apk`) was downloaded and ZIP integrity passed. Extracted APK size: 7,759,104 bytes. APK SHA-256: `4c23aaeb67e7239b4a050f8fe0b0ec3a9352120ead12372161b328a3ac0f1d91`.
- Pages workflow run: `46767805913`; build and deploy jobs both succeeded. Web artifact `15549194282` was produced for GitHub Pages. Direct live URL fetch was attempted from the web reader but the URL was not accessible there; do not treat the Pages deployment job as a successful browser-level fetch.
- Repository visibility remains Public; the available GitHub connection has no repository-visibility write action. The current Pages build includes `VITE_GOOGLE_CLIENT_ID`, but live Google OAuth/Drive authorization is not verified. Release keystore and physical-device testing remain pending.
- Android workflow maintenance: the remaining `actions/upload-artifact@v4` reference was upgraded to `@v6` in commit `60858432fec1b75a34023c9474637d53e55c3715` to avoid the Node 20 deprecation warning.


## Source update (2026-12-02 evening)

- Mounted the existing `DriveBackupPanel` and `UserModePanel` in Settings. Drive connection is restricted to the verified profile Gmail and the `drive.file` scope; tokens remain in component memory only. The current Pages build contains the configured `VITE_GOOGLE_CLIENT_ID`; real Google consent, Drive upload and restore still need a physical-device/account test.
- Replaced new local backup encryption based on Gmail/phone/DOB with a user-selected passphrase, AES-256-GCM and PBKDF2-SHA-256 (310,000 iterations). Old v6 backups retain a legacy unlock path and are migrated after a successful restore. Imported JSON on Android is re-encrypted before it is written to the app-private `TR BOOK` folder.
- Added unit tests for local backup encryption, wrong passphrases, tampering and Settings integration. CI verification for these latest source commits is pending; do not treat them as a released or physically tested APK yet.
- Repository visibility is currently Public. The connected GitHub API confirms admin permission, but this integration exposes no repository-visibility write action. Changing visibility must be done through GitHub Settings after checking the account's Pages-plan compatibility; the published Pages site is public.

## Release APK signing (optional until owner configures a keystore)

The Android workflow always builds and verifies the debug APK. It additionally builds a **signed release APK** only when all four repository Actions secrets are configured:

- `RELEASE_KEYSTORE_BASE64`: base64-encoded Android upload/release keystore (keep the original keystore offline too).
- `RELEASE_KEYSTORE_PASSWORD`
- `RELEASE_KEY_ALIAS`
- `RELEASE_KEY_PASSWORD`

Add them under **Repository Settings → Secrets and variables → Actions → New repository secret**. Do not commit a keystore or passwords. The workflow decodes the keystore only inside the runner, removes the temporary file on exit, runs `assembleRelease`, verifies the APK signature and app label, and uploads a separate `TR-PersonalAccountant-release-apk` artifact. If any secret is missing, the release step safely skips and the existing debug APK workflow remains available. A signed release artifact must not be claimed until that conditional step succeeds.
