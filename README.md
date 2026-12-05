# Trade Check

A PWA for tracking crypto trades held in Exodus. Everything is valued in USDT using the average-cost method.

- **Portfolio**: balance, realized and unrealized P&L, allocation, live prices (Binance, every 30s)
- **Coin chart**: daily/weekly candles, buy/sell markers and a TradingView-style long-position drawing
  (green zone from entry to take-profit, light red zone from entry down to stop-loss)
- **History**: every trade with realized P&L per sell, CSV export
- Installable on phone and desktop, and shows your last synced data when offline

## Setup

1. **Supabase** (free): create a project at supabase.com.
   - SQL Editor → New query → paste `supabase/schema.sql` → Run.
   - Project Settings → API Keys: copy the **Publishable key** (never the secret key). The URL is `https://<project-ref>.supabase.co`.
2. `cp .env.example .env` and fill in the two values.
3. `npm install` then `npm run dev` and open http://localhost:5173.
4. Create your account in the app. Then, because the app is only for you:
   - Supabase → Authentication → Sign In / Providers → turn off **Allow new users to sign up**.
   - Set `VITE_ALLOW_SIGNUP=false` in `.env` (and on Vercel) to hide the sign-up link.

## Deploy (Vercel, free)

Push to GitHub, import the repo at vercel.com, add the `VITE_*` variables, and deploy.
Open the URL on your phone and choose "Add to Home Screen" / "Install app".

In Supabase → Authentication → URL Configuration, set the Site URL to your Vercel URL so confirmation emails link back correctly.

## How P&L is calculated

- Buy: cost basis += amount × price + fee; average cost = cost basis ÷ amount held
- Sell: realized += amount × (sell price − average cost) − fee; average cost stays the same
- Unrealized = (live price − average cost) × amount held
- Selling everything closes the position, and the next buy starts a new one (and a new chart drawing).

Take-profit and stop-loss default to +10% / −5% of your average entry until you set them on the coin page.

## Scripts

`npm run dev` · `npm run build` · `npm test` (P&L engine tests)
