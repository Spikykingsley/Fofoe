import { formatNumber } from "@/lib/utils";
import { Coins } from "lucide-react";

export function Header({
  coins,
  username,
  photoUrl,
}: {
  coins: number;
  username?: string | null;
  photoUrl?: string | null;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 pt-3 pb-3 backdrop-blur-xl bg-background/70 border-b border-white/5">
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 flex items-center justify-center overflow-hidden ring-1 ring-white/10">
          {photoUrl ? (
            <img src={photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-sm font-bold">{(username ?? "?").slice(0, 1).toUpperCase()}</span>
          )}
        </div>
        <div className="text-sm">
          <div className="font-semibold leading-tight">{username ?? "Player"}</div>
          <div className="text-[10px] text-muted-foreground leading-tight">Miner</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 ring-1 ring-white/10">
        <Coins className="h-4 w-4 text-primary" />
        <span className="font-bold tabular-nums text-gradient-gold">{formatNumber(coins)}</span>
      </div>
    </header>
  );
}
