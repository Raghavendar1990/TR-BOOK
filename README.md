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
- Google Drive backup/restore uses versioned AES-256-GCM with PBKDF2-SHA-256 (180,000 iterations) and remains compatible with earlier encrypted backups and a user-entered passphrase of at least 12 characters. The passphrase is never saved by the app; keep it safe and use the same passphrase when restoring on another device. Configure the repository variable `VITE_GOOGLE_CLIENT_ID` with a Google OAuth web client ID and authorized origin before Drive connection is available.
- Regular App and Home App modes are included; Home App is a compliant Android default-launcher option, not kiosk mode.
- The approved TR BOOK icon asset (`tr-book-icon.svg`) is used for the app header, web splash, PWA and Android launcher. The separate `tr-book-portrait.svg` asset is used as the header profile fallback.

GitHub Pages uses `/TR-BOOK/` base path at `https://raghavendar1990.github.io/TR-BOOK/`. The latest verified Pages workflow must pass before considering the web deployment current.
