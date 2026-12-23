// Consent sheet shown the first time a player chooses to watch a rewarded ad.
import { useEffect } from "react";
import { Play, ShieldCheck } from "lucide-react";
import {
  dismissAdConsent,
  hydrateAdConsent,
  setAdConsent,
  useAdConsentState,
} from "@/hooks/useAdConsent";

export function AdConsentDialog() {
  const { asking } = useAdConsentState();

  useEffect(() => {
    hydrateAdConsent();
  }, []);

  if (!asking) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/70 backdrop-blur-sm">
      <div className="w-full rounded-t-3xl bg-card p-5 pb-8 ring-1 ring-white/10">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-black">Show rewarded ads?</h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          TapStar is completely free and fully playable without ads. If you agree,
          we can show you a short optional video whenever you tap a
          &quot;Watch ad&quot; button, and you get bonus coins or energy in return.
        </p>
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          <li>• No ad is ever required to play, tap, claim quests or check in.</li>
          <li>• Ads only ever start after you tap a clearly-labelled ad button.</li>
          <li>• You can change this any time on the About page.</li>
        </ul>
        <div className="mt-5 space-y-2">
          <button
            onClick={() => setAdConsent("granted")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground"
          >
            <Play className="h-4 w-4 fill-current" /> I agree — show rewarded ads
          </button>
          <button
            onClick={() => setAdConsent("denied")}
            className="w-full rounded-xl bg-white/5 py-3 text-sm font-bold"
          >
            No thanks, keep playing without ads
          </button>
          <button
            onClick={dismissAdConsent}
            className="w-full py-1 text-xs text-muted-foreground"
          >
            Decide later
          </button>
        </div>
      </div>
    </div>
  );
}
