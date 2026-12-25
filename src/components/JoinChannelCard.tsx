// "Join our channel" card that opens the official TapStar Telegram channel.
import { ChevronRight, Megaphone } from "lucide-react";
import { haptic } from "@/hooks/useTelegram";
import { TapStarCoin } from "@/components/TapStarCoin";

export const TAPSTAR_CHANNEL_URL = "https://t.me/TapStarOfficial";

export function openTapStarChannel() {
  haptic("light");
  const wa = window.Telegram?.WebApp;
  if (wa?.openTelegramLink) wa.openTelegramLink(TAPSTAR_CHANNEL_URL);
  else window.open(TAPSTAR_CHANNEL_URL, "_blank", "noopener,noreferrer");
}

export function JoinChannelCard({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={openTapStarChannel}
      className="group flex w-full items-center gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/15 via-amber-400/5 to-transparent p-3 text-left shadow-lg shadow-amber-500/10 transition active:scale-[0.98]"
    >
      <TapStarCoin className={compact ? "h-10 w-10 shrink-0" : "h-12 w-12 shrink-0"} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
          <Megaphone className="h-4 w-4 text-amber-300" /> TapStar Official Channel
        </div>
        <p className="truncate text-[11px] text-muted-foreground">
          News, events and updates · @TapStarOfficial
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-amber-950 shadow shadow-amber-500/30">
        Join <ChevronRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}
