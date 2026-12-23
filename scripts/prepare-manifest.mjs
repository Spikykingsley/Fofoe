import { readFile, writeFile } from 'node:fs/promises';

const appUrl = (process.env.VITE_APP_URL || process.env.APP_URL || '').replace(/\/+$/, '');
if (!appUrl || !appUrl.startsWith('https://')) {
  console.warn('No public HTTPS app URL configured; keeping the existing TON Connect manifest. Set VITE_APP_URL before production deployment.');
  process.exit(0);
}

const manifestPath = new URL('../public/tonconnect-manifest.json', import.meta.url);
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.url = appUrl;
manifest.iconUrl = `${appUrl}/favicon.ico`;
manifest.termsOfUseUrl = `${appUrl}/terms`;
manifest.privacyPolicyUrl = `${appUrl}/privacy`;
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Prepared TON Connect manifest for ${appUrl}`);
