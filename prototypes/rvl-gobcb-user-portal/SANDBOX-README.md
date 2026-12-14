# User portal prototype

A copy of `rvl-gobcb-user-portal/ETP-Web` that runs entirely in the browser. No API, Cognito, SignalR, OneID or payment gateway is called. Data is kept in `localStorage`.

Design: `docs/superpowers/specs/2026-12-14-user-portal-prototype-design.md` (repo root).

## Run

```sh
npm install --legacy-peer-deps
npm start                                # http://localhost:4200
node sandbox-tools/selfcheck.mjs         # checks the fake server
node sandbox-tools/export-seed.mjs       # re-copy data from ../rvl-gobcb-admin-portal
node sandbox-tools/fetch-live-assets.mjs # re-copy page content from the live portal, then run export-seed
```

## Demo values

| What | Value |
|------|-------|
| Phone / password | `1700000011` / `Demo@1234` |
| Every OTP (sign-up, reset, payment) | `123456` |
| Promo codes | listed in the **Demo** button (bottom left) |

The **Demo** button also sets match availability, chooses whether tickets are issued right after payment, resolves support issues and resets the data.

## What is fake

All of it lives in `src/app/sandbox/` and `public/sandbox-*.html`, plus replaced `cognito`, `signalr-chat` and `analytics` services.

- After a successful mock payment, tickets generate on their own in a few seconds (the portal has no "request tickets" button). The `Paid` order in the seeded history stays `Paid`.
- Ticket, ZIP and invoice downloads are built in the browser, stamped DEMO.
- OneID accounts only: a "Sync Status" column appears, and new tickets are marked Synced when they generate, as the backend does. No failed sync is simulated.
- Support chat replies are scripted. Attachments over 1 MB keep their name but not their content.

## Where the content comes from

- Matches, venues, prices, promo codes and notices: the admin prototype.
- Banners, sponsors, graffiti, gallery, FAQ, terms and privacy: a copy of the public content on https://www.gobcbticket.com.bd (in `src/assets/sandbox/live/`). The venue maps, icons and translations already match the live site.
- Team logos other than Bangladesh are placeholders; the live site listed no events to copy them from.

## Limits

- Match data is a copy of the admin prototype's seed, not shared with it. Changes there need a re-export; changes made in one app never appear in the other.
- The ticket selling window is ignored, and admin levels with a zero price are not sold.
- The portal has no KYC screen, so there is none here; profile completion (NID or passport) is the closest step.
- Google Fonts still load from the internet, and the Share button opens WhatsApp as in the real portal.
