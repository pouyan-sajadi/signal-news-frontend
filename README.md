# HeySignal

HeySignal is a daily briefing on the business of tech with an interactive dashboard and on-demand research reports. The frontend uses React, TypeScript, Vite, React Router, and Tailwind CSS. It connects to a FastAPI backend and uses Supabase for authentication.

[Open HeySignal](https://www.heysignal.app/)

The [Pulse fetcher](https://github.com/pouyan-sajadi/tech_pulse_fetcher) writes daily snapshots to Supabase. The [FastAPI backend](https://github.com/pouyan-sajadi/signal-news-backend) serves the latest snapshot and runs Create a report jobs on demand.

## Today’s story

The home page opens with a short introduction and a daily market deep dive when one is available. **The story** gives the sequence of events, **Who’s affected** explains the business impact, and **What to watch** covers the next 12 months, the next two to three years, and a development that could change the outlook.

The [market story component](client/src/components/dashboard/MarketDeepDiveCard.tsx) turns source IDs into numbered links beside the claims they support. The [brief schema](client/src/types/marketDeepDive.ts) validates the optional story and cleans up citation markers in older snapshots. The dashboard remains available when a story is missing or invalid.

## Tech dashboard

| Panel | What you can explore |
| --- | --- |
| GitHub Trending | A donut showing the language breakdown of trending repositories or stars earned today. Select a slice or its legend entry to see repository links and short descriptions. |
| Product Hunt | The day’s top three official ranks when leaderboard data is available, plus a treemap sized by the number of products in each category. Select a category to see launch links and short descriptions. A product can appear in two categories. |
| Prediction markets | Polymarket movers from PredictionScan, plotted by market-implied probability and 24-hour USD trading volume. Select a market to see its outcome, 24-hour probability change, and source link. Category filters keep the plot on the same scale. Older Manifold snapshots still display with their original units. |
| Headlines | Expand headlines to read summaries and open the original reporting. |
| Markets & economy | One list of index levels, sector ETF prices and dated US economic readings with trends and changes. |

Production builds load a single daily snapshot from `GET /api/tech-pulse/latest`. The [dashboard adapter](client/src/api/dashboard.ts) validates each feed, allowing independent sections to display when optional data is unavailable. It uses native JSON parsing for probability and volume. Report requests use the shared parser that preserves large IDs.

The [market overview](client/src/components/dashboard/MarketMap.tsx) shows the S&P 500, Nasdaq-100 and Dow Jones Industrial Average in points. It highlights the highest and lowest sector ETF returns when all eleven are available for the same session. Select **All 11 sectors** for the full list. Select a row for its comparison and source.

[Browser requests](client/src/hooks/useMarketQuotes.ts) use the public [Pricify](https://pricify.in/) quote and chart endpoints with visible attribution, no credentials and no SerpApi requests. This is a third-party feed with variable delays and no guaranteed API contract. The browser refreshes every five minutes while visible. **Since open** uses the session opening price because the feed's undated previous close can skip a session. **1W** and **1M** use the last available close on or before the calendar boundary, up to four days earlier. Missing comparisons show a dash.

The [daily collector](https://github.com/pouyan-sajadi/tech_pulse_fetcher) supplies dated government figures in `market_map.macro`. Their changes always compare releases. Inflation and unemployment use percentage points, and the Treasury yield uses basis points. Up to twelve reported values form each trend. Older snapshots still display the readings without charts.

The Vite development server labels the dashboard as a preview and combines a [November 18, 2026 snapshot](client/src/data/pulse-fixture-2026-11-18.json) with [Product Hunt ranks](client/src/data/product-hunt-leaderboard-fixture-2026-11-18.json), [report topic themes](client/src/data/report-topic-themes-fixture-2026-11-18.json) and a [December 23 macro fixture](client/src/data/market-map-fixture-2026-12-23.json). Market quotes update in development as well as production. The build served by `npm run preview` uses the API configured at build time.

## Create a report

Enter a topic or pick a **Trending topics** suggestion to fill the input. The [topic selector](client/src/lib/reportTopics.ts) shows up to three suggestions from the daily snapshot, with Today’s story first when available and distinct themes supported by at least two articles. Edit the topic or choose the focus, depth, and tone before submitting.

The [report client](client/src/api/reports.ts) starts a job with `POST /process_news` and checks `GET /report-jobs/{job_id}` for progress and results. The [home page](client/src/pages/HomePage.tsx) opens the finished report at `/report/:id`. The backend job keeps running when you switch tabs or choose **Stop waiting**. The browser can resume checking after a brief connection loss or a reload in the same tab. The report page renders Markdown with linked citations.

Signed-in users authenticate with Google through Supabase. The [history client](client/src/api/history.ts) saves their reports through the backend. Guests can generate reports and reopen them from history in the same browser session.

Use **Share report** and **Create share link** to publish a read-only, unlisted copy. Anyone with the new `/s/:id` link can open it without signing in. The dialog supports copying the link, opening the LinkedIn share composer, and turning the link off. Turn off the link before removing a report from history or closing its guest session if you want to revoke access. Older guest reports need to be generated again to enable sharing.

## Run locally

Install Node.js and npm, then run these commands from the repository root.

```sh
cd client
npm install
```

Create `client/.env` with the following values. Use your Supabase project URL and its public anon key.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_BACKEND_URL=http://127.0.0.1:8000
```

`VITE_API_BASE_URL` is the base for relative requests such as the live dashboard endpoint. `VITE_BACKEND_URL` is used to create reports, check progress, and load or save history. Set both to your [backend](https://github.com/pouyan-sajadi/signal-news-backend) when running the full flow. The local dashboard fixtures work without a running FastAPI server. To test Google sign-in, configure Google in Supabase and allow the local frontend origin as a redirect URL.

```sh
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Run `npm run build` to write the production bundle to `client/dist`, then `npm run preview` to serve that bundle locally.

After dashboard or report changes, use the development preview to check the sections with fixture data and run a production build. To exercise report creation and history, start the configured backend and check a report as a guest and as a signed-in user.

## Routes and deployment

| Route | Destination |
| --- | --- |
| `/` | Home and daily briefing |
| `/#market-story` | Today’s story |
| `/#dashboard-section` | Tech dashboard |
| `/#top-search-section` | Create a report |
| `/report/:id` | Report by job ID |
| `/s/:id` | Unlisted shared copy with a social link preview |
| `/about`, `/privacy-policy`, `/terms-of-service` | Site information and policies |

Vercel deploys the frontend from `main`. [Vercel rewrites](client/vercel.json) let React Router handle direct links. The [blue H SVG](client/public/favicon.svg) is shared by the header and the browser tab.

Deploy the shared reports database migration and backend routes before the frontend. Vercel forwards sharing requests and public shared pages to Render so social crawlers receive preview metadata in the HTML. Vite dev proxies these paths to the local backend on port 8000.
