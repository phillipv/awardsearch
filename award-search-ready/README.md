# Award & Fare Search (Next.js)

This is a ready-to-deploy Next.js (App Router) project that lets you search:
- **Awards (points)** via Seats.aero Partner API
- **Cash fares** via Amadeus Flight Offers Search

It also works in **Demo mode** without any API keys.

## Quick Start (Vercel – easiest)
1. Create a new project on https://vercel.com and import this repo (or upload the ZIP).
2. In **Project Settings → Environment Variables**, add:
   - `SEATS_AERO_API_KEY` = your Seats.aero partner key (optional for awards)
   - `AMADEUS_API_KEY` = your Amadeus key (optional for cash)
   - `AMADEUS_API_SECRET` = your Amadeus secret
   - `AMADEUS_BASE_URL` = `https://test.api.amadeus.com` (default)
3. Deploy. Open the URL Vercel gives you.
4. In the app header, flip **Demo data ↔ API mode** when your keys are set.
5. Choose **Search type**: Awards or Cash, then click **Search**.

## Local Dev
```bash
npm install
npm run dev
```

Then open http://localhost:3000

## Notes
- Without API keys, the backend falls back to realistic demo results.
- Awards via Seats.aero Cached Search require Partner key; Live Search generally needs a commercial agreement.
- Cash fares via Amadeus use OAuth2 client credentials and the test environment by default.
