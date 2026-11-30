# TR BOOK

Personal digital khata / ledger app with a mobile-first Khatabook-inspired workflow.

## Current starter features
- Person-wise accounts and balances
- Given / received transactions
- Transaction history
- Telugu / English toggle
- Local browser storage
- JSON backup and restore
- Mobile-first UI

## Run locally
```bash
npm install
npm run dev
```

## Android
The GitHub Actions workflow builds an Android debug APK. It currently generates the Capacitor Android project during CI; native features such as biometric lock and PDF export are planned for later implementation.

## Data
Initial data is stored locally in browser storage. Cloud sync is not included in this phase.
