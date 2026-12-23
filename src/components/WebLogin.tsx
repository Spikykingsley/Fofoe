import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Mail } from "lucide-react";
import { saveWebSession } from "@/hooks/useTelegram";
import {
  getWebLoginConfig,
  loginWithTelegramWidget,
  signInWithEmail,
  signUpWithEmail,
} from "@/lib/web-auth.functions";

type WidgetUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
};

declare global {
  interface Window {
    onTapStarTelegramAuth?: (user: WidgetUser) => void;
  }
}

/** Invite code from the link (?ref=… or ?startapp=ref_…), so web sign-ups count for the inviter. */
function refFromUrl(): string | undefined {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get("ref") ?? q.get("startapp") ?? q.get("start") ?? undefined;
  } catch {
    return undefined;
  }
}

function TelegramButton({ botUsername, onError }: { botUsername: string; onError: (m: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    window.onTapStarTelegramAuth = async (user) => {
      setBusy(true);
      try {
        const res = await loginWithTelegramWidget({ data: { user, ref: refFromUrl() } });
        saveWebSession(res.session);
      } catch (e) {
        onError((e as Error).message);
        setBusy(false);
      }
    };
    const el = box.current;
    if (!el) return;
    el.innerHTML = "";
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.dataset.telegramLogin = botUsername;
    s.dataset.size = "large";
    s.dataset.radius = "12";
    s.dataset.requestAccess = "write";
    s.dataset.onauth = "onTapStarTelegramAuth(user)";
    el.appendChild(s);
    return () => {
      delete window.onTapStarTelegramAuth;
    };
  }, [botUsername, onError]);
  return (
    <div className="flex min-h-[48px] items-center justify-center">
      {busy ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <div ref={box} />}
    </div>
  );
}

export function WebLogin() {
  const config = useQuery({ queryKey: ["web-login-config"], queryFn: () => getWebLoginConfig(), staleTime: Infinity });
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === "signup"
          ? await signUpWithEmail({ data: { email, password, name, ref: refFromUrl() } })
          : await signInWithEmail({ data: { email, password } });
      saveWebSession(res.session);
    } catch (err) {
      const msg = (err as Error).message;
      // zod errors arrive as JSON text: show the first message only.
      try {
        const parsed = JSON.parse(msg);
        setError(Array.isArray(parsed) && parsed[0]?.message ? parsed[0].message : msg);
      } catch {
        setError(msg);
      }
      setBusy(false);
    }
  }

  const field =
    "w-full rounded-xl bg-white/5 px-4 py-3 text-sm ring-1 ring-white/10 placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 py-10">
      <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary to-accent shadow-[0_0_60px_oklch(0.72_0.19_45/0.5)]" />
      <h1 className="mt-5 text-2xl font-black text-gradient-gold">TapStar</h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">Tap. Earn. Withdraw. Sign in to play.</p>

      <div className="mt-8 w-full max-w-sm rounded-2xl bg-card/80 p-5 ring-1 ring-white/10">
        <p className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Already play in Telegram?
        </p>
        <p className="mt-1 text-center text-xs text-muted-foreground">Log in with Telegram to keep the same account and balance.</p>
        <div className="mt-3">
          {config.isLoading ? (
            <div className="flex h-12 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : config.data?.botUsername ? (
            <TelegramButton botUsername={config.data.botUsername} onError={setError} />
          ) : (
            <p className="text-center text-xs text-muted-foreground">Telegram login is unavailable right now. Use email below.</p>
          )}
        </div>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
          <div className="h-px flex-1 bg-white/10" /> or use email <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === "signup" && (
            <input
              className={field}
              placeholder="Your name"
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
            />
          )}
          <input
            className={field}
            type="email"
            placeholder="Email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className={field}
            type="password"
            placeholder={mode === "signup" ? "Password (at least 8 characters)" : "Password"}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={mode === "signup" ? 8 : 1}
            required
          />
          {error && <p className="text-center text-xs text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signup" ? "signin" : "signup");
            setError(null);
          }}
          className="mt-4 w-full text-center text-xs text-muted-foreground"
        >
          {mode === "signup" ? (
            <>Have an account? <span className="font-semibold text-primary">Sign in</span></>
          ) : (
            <>New here? <span className="font-semibold text-primary">Create an account</span></>
          )}
        </button>
      </div>
      <p className="mt-6 max-w-sm text-center text-[11px] text-muted-foreground">
        An email account is separate from a Telegram account. Use the same way to sign in each time.
      </p>
    </div>
  );
}
