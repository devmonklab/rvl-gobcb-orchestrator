# GOBCB Admin Portal — local sandbox (partial implementation)
Original Angular 18 source, original templates/styles/assets/routes. No redesigned screens.

## Windows quick start
Install Node.js 22 (with npm). Extract this ZIP to a separate folder. Run in PowerShell:
```
npm install --legacy-peer-deps
npm start -- --host 127.0.0.1 --port 4200
```
Open http://127.0.0.1:4200/auth/login. Do not deploy to production.

Demo phone (enter 10 digits, without +880), role:
- 1700000001 admin
- 1700000002 event_manager
- 1700000003 ticket_manager
- 1700000004 ticket_operator
- 1700000005 customer_support
Password: Demo@1234. OTP: 123456. No SMS is sent.

## Implemented source-level mock coverage (not runtime verified)
- Local session and role claims; existing role menus and program selector.
- Program list/details/create/update/delete; browser localStorage persistence.
- Venue list/details/create/update (basic fields only).
- Empty event list and zero-value dashboard data with chart structures.
- Unknown endpoints return HTTP 501 rather than fabricated success.
- Original templates preserved; complex workflows remain incomplete.

Reset: in browser DevTools Console on the local origin, run:
```
['gobcb-sandbox-data-v1','gobcb-session','globalProgramId','lastKnownUserRole'].forEach(k=>localStorage.removeItem(k)); location.reload();
```

## Limitations
The supplied environment files were empty; replaced with local config. npm registry DNS unavailable in build environment; dependencies could not be installed, so compilation, browser rendering, exact visual parity and E2E behavior remain unverified. Seed values are fictional, not production data. Program venue association, detailed venue layout, event creation/publishing, ticket generation/download, reporting, reconciliation, media and external integrations are not implemented in the mock. Role menu filtering is preserved, not a security enforcement guarantee. No production credentials should be entered. CSP restricts network connections to same origin; original external font/style URLs remain. This is not a fully functional replica yet.
