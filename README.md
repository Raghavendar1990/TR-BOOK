# TR BOOK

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


## Web deployment (GitHub Pages)

The Web build is ready to deploy, but GitHub Pages must be enabled once in repository settings:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` or rerun **TR BOOK Web Deploy**.

If you want the workflow to enable Pages automatically, add a repository secret named `PAGES_ENABLEMENT_TOKEN` containing a GitHub token with repository administration and Pages write permissions. The workflow uses it only for Pages setup; it never prints the token. This is optional—manual setup above is sufficient when Pages is already enabled. A private repository still requires a supported paid plan, and the hosted Pages site is public.

This repository is currently public temporarily so GitHub Free can host the Pages build. The published website is public. After the app is fully verified, do not switch this repository to Private until hosting has been moved to a provider/plan that supports the required deployment; GitHub Free requires a public repository for Pages. TR BOOK stores ledger data locally in the browser/device. Google Drive backup is optional and user-authorized; it is not automatic real-time cloud sync.

## Development
```bash
npm ci
npm test
npm run build
npm run dev
```

## Android APK
GitHub Actions runs tests, web build, Capacitor Android generation, debug APK assembly and signature verification. The installable APK is published as the `TR-BOOK-debug-apk` workflow artifact.

## Storage and security notes
Ledger data is stored locally first. Optional Google Drive backups are AES-GCM encrypted using a separate passphrase before upload. When PIN lock is enabled, the ledger payload is encrypted locally with AES-GCM using a key derived from the PIN (PBKDF2-SHA-256). Proofs are included in the encrypted ledger and backups. Use a strong 6–8 digit PIN and keep backups in a safe place. Forgetting the PIN means the encrypted local data cannot be recovered without a backup. Fingerprint can unlock a cold start when enabled and enrolled; otherwise enter the PIN. The app does not re-lock on minimize, recent apps, or app switching while the process remains active. This version has no cloud sync.


## Feature update

- Profile tab: photo, name, mobile, address, DOB, email.
- Change tab: standard calculator, simple/compound interest, and EMI calculator.
- Chitti: Local and Fixed, Auto/Manual, member serial winner schedule, payments/partial/pending, member statement, and PDF share. Auction/discount formulas are not guessed; taker revised monthly amounts require the agreed rule or a manual amount.
- Profile fields include photo, name, mobile, address, DOB, automatically calculated age, gender and email. Profile and Chitti data are included in local JSON backup and encrypted with ledger data when PIN protection is enabled.
- Local backup is stored in the app-private `TR BOOK` directory. Exported JSON is plaintext and must be kept safe.
- Google Drive backup/restore uses versioned AES-256-GCM with PBKDF2-SHA-256 (180,000 iterations) and remains compatible with earlier encrypted backups and a user-entered passphrase of at least 12 characters. The passphrase is never saved by the app; keep it safe and use the same passphrase when restoring on another device. Configure the repository variable `VITE_GOOGLE_CLIENT_ID` with a Google OAuth web client ID and authorized origin before Drive connection is available. New loan-proof uploads are capped at 700 KB, matching transaction proofs; validated legacy stored attachments remain readable within the 8 MB compatibility limit.
- Regular App and Home App modes are included; Home App is a compliant Android default-launcher option, not kiosk mode.
- The approved TR BOOK icon asset (`tr-book-icon.svg`) is used for the app header, web splash, PWA and Android launcher. The separate `tr-book-portrait.svg` asset is used as the header profile fallback.

GitHub Pages uses `/TR-BOOK/` base path at `https://raghavendar1990.github.io/TR-BOOK/`. The latest verified Pages workflow must pass before considering the web deployment current.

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
- [x] TR ACCOUNTANT app label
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
- [x] App-private TR BOOK backup folder; Restore also checks legacy TR ACCOUNTANT folder
- [x] Encrypted, user-authorized Google Drive backup/restore
- [ ] Google OAuth Client ID configured and actual Gmail/Drive authorization tested
- [x] GitHub Pages build/deploy uses `/TR-BOOK/` base path
- [x] Latest recorded Pages workflow succeeded
- [ ] Direct live URL/browser verification (network access unavailable in this run)
- [ ] Repository private visibility (currently Public; GitHub connector does not expose repository-visibility mutation)
- [ ] Confirm private hosting plan/provider before changing visibility; Pages site is public

Business-mode/invoice requirements remain a separate TR ACCOUNTS APP scope and are not merged into TR BOOK.

**Verified build currently available:** Debug APK only; self-signed debug certificate. No release signing, OAuth, or physical-device verification yet.

## Latest verification (2026-12-01 19:38 UTC)

- Android workflow run: `46727980525` — lint succeeded, unit tests passed (6 test files / 51 tests), web build succeeded, Android project generated, APK assembled, `apksigner verify --verbose` succeeded, and AAPT verified the app label `TR ACCOUNTANT`.
- Android artifact: `15531751129` (`TR-BOOK-debug-apk`, ZIP size 6,508,428 bytes). APK extracted and inspected in this environment; actual APK size 7,759,070 bytes. APK SHA-256: `f233bafe1c6957866d2ed0b5aa68548c26267bc67a4a2300b6e0b2f5a7962eb8`. Artifact ZIP SHA-256: `f9436f4f014d2a5e78553487c6055d080dc42513882f02c71da6290105d7a20e`.
- Dependency audit enforced at high severity passed; audit artifact `15532930596` available.
- Pages workflow run: `46727980381` — build and deploy jobs both succeeded. Web artifact `15533140556`; deployment artifact `15530018507`.
- Pages base path `/TR-BOOK/`, app name, manifest, logo and portrait assets are present in the successful build artifact.
- Direct live URL/browser verification was attempted again but the web/network fetch could not access `https://raghavendar1990.github.io/TR-BOOK/`. Do not claim a direct browser check.
- Repository visibility remains Public. Google OAuth variable `VITE_GOOGLE_CLIENT_ID` is not configured, so real Gmail/Drive authorization remains untested. Release signing and physical-device verification are still pending.
- Downloaded the latest APK artifact ZIP and verified it is an APK file. Workflow log confirms signature verification and app-label check. It is a debug-signed build, not a release-signed APK.
