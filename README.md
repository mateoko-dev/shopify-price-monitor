# Competitor Price Monitor for Shopify stores

Every morning this tool collects prices from competitor Shopify stores, stores the full price history in a database, updates a Google Sheet, and sends a Telegram alert when a competitor drops a price.

Demo niche: bicycle stores. Works for any Shopify store with a public catalog.

## What the client gets

- **Google Sheet** updated daily: product, variant, SKU, price, old price (discount), currency, % change, stock, link
- **Telegram alert** when any product gets cheaper by 5% or more
- **Price history** in Supabase (Postgres) for charts and reports
- Runs on GitHub Actions on a schedule: no server to maintain

## How it works

```
GitHub Actions (daily cron)
        │
        ▼
Shopify /products.json  ──►  normalize variants  ──►  Supabase: variants + price_history
                                                     │
                                  compare with last run ──► Telegram alert on drops
                                                     │
                                                     └────► Google Sheet (Apps Script webhook)
```

## Details that usually break price monitors

- **Currency by IP.** Shopify Markets shows prices in the visitor's local currency. The scraper asks the store which currency it is serving (`/cart.js`), stores it with every price, and never compares prices in different currencies.
- **Variants, not products.** Sizes and colors often have different prices; tracking is per variant.
- **Discounts.** `compare_at_price` is kept, so the sheet shows sale vs regular price.
- **Polite crawling.** Public catalog only, no login, pause between requests, page cap.

## Setup

1. `npm install`
2. Supabase: create a project, run `supabase/schema.sql` in the SQL Editor
3. Google Sheet: follow the comments in `apps-script.gs`
4. Telegram: create a bot with @BotFather, get your chat id
5. `cp .env.example .env` and fill it in
6. `npm run check` — verify stores, `npm run dry` — test without writing, `npm run run` — full run
7. GitHub: add the same values as repository secrets; the workflow runs daily at 21:23 UTC (GitHub may delay scheduled runs)

## Stack

Node.js 22 · Supabase (Postgres) · Google Apps Script · Telegram Bot API · GitHub Actions
