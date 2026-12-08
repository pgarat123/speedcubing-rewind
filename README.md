# Speedcubing Rewind

Your year in speedcubing, as a story you can share. Sign in with your WCA account, or just enter your WCA ID, to replay your competitions and the PRs you broke, drop your csTimer export to see how you practiced, and get insights that cross both (home average vs competition average, prep before a PR...).

Status: v1.3, December 2026.

Share a story with a link: `speedcubing-rewind.vercel.app/<WCA ID>` opens the WCA story of that competitor (public data only, no sign-in). The recap can be exported as a 9:16 story or a 1:1 square.

The story is a Rubik's Cube scrambled with the 2.51 world record scramble: each chapter is a face, each card a sticker, and the camera dives into a sticker to open its card.

## Privacy

- Your timer exports are parsed in your browser and never uploaded.
- A WCA ID is enough: all competition data comes from the public WCA API. The optional WCA sign-in only asks for the `public` scope. The access token lives in `sessionStorage` and is gone when you close the tab.
- The only server code is `api/wca/token.ts`, which exchanges the OAuth code for a token (the WCA token endpoint has no CORS). It stores nothing.
- Fonts are self-hosted: no request to Google or any tracker. The only third parties called from your browser are the WCA API and, if you type a city, the Open-Meteo geocoding API.

## Stack

Vite, React, TypeScript, Tailwind CSS, i18next (EN/FR), Vitest. Hosted on Vercel.

```
src/lib/timer/   csTimer parser, common solve format, session classification
src/lib/stats/   practice stats, averages (WCA trimming), home vs competition
src/lib/wca/     WCA API client, OAuth PKCE, season (PRs, travel, highlight)
api/wca/         serverless token exchange
tests/           Vitest, with a small synthetic csTimer fixture
```

## Development

```bash
npm install
cp .env.example .env.local   # fill in your WCA OAuth app credentials
npm run dev
npm test
```

To check the stats against your own export without committing it:

```bash
CSTIMER_EXPORT=~/Downloads/cstimer_xxx.txt npx vitest run real-export --silent=false
```

## Deployment (Vercel)

`vercel.json` sets the build, the SPA rewrite, a strict Content-Security-Policy and cache headers. Steps, once:

1. **Vercel**: *Add New Project*, import this GitHub repository. The framework (Vite) and build settings come from `vercel.json`.
2. **Environment variables** (Project Settings, Environment Variables, for *Production*):
   | Name | Value |
   | --- | --- |
   | `VITE_WCA_CLIENT_ID` | the OAuth app's client ID |
   | `WCA_CLIENT_ID` | the same client ID (read by the serverless function) |
   | `WCA_CLIENT_SECRET` | the OAuth app's secret |
   | `WCA_REDIRECT_URIS` | `https://<your-domain>/callback` (comma-separated if several) |

   `VITE_*` variables are baked in at build time: redeploy after changing one.
3. **WCA OAuth app** (worldcubeassociation.org, *OAuth applications*): add `https://<your-domain>/callback` to the redirect URIs, keep scope `public`.
4. **Deploy**, then check on a real phone: WCA sign-in, WCA ID only, a timer import, the story, saving a card and the share sheet.

### Nightly data

`.github/workflows/data.yml` runs `scripts/build_data.py` every night at 03:17 UTC (after the daily WCA export), checks the result (expected fields, at least 500 competitions, world rankings, year stats and per-competition competitor lists present) and pushes `public/data/` to `main` only if it changed. Vercel then redeploys on its own. It can also be started by hand from the *Actions* tab (*Run workflow*).

If the push fails, allow it in *Settings, Actions, General, Workflow permissions: Read and write*. GitHub pauses scheduled workflows after 60 days without activity on the repository: re-enable it from the *Actions* tab if needed. To tell a new year's story, change `YEAR` in `src/config.ts` and the default `year` in the workflow.

## How some numbers are computed

- **Practice time**: sum of the gaps under 5 minutes between consecutive solves (covers scrambling and inspection). The first solve of a sitting counts for its own duration.
- **Time per event**: sum of solve times, so 38 solves of 6x6 can outweigh 497 solves of 3x3. Drills are counted apart from WCA events.
- **Outliers**: solves faster than about 80% of the world record (mistimed stops) or 10 times slower than the session median (timer left running) are ignored.
- **PRs**: the full WCA history is replayed in order (competition date, then round), and every improvement made in the year counts.
