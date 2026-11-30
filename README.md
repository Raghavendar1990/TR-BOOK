# TR BOOK

A mobile-first personal ledger with a Khatabook-inspired flow (original implementation and styling).

## Included
- Person-wise accounts, edit/delete, given/received transactions and balance calculation
- Telugu / English language toggle
- Local-only storage; no cloud sync in this phase
- JSON backup and validated restore, including proof attachments
- Optional transaction proof (JPG, PNG, WEBP or PDF; max 700 KB per attachment)
- PDF statement export/share, WhatsApp summary sharing and optional email draft
- PIN lock using PBKDF2-derived AES-GCM encryption for ledger data
- Optional Android fingerprint authentication for app re-entry while the current session key is available
- Android debug APK build via GitHub Actions


## Web deployment (GitHub Pages)

The Web build is ready to deploy, but GitHub Pages must be enabled once in repository settings:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` or rerun **TR BOOK Web Deploy**.

This repository is private. GitHub Pages for private repositories requires a supported paid GitHub plan (Pro, Team, or Enterprise); on GitHub Free, Pages requires a public repository. Do not make this source repository public merely to enable hosting. The deployed Pages website itself is public by default. TR BOOK stores ledger data locally in the browser/device and does not use cloud sync.

## Development
```bash
npm install
npm test
npm run build
npm run dev
```

## Android APK
GitHub Actions runs tests, web build, Capacitor Android generation, debug APK assembly and signature verification. The installable APK is published as the `TR-BOOK-debug-apk` workflow artifact.

## Storage and security notes
Ledger data is stored locally. When PIN lock is enabled, the ledger payload is encrypted with AES-GCM using a key derived from the PIN (PBKDF2-SHA-256). Proofs are included in the encrypted ledger and backups. Use a strong 6–8 digit PIN and keep backups in a safe place. Forgetting the PIN means the encrypted local data cannot be recovered without a backup. Fingerprint is a convenience unlock after the app is backgrounded during the current session; a cold start requires PIN entry. This version has no cloud sync.
