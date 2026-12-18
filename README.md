# GoodNewsRing Web

[English](README.md) · [简体中文](README.zh-CN.md)

The web frontend for [GoodNewsRing](https://github.com/GoodNewsRing/GoodNewsRing), a product growth metrics platform. It lets a team define the numbers that matter for a product, watch them move in real time, and mark the moment one of them goes up.

It is a React 18 + TypeScript single-page app built with Vite. It talks to the [GoodNewsRing API server](https://github.com/GoodNewsRing/GoodNewsRingApiServer) over REST and a WebSocket, and ships as static files served by nginx.

## Features

- **GitHub sign-in.** Authentication goes through GitHub OAuth; the API issues a JWT that the app refreshes automatically.
- **Products and metrics.** Create products, define metrics for them, and report values through the UI or an API token.
- **Live updates.** Metric changes arrive over a WebSocket with automatic, exponentially backed-off reconnection, and are charted with ECharts.
- **Alerts.** Per-metric alert rules with notifications through email, Slack, Discord, Telegram, a generic webhook, or browser push.
- **Team collaboration.** Invite members to a product and manage who can see and edit it.
- **GitHub metrics.** Pull stars and other repository signals straight from GitHub.
- **Dashboards.** Pin products, arrange metric cards, and switch between a set of built-in themes or design your own.
- **Internationalized.** The interface ships in English (`en-US`) and Simplified Chinese (`zh-CN`); the language follows the browser and can be switched at any time.

## Tech stack

| | |
|---|---|
| UI | React 18, React Router 6, Ant Design 5 |
| Language | TypeScript 5 |
| Build | Vite 5 |
| Charts | ECharts, Recharts |
| Data | axios, a hand-rolled WebSocket client |
| i18n | i18next, react-i18next |
| Tests | Vitest, Testing Library, fast-check |

## Requirements

- Node.js 18 or newer
- A running [GoodNewsRing API server](https://github.com/GoodNewsRing/GoodNewsRingApiServer) (defaults to `http://localhost:58306`)
- A GitHub OAuth App, if you want sign-in to work

## Getting started

```bash
git clone https://github.com/GoodNewsRing/GoodNewsRingWebPage.git
cd GoodNewsRingWebPage

npm install
cp .env.example .env
```

`.env` takes one variable:

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the API server. Defaults to `http://localhost:58306`. |

Sign-in providers (GitHub and any tenant OIDC provider) are fetched at runtime from
`GET /api/auth/providers`, so no OAuth client ID is baked in at build time — one image
works for any deployment. The GitHub OAuth callback URL to register on the API server's
GitHub App is `<API_BASE_URL>/api/auth/github/callback`.

Then start the dev server:

```bash
npm run dev
```

The app is served at <http://localhost:58307>. `npm run dev` already binds to `0.0.0.0` on that port.

On a first-time deployment where the API server has no configuration yet, open <http://localhost:58307/setup> to enter the database, JWT, and OAuth settings; the API server writes them and restarts into normal mode.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server on port 58307. |
| `npm run build` | Type-check with `tsc`, then build static assets into `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run lint` | Run ESLint with zero warnings allowed. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run test:ui` | Open the Vitest browser UI. |

## Docker

The image is a multi-stage build: Node 18 compiles the app, nginx serves the result and listens on port 58307, with a health check on `/health`.

```bash
docker build --build-arg VITE_API_BASE_URL=https://api.example.com -t goodnewsring-web .
docker run --rm -p 58307:58307 goodnewsring-web
```

`VITE_API_BASE_URL` is baked in at build time, so set it to the address the browser will use to reach the API.

## Project layout

```
src/
├── components/    # Shared UI: charts, navigation, notification configs, theme editor
├── contexts/      # React context, including the theme provider
├── hooks/         # WebSocket connection and unread-message hooks
├── i18n/          # i18next setup plus en-US and zh-CN translations
├── pages/         # Route-level screens: products, metrics, alerts, dashboards, setup
├── services/      # API client, token refresh, per-resource services
└── utils/         # Color contrast, validation, theme import/export, WebSocket protocol
```

## Testing

The unit tests aim at exact inputs and outputs rather than snapshots: theme selection and scheduling, image and URL validation, the language fallback order, and the WebSocket reconnect state machine each have their boundary cases spelled out. Run them with `npm test`.

## License

[Apache License 2.0](LICENSE).
