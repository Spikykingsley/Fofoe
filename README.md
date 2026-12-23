# TapStar

Telegram Mini App source code. Built with React, TanStack Start, TypeScript and Supabase.

See the Cloudflare deployment and environment setup instructions below. Never commit server secrets.

## Local setup

- Node.js 22+
- `npm install`
- Configure the variables in `.env.example` in your deployment environment.
- `npm run dev`
- `npm run build`

## Cloudflare

Deploy as a Cloudflare Worker using the Nitro Cloudflare target. Set server-only secrets in Worker secrets, not in browser variables.
