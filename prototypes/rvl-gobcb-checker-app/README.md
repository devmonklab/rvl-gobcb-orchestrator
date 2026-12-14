# GoBCB Checker App: HTML emulator

A clickable prototype of the ticket checker app inside a phone frame. Open `index.html` in Chrome or Edge. No build, server or install.

Screens follow `rvl-gobcb-checker-app/lib/presentation` (the Flutter source): layout, colours, text, validation, the scan rules, sync and every error message. No real API is called: `js/server.js` is the backend inside the page (sign-in, `event-info`, `sync-tickets`, the app-version check), with the same shapes and failure rules.

## Demo data

| | |
|---|---|
| Checker | Karim |
| Phone | `1711010001` |
| Password | `Demo@1234` |

The seed is the one the other prototypes use: `js/seed.js` is generated from the admin portal's sandbox seed (10 checkers, 2 gate assignments, 382 tickets). Karim checks two gates:

- **Fortune Barishal vs Comilla Victorians**, Grand Stand Entry Gate 1, Sylhet. Starts in two days, so it is the ongoing event; 74 tickets.
- **Bangladesh vs Sri Lanka · 1st ODI**, Southern Entry Gate 1, Mirpur, 22 Jan 2027. Upcoming; 246 tickets.

`1711010002` (Rahim Uddin) has no gate, so his event list is empty. `1711010010` (Jahid Hasan) is disabled.

The panel beside the phone signs in as any checker, jumps to any screen and simulates what happens around the app. `index.html?screen=qrPage` opens a screen directly. Esc or ◁ is Android's back button, ○ leaves the app so it starts again. Reloading resets everything.

## What there is to play

- **Splash**: version check. With "New version in store" on, a sheet that nothing dismisses asks for an update.
- **Sign in**: phone formatting (`01711010001` becomes `1711010001`), password rules, show/hide, wrong password, disabled account, offline.
- **Event list**: download (icon, then a green check), "Please download the tickets!", the menu with Checker name, Ticket Validation and Logout, a checker with no event, pull to refresh (wheel down at the top).
- **Scanner**: the camera shows tickets to tap. Valid QR with the ticket details, offline ticket (complimentary, partner) asking for a physical copy, already checked (here or at another device), wrong gate, another event, forged signature, anything that is not a ticket. Manual entry of a ticket id. Sync (icon or the 90-second timer) and the pending count.
- **Ticket checker** on the menu: reads any ticket, whatever its gate or event.
- **Settings**: theme (no visible change, as in the app) and language. Nothing in the app leads there, nor to the unknown route; the panel does.
- **Server simulation**: network off, a new version in the store, admin turns download off, admin takes the checker off the gate (the next sync sends back to the event list), another device checks a ticket, a new ticket is sold (refused as "another event" until the next sync).

## Layout

```
css/emulator.css   phone frame and control panel
css/app.css        app theme and components
js/core.js         navigation stack, overlays, shared widgets, validators
js/screens/        one file per feature area
js/server.js       the backend as a fake: sign-in, event-info, sync-tickets, app version, ticket QR
js/emulator.js     event wiring, control panel, the native camera
js/seed.js         generated from the admin portal's sandbox seed
js/strings.js      generated from the app's ARB files
vendor/            qrcode-generator (MIT) for the ticket QR codes
tools/export-seed.mjs  regenerates seed.js (needs the admin prototype's npm install)
tools/sync.py          regenerates strings.js and re-copies images and sounds
test/smoke.js      node test/smoke.js
```

## Where it differs from the real app

- The camera is simulated: the tiles under the viewfinder are "what the camera sees", each with a real QR code; tapping one is the scan.
- The QR signature is a digest standing in for the issuing CA's signature. The decoder and the certificate check follow the app's (`VdsQRDecoder`, `CertificateRepositoryImpl`), the cryptography is not real.
- Sounds come from the browser with the app's own wav files. There is no haptic feedback.
- The native scanner's flash toggle only brightens the screen.
- Download is on for every checker. The admin seed leaves it off for all of them, which would block the whole journey.
- Inter loads from Google Fonts when online; offline the system font is used.

## Seen in the Flutter source (copied as is, worth fixing there)

- The phone number field never shows an error: its widget asks for the email error.
- The password field shows its error only after it has had focus once.
- A ticket the device does not know is reported as "This QR is for another Event". That includes a ticket sold after the download.
- "Ticket Type" reads "User Sale" for complimentary and partner tickets: the app matches `complimentary` and `partner`, the payload carries the ticket's action (`Generated`, `Partner-sale`).
- "Wrong Gate. Your correct gate is '…'" names the gate on the ticket.
- Manual entry: the keyboard's done key submits even while Submit is disabled, and an unknown id is answered "Invalid Ticket" (with the error sound).
- Scans wait for the 90-second timer or a manual sync; there is no way to clear them (the delete button is commented out).
- The event list's menu opens at a fixed spot (100, 100), not under the icon.
- Offline, the event list shows two toasts and the raw `ClientException: …` replaces "Please check your internet connection".
- With download switched off by the admin, tapping the event asks for a download that is no longer offered.
- Settings is routed at `/setting` but nothing navigates there. The dark theme option changes nothing: the light theme is passed as the dark theme too.
- The Japanese ARB is another app's template ("健康アプリ", driver role, movie genres) and lacks most of the checker's strings, which fall back to English.
