import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { Coins, Rocket, ListChecks, Gamepad2, Trophy, Wallet, Users } from "lucide-react";
import { haptic } from "@/hooks/useTelegram";
import { useSettings } from "@/hooks/useProfile";

const items = [
  { to: "/", label: "Tap", icon: Coins },
  { to: "/games", label: "Games", icon: Gamepad2 },
  { to: "/boosts", label: "Boosts", icon: Rocket },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/friends", label: "Friends", icon: Users },
  { to: "/leaderboard", label: "Top", icon: Trophy },
  { to: "/wallet", label: "Wallet", icon: Wallet },
] as const;

export function BottomNav() {
  const location = useLocation();
  const settings = useSettings();
  const visibleItems = settings.top_players_enabled === false ? items.filter((item) => item.to !== "/leaderboard") : items;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-white/10 bg-background/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
    >
      <ul className={`grid ${visibleItems.length === 5 ? "grid-cols-5" : visibleItems.length === 7 ? "grid-cols-7" : "grid-cols-6"}` }>

        {visibleItems.map(({ to, label, icon: Icon }) => {
          const active = location.pathname === to;
          return (
            <li key={to}>
              <Link
                to={to}
                onClick={() => haptic("light")}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_8px_currentColor]")} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
