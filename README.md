# TapStar

Repository reserved for the TapStar Telegram Mini App.

## Current repository status

This repository currently contains deployment notes and an environment-variable template. The full application source archive has **not** been committed yet, and there is no live deployment URL yet.

## Supabase

Project URL: https://ynyseditkbosctgfkkwe.supabase.co

Project ID: ynyseditkbosctgfkkwe

## Local development (after source upload)

- Use Node.js 22 or newer.
- Install dependencies with `npm install`.
- Copy `.env.example` to `.env` and fill in the real values.
- Run `npm run dev`.
- Run `npm run build` to verify the production build.

## Cloudflare deployment

The intended host is Cloudflare Workers. The app's exact build/deploy command must be confirmed from the uploaded source's package scripts and Cloudflare/Nitro configuration before deploying.

Add the Supabase service-role key and Telegram bot token as server-side Cloudflare secrets only. Never put them in public Vite variables or commit them to Git.

## Important

Do not deploy until the full source is uploaded and a production build succeeds. Do not use placeholder secrets in production.
