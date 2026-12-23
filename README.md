# TapStar

TapStar is a Telegram Mini App built with TanStack Start, React, TypeScript, and Supabase.

## Repository status

The complete application source must be present in this repository before a deployment can succeed. A successful Cloudflare build has not yet been verified.

## Supabase

- Project ID: `ynyseditkbosctgfkkwe`
- Project URL: `https://ynyseditkbosctgfkkwe.supabase.co`
- Database migrations are in `supabase/migrations/`.

Never commit the Supabase service-role key or Telegram bot token. Never expose either value through a `VITE_*` variable.

## Local development

Requires Node.js 22 or later.

```sh
npm install
npm run dev
```

Production build:

```sh
npm run build
```

## Cloudflare Workers deployment

The source project's `vite.config.ts` uses `@lovable.dev/vite-tanstack-config`, whose configuration enables Nitro with a Cloudflare target. Deploy this as a **Workers application**, not as a static-only Pages site.

For Cloudflare Workers Builds, use:

- Root directory: `/`
- Build command: `npm run build`
- Do not set a static assets output directory unless the successful build log explicitly identifies one.
- Keep the deployment command generated/configured for the Nitro Cloudflare output; do not assume a generic static-site publish command.

The repository must contain the full app source, including `package.json`, `vite.config.ts`, `src/`, `public/`, and the required scripts, before triggering a build.

### Cloudflare variables and secrets

Set these as Worker variables where applicable:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `VITE_APP_URL`
- `VITE_TONCONNECT_MANIFEST_URL`
- `APP_URL`
- `PUBLIC_APP_URL`

Set these as **secrets**, never as public variables:

- `SUPABASE_SERVICE_ROLE_KEY`
- `TELEGRAM_BOT_TOKEN`

Use the real deployed HTTPS URL for the app and TON Connect manifest after Cloudflare assigns the production hostname. Then rebuild/redeploy so the manifest URL is correct.

## Verification

Do not treat the app as deployed until the full source is present, the Cloudflare production build succeeds, and the deployed URL has been opened and tested. The AI admin integration may also require provider credentials outside the original Lovable environment.
