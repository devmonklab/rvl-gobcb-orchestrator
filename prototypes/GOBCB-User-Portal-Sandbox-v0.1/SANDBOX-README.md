# GOBCB User Portal — local sandbox v0.1
Original Angular 19 source, routes, templates, styles and assets retained. Sandbox only, not production. Synthetic cricket fixtures, not real schedules.

## Run (Windows PowerShell, Node.js 22)
```
npm install --legacy-peer-deps
npm start -- --host 127.0.0.1 --port 4300
```
Open http://127.0.0.1:4300/en . Login at /en/auth/login with phone 1700000011 (without +880) and password Demo@1234. Promo: CRICKET10. Do not enter real identity or payment information.

## Explore
- Two programs, eight fixtures, four galleries per venue, two blocks per gallery, two rows per block, 24 seats per row. Synthetic venue diagram, not an official stadium plan.
- Event list/details, pricing, original seat-selection flow, holder names, promo, mock immediate payment success, booking history, booking details, invoice/ticket demo PDF, ticket holder update and issue creation/list.
- Three seeded orders: upcoming, historical and paid. New orders and issues persist in browser localStorage. Reset by clearing this site's storage (not other sites).
- Existing UI is preserved; not all UI paths have a mock. Unknown API routes return 501. OneID, OTP, registration, password reset, KYC, real payment, share, live chat, external integrations and actual signed ticket generation are not implemented. PDF is a watermarked-style textual demo, not the original ticket design. No production credentials.
- Payment jumps directly to existing booking details; no gateway UI. Pricing is a simplified simulation, not authoritative backend parity. Only one demo user; no security guarantee. Do not deploy publicly.

## Verification
npm registry DNS resolution failed in the authoring environment. Angular install/build/browser E2E not verified. Original auth source preserved in src/app/sandbox/cognito.original.txt. Changes: app.module.ts, environment files, mock Cognito, mock interceptor, analytics no-op, synthetic SVG. 
