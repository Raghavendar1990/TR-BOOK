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

## Chitti plan selection (superseded by the four-plan redesign above)
- The only Chitti plan choices exposed in the app are Auto Chitti, Fixed Chitti, Manual Chitti and Local Chitti.
- Do not show Auto/Manual as a separate secondary mode selector alongside Local/Fixed. Each of the four choices opens its own corresponding plan setup and calculation flow.
- Manual Chitti permits user-defined installment schedule and editable/reorderable entries where applicable.
- Chitti value, member count, start date, duration and installments.
- Generate member slots from member count; select existing people or add member names and phone numbers.
- Member phone and WhatsApp actions.
- Monthly serial/taker schedule with expected dates; Auto assigns sequentially and Manual can reorder.
- Record taker and non-taker obligations separately.
- Record taking date, previous obligation, revised post-taking obligation, paid-to-date, remaining balance, future commitment, installment amounts and dates.
- Paid, pending, partial, dues and payment history.
- Member balance sheets and statements, PDF export and WhatsApp/Android share.
- Never invent auction, discount or post-taking formulas; request required rule inputs and show the formula used.

## Temporary Chitti comparison requirement (user-approved)
- Keep the existing Chitti experience visible as **Plan 1** without changing its calculations, UI, member records or payment history.
- Add **Plan 2** as a separate experimental implementation with the four plan types: Auto Chitti, Fixed Chitti, Manual Chitti and Local Chitti.
- Keep Plan 2 trial data isolated from Plan 1 legacy records; do not silently migrate, overwrite or delete Plan 1 data.
- Let the user switch between Plan 1 and Plan 2 to compare them. Keep both until the user has tested them and explicitly chooses which one to retain; never delete either automatically.
- Verify the Plan 1/Plan 2 selector on the live mobile web app and Android APK, including persistence, language switching and no data crossover.

## Approved Chitti redesign — four plan types and common management flow
- Rebuild the Chitti module screens and navigation around the approved common management design while preserving the approved app-wide Blue/Cyan branding and existing app shell.
- Keep exactly four selectable Chitti plan types in the app: Auto Chitti, Fixed Chitti, Manual Chitti and Local Chitti. These are four separate plan choices, not a combination of two types and two calculation modes. Do not expose legacy/extra Chitti plan choices. Each plan must have its own appropriate calculation rules while sharing the approved common management screens.
- Chitti dashboard: active plans, current installment/month, member count, total chit value, amount due to collect, collected amount, pending amount, current taker and taking status.
- Chitti list and creation: plan name, Chitti type, Auto/Manual mode, value, member count default 0, start date, duration, member slots generated from entered count, member names, phone/contact selection and WhatsApp action.
- Member profile: photo, name, phone, Taking/Non-Taking status, total obligation, paid amount, outstanding amount, taking month/date and full statement.
- Payment entry: installment/month, due amount, paid amount, date, payment mode, optional note/proof, and Paid / Not Paid / Partial status. Not Paid records zero paid; Partial requires an amount below the due; Paid must satisfy the plan's entered rule.
- Before Pay: preserve each pre-taking installment, amount due, actual amount paid, date, status and balance.
- Taking entry: member, serial/month, date, gross amount paid out, optional auction/discount fields only when configured, and Pending / Given status. Enforce at most one Taking per member per Chitti cycle.
- After Pay: capture the member's post-taking rule explicitly (revised installment, additional amount/profit/interest if applicable, number of remaining installments, dates and total obligation). Never invent a formula; show the entered rule and calculated balance.
- Keep Before Pay and After Pay ledgers separate while combining them in the member's complete statement.
- Member statement: chronological installment history, due, paid, partial, pending, before-taking and after-taking totals, taking details, remaining balance, PDF, WhatsApp/Android share and optional email.
- Chitti summary: expected collection, actual collection, unpaid/partial members, payout due, plan obligations and balances.
- Keep an auditable payment/taking edit history. Soft-delete Chitti/member records through recycle bin where supported; do not permanently delete transaction history as a side effect of editing the redesign.
- Preserve existing Chitti records during migration. Do not wipe member names, payments, taking records or historical statements. Back up first and provide a tested migration/restore path.
- Test all four types, Auto and Manual behavior, zero-member creation, serial taking restrictions, Before Pay / After Pay rules, Paid / Not Paid / Partial validation, member statements, PDF/share and migration of existing Chitti data.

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
