import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { Coins, Rocket, ListChecks, Gamepad2, Trophy, Wallet } from "lucide-react";
import { haptic } from "@/hooks/useTelegram";

const items = [
  { to: "/", label: "Tap", icon: Coins },
  { to: "/games", label: "Games", icon: Gamepad2 },
  { to: "/boosts", label: "Boosts", icon: Rocket },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/leaderboard", label: "Top", icon: Trophy },
  { to: "/wallet", label: "Wallet", icon: Wallet },
] as const;

export function BottomNav() {
  const location = useLocation();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-white/10 bg-background/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
    >
      <ul className="grid grid-cols-6">

        {items.map(({ to, label, icon: Icon }) => {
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
