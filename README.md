# TapStar

TapStar is a Telegram mini app built with TanStack Start, React, TypeScript, and Supabase.

## Supabase

The project is configured for the separate TapStar Supabase project:

- Project ref: `ynyseditkbosctgfkkwe`
- URL: `https://ynyseditkbosctgfkkwe.supabase.co`

The database schema migrations are in `supabase/migrations/`. Never put the Supabase service-role key or Telegram bot token in a `VITE_*` variable or commit them to Git.

## Local development

Requires Node.js 22 or later and a package manager that supports `bun.lock`.

```sh
npm install
npm run dev
```

For a production build, set `VITE_APP_URL` to the real public HTTPS app URL, then run:

```sh
npm run build
```

## Cloudflare deployment

This app uses the Nitro Cloudflare target supplied by `@lovable.dev/vite-tanstack-config`. Deploy it as a Cloudflare Workers app using the generated Nitro output, not as a plain static-only Pages upload. Connect the GitHub repository to Cloudflare Workers Builds and use the build command `npm run build`. Confirm the generated output directory in the build log before setting a custom output path.

Configure these variables/secrets in the Cloudflare Worker settings:

| Variable | Type | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | variable | Browser Supabase URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | variable | Browser Supabase publishable key |
| `SUPABASE_URL` | variable | Server Supabase URL |
| `SUPABASE_PUBLISHABLE_KEY` | variable | Server auth key |
| `VITE_APP_URL` | variable | Real public HTTPS app URL |
| `VITE_TONCONNECT_MANIFEST_URL` | variable | TON Connect manifest URL |
| `APP_URL` | variable | Real public HTTPS app URL |
| `PUBLIC_APP_URL` | variable | Real public HTTPS app URL |
| `SUPABASE_SERVICE_ROLE_KEY` | secret | Server-only Supabase service role key |
| `TELEGRAM_BOT_TOKEN` | secret | Server-only Telegram bot token |

After Cloudflare assigns the production URL, update the URL variables and redeploy so the TON Connect manifest points to the real app domain. The AI admin route also depends on the Lovable AI Gateway package and may need its provider credentials configured for non-Lovable hosting.


## Deploy to Cloudflare Workers

1. In Cloudflare, open **Workers & Pages** and create a Worker using **Connect to Git**.
2. Select the GitHub repository `Spikykingsley/Fofoe` and branch `main`.
3. Use the following build settings:
   - Build command: `bun run build`
   - Deploy command: leave empty initially if Cloudflare's TanStack/Nitro integration detects the generated Worker output automatically; otherwise follow the build log's generated Nitro deployment command.
   - Root directory: `/`
4. Add the variables listed in `.env.example` and the server-only secrets listed in this README. Do not expose `SUPABASE_SERVICE_ROLE_KEY` or `TELEGRAM_BOT_TOKEN) as `VITE_*` variables.
5. Deploy once to receive the Worker URL. Then set `APP_URL`, `PUBLIC_APP_URL`, `VITE_APP_URL`, and `VITE_TONCONNECT_MANIFEST_URL` to that exact HTTPS URL (the manifest URL ends in `/tonconnect-manifest.json`) and redeploy.

The repository includes a GitHub Actions build check. A successful extraction job only confirms the archive was unpacked; the build check must also pass before treating the app as production-ready. The AI admin feature may require separate Lovable AI Gateway credentials on Cloudflare.
