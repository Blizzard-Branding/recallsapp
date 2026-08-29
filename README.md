# FDA Recalls Dashboard

A dashboard for browsing and sorting FDA food, drug, and medical device
recalls by state.

## Data source

Rather than scraping the HTML of
[fda.gov/safety/recalls-market-withdrawals-safety-alerts](https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts),
this app pulls the same underlying data from
[openFDA](https://open.fda.gov/apis/) — the FDA's own public, structured,
no-key-required REST API for enforcement reports:

- `https://api.fda.gov/food/enforcement.json`
- `https://api.fda.gov/drug/enforcement.json`
- `https://api.fda.gov/device/enforcement.json`

The server route at `src/app/api/recalls/route.ts` fetches and normalizes
all three categories (see `src/lib/openfda.ts`) and the client dashboard
(`src/components/RecallsDashboard.tsx`) renders, filters, and sorts them.

Note: the `state` field on each recall is the **recalling firm's** state of
record, not necessarily every state a product actually shipped to — check
a recall's distribution pattern for the full picture.

## Features

- Combined feed of Food, Drug, and Device recalls
- Sortable columns (click a header) — Date, Type, Company, **State**,
  Classification
- Filter by state, classification (Class I/II/III), and category
- Free-text search across product, company, and reason
- Responsive: table on desktop, cards on mobile
- Server-side caching (10 minutes) to stay within openFDA's public rate
  limits

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No API key or
environment variables are required for normal usage (openFDA allows a
generous number of unauthenticated requests per IP per day; if you hit
rate limits, you can request a free API key from openFDA and add it as
`&api_key=...` to the request URLs in `src/lib/openfda.ts`).

## Build

```bash
npm run build
npm start
```

The `/api/recalls` route is forced dynamic (`export const dynamic =
"force-dynamic"`) so it always fetches live data on request rather than
being baked into the build output.
