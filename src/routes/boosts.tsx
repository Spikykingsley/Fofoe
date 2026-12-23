import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Zap, TrendingUp, Battery, Rocket } from "lucide-react";
import { useTelegram, haptic } from "@/hooks/useTelegram";
import { useProfile, setProfile } from "@/hooks/useProfile";
import { buyUpgrade, getUpgradeCosts } from "@/lib/game.functions";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";

export const Route = createFileRoute("/boosts")({
  head: () => ({
    meta: [
      { title: "Boosts — TapStar" },
      { name: "description", content: "Upgrade tap power, energy limit, and regen speed to earn faster." },
      { property: "og:title", content: "Boosts — TapStar" },
      { property: "og:description", content: "Upgrade tap power, energy, and regen." },
    ],
  }),
  component: BoostsPage,
});

function BoostsPage() {
  const tg = useTelegram();
  const profile = useProfile();
  const qc = useQueryClient();

  const costsQuery = useQuery({
    queryKey: ["upgrade-costs", tg.initData, profile?.level],
    queryFn: () => getUpgradeCosts({ data: { initData: tg.initData } }),
    enabled: tg.ready && !!tg.initData && !!profile,
  });

  const buy = useMutation({
    mutationFn: async (upgrade: "tap_power" | "energy_max" | "energy_regen") =>
      buyUpgrade({ data: { initData: tg.initData, upgrade } }),
    onSuccess: (res) => {
      setProfile(res.profile);
      haptic("success");
      toast.success("Upgrade unlocked!");
      qc.invalidateQueries({ queryKey: ["upgrade-costs"] });
    },
    onError: (e: Error) => { haptic("error"); toast.error(e.message); },
  });

  if (!profile) return <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  const costs = costsQuery.data;

  const items: { key: "tap_power" | "energy_max" | "energy_regen"; title: string; desc: string; Icon: typeof Zap; value: string }[] = [
    { key: "tap_power", title: "Multi-Tap", desc: "+1 coin per tap", Icon: TrendingUp, value: `${profile.tap_power} → ${profile.tap_power + 1}` },
    { key: "energy_max", title: "Energy Tank", desc: "+500 max energy", Icon: Battery, value: `${profile.energy_max} → ${profile.energy_max + 500}` },
    { key: "energy_regen", title: "Recharge Speed", desc: "+1 energy/second", Icon: Rocket, value: `${profile.energy_regen}/s → ${profile.energy_regen + 1}/s` },
  ];

  return (
    <>
      <Header coins={profile.coins} username={profile.username ?? profile.first_name ?? "Player"} photoUrl={profile.photo_url} />
      <main className="flex-1 px-4 pb-28 pt-4 space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Boosts</h1>
          <p className="text-sm text-muted-foreground">Spend coins to earn faster.</p>
        </div>
        <div className="space-y-3">
          {items.map(({ key, title, desc, Icon, value }) => {
            const cost = costs?.[key].next_cost ?? 0;
            const canBuy = profile.coins >= cost && !buy.isPending;
            return (
              <div key={key} className="flex items-center gap-3 rounded-2xl card-glass p-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">{title}</div>
                  <div className="text-xs text-muted-foreground">{desc}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{value}</div>
                </div>
                <button
                  onClick={() => buy.mutate(key)}
                  disabled={!canBuy}
                  className="rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-lg shadow-primary/20 disabled:opacity-40"
                >
                  {formatNumber(cost)}
                </button>
              </div>
            );
          })}
        </div>
        <p className="text-center text-[11px] text-muted-foreground pt-2">
          More boosts coming soon.
        </p>
      </main>
      <BottomNav />
    </>
  );
}
