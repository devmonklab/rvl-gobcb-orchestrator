# User portal prototype: design (approved 2026-12-14)

## Intent
A runnable prototype in `prototypes/rvl-gobcb-user-portal`, functionally equal to `rvl-gobcb-user-portal/ETP-Web`, that calls no real service. Every action can be played: OTP, payment, tickets and the rest.

## Goals
- Original screens, routes, styles and English/Bangla text.
- Seed data matching `prototypes/rvl-gobcb-admin-portal` (matches, venues, prices, charges, promo codes).
- Register, login, password reset with OTP `123456`; simulated OneID and KYC.
- Mock payment gateway with success, failure and cancel.
- Ticket PDF, all-tickets ZIP and invoice download; admin ticket layouts, scannable QR, DEMO stamp.
- Issues and chat with scripted admin replies.
- State in browser storage, with a reset.

## Non-goals
Live data sync between prototypes, real security, deployment, redesign.

## Approaches
1. **Fresh copy of current source plus a browser-side fake server (chosen).** Follows the admin prototype's pattern; screens stay true to the source.
2. Extend the v0.1 sandbox: its copy may age, its fake server is thin and was never built.
3. Hand-built HTML emulator, like the app prototype: would not be functionally equal to an Angular site without rewriting it.

## Constraints
Only same-origin network access. No production credentials. The real portal and other prototypes are not modified.

## Left to the builder
File layout inside `src/app/sandbox`, wording of demo-only controls.
