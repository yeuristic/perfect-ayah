# Perfect Ayah — Quran Foundation API Proxy (Cloudflare Worker)

Lightweight serverless proxy that keeps `QF_CLIENT_ID` and `QF_CLIENT_SECRET` off the client bundle and serves Quran Foundation Uthmani text and recitation audio URLs.

## Endpoints

- `GET /health`
- `GET /api/quran/surah/:surahNumber` (`1–114`)
- `GET /api/quran/recitations/:qariId/surah/:surahNumber` (`husary-muallim`, `hani-rifai`, `alafasy`, `minshawi`, `abdulbaset`)

## Local Development

1. Install dependencies from the workspace root:
   ```bash
   npm --prefix worker install
   ```
2. Copy `worker/.dev.vars.example` to `worker/.dev.vars` and fill in `QF_CLIENT_ID` and `QF_CLIENT_SECRET`.
3. Start the local Worker on `http://127.0.0.1:8787`:
   ```bash
   npm run worker:dev
   ```

## Deploy to Cloudflare (Free Tier, No Card Required)

1. Log in to Cloudflare:
   ```bash
   npx --prefix worker wrangler login
   ```
2. Deploy the Worker first to create it and register your `*.workers.dev` subdomain:
   ```bash
   cd worker
   npx wrangler deploy
   ```
3. Upload your Quran Foundation credentials as encrypted Worker secrets:
   ```bash
   npx wrangler secret put QF_CLIENT_ID
   npx wrangler secret put QF_CLIENT_SECRET
   cd ..
   ```
4. Copy the deployed `https://perfect-ayah-qf-proxy.<subdomain>.workers.dev` URL into `.env` as:
   ```dotenv
   EXPO_PUBLIC_QF_PROXY_URL=https://perfect-ayah-qf-proxy.<subdomain>.workers.dev
   ```
5. Rebuild and deploy the Expo web app:
   ```bash
   npm run build:web && firebase deploy --only hosting
   ```
