# TR ACCOUNTANT — Authoritative Feature Checklist

This checklist follows the user's latest explicit requirements. Preserve the approved Blue/Cyan visual design, existing layout, logo, fonts, cards, buttons and navigation. Do not silently remove an option or redesign the app.

## Personal ledger and profile
- Telugu and English UI with instant language switching and persistence across restarts.
- Person-wise accounts with local storage, income, expenses, balance, opening balance, history and person list.
- Add, edit, rename and delete people; profile list shows name and photo only, with details on selection.
- Profile photo upload/crop, name, mobile, address, DOB, auto-calculated age, gender and Gmail.
- Optional proof attachments (JPG, PNG, WEBP, PDF; 700 KB limit).
- Bank-statement-style PDF with From Date, To Date, Opening Balance and transactions.
- WhatsApp sharing and optional email sharing through the Android share/email flow.

## Backup and security
- JSON backup and restore, including file-picker restore.
- Hidden app-private Android folder named `TR BOOK`; use the same folder consistently for save and restore.
- Encrypted local backup; keep legacy restore compatibility where possible.
- User-authorized Google Drive backup and restore using the least-privilege Drive file scope.
- Encrypt Drive backup contents with AES-256-GCM and PBKDF2; require a user passphrase of at least 12 characters and never store that passphrase or access token in app storage.
- PIN and fingerprint lock; prompt on a cold app launch after full close/process restart only. Do not lock on app switching, minimize, screen navigation or returning while the process remains alive.
- Keep encrypted local ledger data protected when PIN lock is enabled.

## Calculators and loans
- Standard calculator.
- Simple-interest calculator.
- Compound-interest calculator.
- EMI calculator.
- Loan/interest accounts with schedules, payments, balances, statements and sharing.
- GST calculator.

## Local and Fixed Chitti
- Both Local Chitti and Fixed Chitti.
- Auto and Manual modes; Manual allows editing/reordering.
- Chitti value, member count, start date, duration and installments.
- Generate member slots from member count; select existing people or add member names and phone numbers.
- Member phone and WhatsApp actions.
- Monthly serial/taker schedule with expected dates; Auto assigns sequentially and Manual can reorder.
- Record taker and non-taker obligations separately.
- Record taking date, previous obligation, revised post-taking obligation, paid-to-date, remaining balance, future commitment, installment amounts and dates.
- Paid, pending, partial, dues and payment history.
- Member balance sheets and statements, PDF export and WhatsApp/Android share.
- Never invent auction, discount or post-taking formulas; request required rule inputs and show the formula used.

## App modes and Android behavior
- Regular App Mode.
- Home / Default Launcher Mode; Android manifest exposes the Home role and the app explains how to select it in Android Default Apps settings.
- Persist the selected mode preference.
- Android safe-area/status-bar handling.
- Left-side three-line navigation menu; no bottom tab bar.
- Separate Accounts, Chitti, Change/Calculator, Loans, Profile and Settings pages.
- Chitti creation opens as a full-screen page, not a bottom-sheet popup.

## Branding and deployment
- Approved TR ACCOUNTANT Blue/Cyan branding.
- Approved portrait/logo used consistently for Android launcher icon, splash, web/PWA icon and in-app header/profile fallback.
- Do not replace the user's chosen image or change branding without permission.
- GitHub Pages deployment under the exact `/TR-BOOK/` base path.
- Android APK packaging; verify APK package metadata, signature, artifact contents, SHA-256 and actual download link.
- Run lint, unit tests, dependency/security checks, web build, Android build and deployment checks.

## Business features imported from TR ACCOUNTS (separate app identity)
- Keep TR ACCOUNTS separate; bring only its Business features into TR ACCOUNTANT.
- Keep the existing Change App list and behavior unchanged; Business must not be placed inside Change App.
- Personal / Business mode switch in Profile, protected by PIN, retaining the chosen mode after restart.
- Multiple independent businesses and a Business Manage page.
- Business profile: business type, name, company logo, optional GSTIN, office phone numbers, address and optional digital signature.
- Business Mode shows business names and business-specific records, separate from Personal people and ledgers.
- A4 invoice PDF with approved TR logo, business details, customer/item details, item-wise GST, totals and optional digital signature.
- Per-item GST rate selection including 10%, 15% and 18%, with a maintainable supported rate list.
- Keep Personal ledger, Chitti, loans, calculators, backup and security intact when adding Business features.

## Completion gate
- Do not call a feature complete based on source text alone; test its actual behavior.
- Distinguish source-level checks, automated tests, Android build checks and real-device checks.
- All requested options remain represented in this checklist.
- Do not report final completion until all items are implemented and verified; list remaining blockers explicitly.
