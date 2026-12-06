The CultureMap frontend is a [Next.js](https://nextjs.org/) project.

## Installation

For production

```bash
npm ci 
```

For development

```bash
npm i 
```

Then copy `.env.example` to `.env.local` and fill in the values. Every variable is explained in `.env.example`.

| Variable | Required | What it is |
|---|---|---|
| `NEXT_PUBLIC_URL` | yes | The public address of this website with `https://`, without a trailing slash. Canonical links, the social media image, the share links, the embed codes and the calendar export use it. Without it, the share links, embed codes and calendar export fall back to the address in the browser, but the canonical links become relative. |
| `NEXT_PUBLIC_API_URL` | yes | The address of the API, without a trailing slash. |
| `NEXT_PUBLIC_MAP_JSON_URL` | yes | The map style JSON. Locally it comes from the `cm-map` container (see below). |
| `PREVIEW_KEY` | yes | The key that opens preview tickets, 64 hex characters (`openssl rand -hex 32`). It must be the same value as in the API. It is read on the server only. Without a valid key, `/api/preview` answers 401 and the site keeps serving. |
| `PREVIEW_ORIGIN` | yes | The public origin of the admin app: `https://` or `http://`, the host and, if needed, the port, with no path (one trailing slash is allowed), e.g. `https://admin.example.info`. `/api/preview` accepts a post only when its `Origin` header is this origin (compared as a browser writes it: lower-case host, no default port). Without a valid value, `/api/preview` answers 403 and the site keeps serving. It is read on the server only. |
| `NEXT_PUBLIC_UMAMI_URL`, `NEXT_PUBLIC_UMAMI_TRACKING_ID` | no | Umami visitor statistics. Both must be set, or no tracking script is loaded. |

The `NEXT_PUBLIC_*` values are built into the browser code. Set them before `npm run build` or `npm run dev`, and build or restart after a change.

## Starting

on the server

```bash
npm run start
```

for development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Map server for local development

The map needs the map container from `cm-map`. Clone `cm-map` anywhere and start the container. Run this in the root of `cm-map`:

```bash
docker compose up -d
```

Then set this value in `.env.local`:

```
NEXT_PUBLIC_MAP_JSON_URL=http://127.0.0.1:4590/culturemap.json
```

Restart `npm run dev` after a change to this value. For details, see `README.md` in `cm-map`.


## Bundle Size Optimization 
First of all that barrel index.ts files might confuse the nextjs compiler. Sometimes it's better to access other files directly. However, we've enabled `"sideEffects":false,` to the `package.json` to ensure that webpack does as much treeshaking as it can. 

You can inspect the created bundle by running `npm run build:analyze`

We also recommend to make use of [bundle-wizard](https://www.npmjs.com/package/bundle-wizard). To be able to do that you should make sure that `productionBrowserSourceMaps: true,` is set to true in `next.config.mjs`, then run `npm run build` followed by `PORT=3001 npx next start` (to serve the just built app locally on a different port as bundle-wizard does use port 3000). Then run `npx bundle-wizard http://localhost:3001` to inspect the individual pages. 

You also might want to consult https://bundlephobia.com/ before you add new packages. 

## Tests

```bash
npm test          # jsdom tests, without the known-bug tests
npm run verify    # type check, lint, jsdom and page tests, without the known-bug tests
npm run test:all  # both test layers including the known-bug tests, plus check-bugs
npm run verify:step  # type check, lint and test:all: the gate of every step
```

How the tests work and how to add one: `docs/testing/README.md`. How work on this repo is organised: `CLAUDE.md` and `docs/runbook.md`.
