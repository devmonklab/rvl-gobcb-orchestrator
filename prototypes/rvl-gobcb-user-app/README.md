# GoBCB User App: HTML emulator

A clickable prototype of the user app inside a phone frame. Open `index.html` in Chrome or Edge. No build, server or install.

Screens follow `rvl-gobcb-user-app/lib/presentation` (the Flutter source): layout, colours, spacing, English and Bengali text, validation rules and the price calculation.

## Demo data

| | |
|---|---|
| Phone | `1700000011` |
| Password | `Demo@1234` |
| OTP | `123456` |
| Promo | `BDSLGRY` (15% on the ODI series; runs until 31 Jan 2027, like the portal) |

The panel beside the phone jumps to any screen, toggles user state and fakes server events (ticket generation, admin reply). `index.html?screen=booking` opens a screen directly. Esc or ◁ is Android back. Reloading resets everything.

## Layout

```
css/emulator.css   phone frame and control panel
css/app.css        app theme and components
js/core.js         navigation stack, overlays, shared widgets, validators
js/screens/        one file per feature area
js/seed.js         generated from the admin prototype's seed: programs, events, venues, seats, prices, charges, promos, notices, page images
js/data.js         builds the app's data from seed.js
js/emulator.js     event wiring and control panel
js/strings.js      generated from the app's ARB files
js/svgs.js         generated from the app's SVG assets
tools/export-seed.mjs  regenerates js/seed.js from ../rvl-gobcb-admin-portal (needs its npm install); `node ../refresh-seeds.mjs` refreshes every prototype
tools/sync.py      regenerates svgs.js, strings.js and ticket-art.js, re-copies images (needs pymupdf)
test/smoke.js      node test/smoke.js
```

## Where it differs from the real app

- Programs, events, venues, prices, charges, promo codes and order/ticket numbering come from the admin seed, so all four prototypes agree. Seat picking shows 32 of the level's real seat labels with the admin's sold seats (a generic free grid for levels without seat numbers). Banners, graffiti, sponsors and gallery pages are the live portal's images, read from the user portal prototype's folder (`../rvl-gobcb-user-portal/src/assets/sandbox/live`), so keep the two folders side by side. The demo user's profile, orders, tickets and support issues are the admin seed's records for that account, so the admin portal and user portal show the same ones. The home-page advert is the admin seed's Advertisement image. Past events are not listed.
- Event photos, sponsor and gallery content are stand-ins. The app loads them from the backend.
- Payment is a fake gateway page (the app opens the provider's page in a WebView). Terms and policy pages are placeholders.
- Ticket PDF, all-tickets ZIP and invoice download for real, in the app's order (Share appears after a ticket is downloaded). The ticket uses the artwork in the admin portal's sandbox layouts with a DEMO stamp and a non-scannable code; the invoice layout is our own.
- Chat attachment download, OneID and OTP delivery only show a message.
- Pickers use simple menus and the browser's date input, not Material dialogs.
- Loading shimmers and pull to refresh are left out.
- Screens that have no Dart strings for a label (ticket attribute names, ticker text, gallery titles) use English in both languages.

## Seen in the Flutter source (copied as is, worth fixing there)

- The legal line shows "ICC Anti-Discrimination Code" twice; the first link should likely be the Anti-Racism Code.
- The "Email Verified" screen says the phone number has been verified.
- Dark theme options use the light theme.
