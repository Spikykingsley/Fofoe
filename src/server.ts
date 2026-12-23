import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { env as cloudflareEnv } from "cloudflare:workers";

type ServerEntry = {
  fetch: (request: Request) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

// Nitro v3 attaches Cloudflare bindings to the incoming request runtime.
// Bridge the server-only Supabase bindings to process.env before SSR handlers run.
function syncCloudflareBindingsToProcessEnv(request: Request): void {
  const runtimeRequest = request as Request & {
    runtime?: { cloudflare?: { env?: Record<string, unknown> } };
  };
  const bindings = runtimeRequest.runtime?.cloudflare?.env;
  if (!bindings) return;

  for (const name of [
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_PUBLISHABLE_KEY",
    "VITE_SUPABASE_URL",
    "VITE_SUPABASE_PUBLISHABLE_KEY",
  ]) {
    const value = bindings[name];
    if (typeof value === "string" && value.length > 0) {
      process.env[name] = value;
    }
  }
}

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request) {
    try {
      syncCloudflareBindingsToProcessEnv(request);
      if (new URL(request.url).pathname === "/__tapstar_env_check") {
        const runtimeRequest = request as Request & {
          runtime?: { cloudflare?: { env?: Record<string, unknown> } };
        };
        const requestEnv = runtimeRequest.runtime?.cloudflare?.env;
        const importedEnv = cloudflareEnv as unknown as Record<string, unknown>;
        return Response.json({
          requestRuntimeAvailable: Boolean(runtimeRequest.runtime),
          cloudflareRuntimeAvailable: Boolean(runtimeRequest.runtime?.cloudflare),
          requestEnvAvailable: Boolean(requestEnv),
          requestSupabaseUrlPresent: typeof requestEnv?.SUPABASE_URL === "string" && requestEnv.SUPABASE_URL.length > 0,
          requestServiceKeyPresent: typeof requestEnv?.SUPABASE_SERVICE_ROLE_KEY === "string" && requestEnv.SUPABASE_SERVICE_ROLE_KEY.length > 0,
          importedSupabaseUrlPresent: typeof importedEnv.SUPABASE_URL === "string" && (importedEnv.SUPABASE_URL as string).length > 0,
          importedServiceKeyPresent: typeof importedEnv.SUPABASE_SERVICE_ROLE_KEY === "string" && (importedEnv.SUPABASE_SERVICE_ROLE_KEY as string).length > 0,
          processSupabaseUrlPresent: Boolean(process.env.SUPABASE_URL),
          processServiceKeyPresent: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        });
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
