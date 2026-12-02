# TR ACCOUNTANT — Complete Feature Checklist

This is the approved requirements checklist. Do not remove features or redesign the approved Blue/Cyan UI.

## Ledger & People
- Person-wise accounts/ledger: income, expense, balance, history
- Person list and profiles; profile fields: photo, name, mobile, address, DOB, automatically calculated age, gender, email
- Proof attachments
- PDF statements, WhatsApp share, optional email share

## Backup & Security
- Local Backup / Restore, consistent hidden app-private folder named TR ACCOUNTANT (Android-compliant)
- Google Drive backup/restore with encryption
- PIN + fingerprint security; lock only after fully closed/process restart, not on minimize/app switching/returning while process remains alive

## Calculators
- Standard calculator
- Simple and compound interest calculator
- EMI calculator
- Blue/Cyan styling matching approved UI

## Chitti
- Local Chitti and Fixed Chitti
- Auto and Manual modes
- Chitti value, member count, start date, duration/installments
- Generate member list from member count; select existing TR ACCOUNTANT people or add names and phone numbers
- Member WhatsApp action
- Monthly serial/winner/taker order and dates; Auto assigns sequentially, Manual allows editing/reordering
- Paid, pending, partial, dues, payment history, member balance sheet
- Separate calculations for taker and non-taker obligations/installments
- Track taking date, old obligation, revised post-taking obligation, paid-to-date, remaining balance, future commitment, installments/dates
- Do not invent auction/discount/rule formulas: request required rule inputs and show formula used
- Chitti member PDF balance sheet/statements and share to WhatsApp (or Android share sheet)

## Modes & UI
- Regular App Mode (default)
- Home App / Default Launcher Mode using compliant Android Home APIs and explicit user selection as default launcher; no kiosk/lockdown claims
- Persist selected mode
- Android safe-area/status-bar fixes; navigation is a left-side three-line menu (no bottom tab bar), with separate Accounts, Chitti, Change/Calculator, Profile and Settings pages
- Chitti creation opens as a full-screen page, not a bottom-sheet popup
- Preserve approved Blue/Cyan theme, layout, cards, buttons, fonts, navigation and branding exactly

## Branding & Release
- Latest approved TR ACCOUNTANT logo for Android app icon, launcher icon, splash and web/PWA icon; remove stale icon assets
- GitHub Pages deployment with correct /TR-BOOK/ base path
- Android APK build, tests, lint, dependency/security checks, deployment checks
- Verify the actual APK and artifact download before declaring final

## Completion Gate
- All items implemented and tested
- No feature silently omitted
- Build and deployment pass
- APK artifact exists and is verified
- Final report must distinguish verified results from remaining blockers

## Business features imported from TR ACCOUNTS (feature-only; apps remain separate)
- Keep TR ACCOUNTS as a separate app; bring only its Business features into TR BOOK.
- Do not merge the apps, reuse TR ACCOUNTS app identity, or replace TR ACCOUNTANT features.
- Keep the existing Change App list and behavior unchanged; do not place Business features inside Change App.
- Add Personal / Business mode switching in Profile, protected by the user's PIN; retain the current mode after restart.
- Support multiple independent businesses and a Business Manage page listing each business.
- Each business profile: business type, business name, company logo, optional GSTIN, office phone numbers, address, optional digital signature.
- Business Mode shows business names and business-specific accounts instead of the Personal people list; keep each business's records separate.
- Create A4 invoice PDFs with the approved TR logo, business details, customer/item details, item-wise GST, totals and optional digital signature.
- GST rate can be selected per invoice item; include the previously requested 10%, 15% and 18% rates and allow the supported rate list to be maintained without changing the existing visual theme.
- Keep existing Personal ledger, Chitti, loans, calculators, backup and security behavior intact when adding Business features.
