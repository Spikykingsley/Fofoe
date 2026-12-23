import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Star, Info, Clock, Wallet2 } from "lucide-react";
import { useState, lazy, Suspense, useCallback } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useTelegram, haptic } from "@/hooks/useTelegram";
import { useProfile, setProfile } from "@/hooks/useProfile";
import { getWithdrawals, requestWithdrawal, saveTonWallet } from "@/lib/game.functions";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";
import { PayoutProofs } from "@/components/PayoutProofs";

const TonWallet = lazy(() => import("@/components/TonWallet"));

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Wallet — TapStar" },
      {
        name: "description",
        content: "Convert your coins into Telegram Stars or TON and withdraw your rewards.",
      },
      { property: "og:title", content: "Wallet — TapStar" },
      { property: "og:description", content: "Convert coins to Telegram Stars or TON." },
    ],
  }),
  component: WalletPage,
});

function WalletPage() {
  const tg = useTelegram();
  const profile = useProfile();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"stars" | "ton">("stars");
  const [stars, setStars] = useState(50);
  const [ton, setTon] = useState(1);
  const [address, setAddress] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["withdrawals", tg.initData],
    queryFn: () => getWithdrawals({ data: { initData: tg.initData } }),
    enabled: tg.ready && !!tg.initData && !!profile,
  });

  const onAddress = useCallback(
    (a: string | null) => {
      setAddress(a);
      if (a && tg.initData) {
        saveTonWallet({ data: { initData: tg.initData, address: a } })
          .then((r) => setProfile(r.profile))
          .catch(() => {
            /* non-fatal */
          });
      }
    },
    [tg.initData],
  );

  const submit = useMutation({
    mutationFn: () =>
      requestWithdrawal({
        data:
          tab === "ton"
            ? {
                initData: tg.initData,
                method: "ton" as const,
                ton,
                ton_wallet: address ?? undefined,
              }
            : { initData: tg.initData, method: "stars" as const, stars },
      }),
    onSuccess: (res) => {
      setProfile(res.profile);
      haptic("success");
      toast.success("Withdrawal requested! You'll be notified when it's paid.");
      qc.invalidateQueries({ queryKey: ["withdrawals"] });
    },
    onError: (e: Error) => {
      haptic("error");
      toast.error(e.message);
    },
  });

  if (!profile)
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  const config = q.data?.config;
  const coinsCost = config
    ? tab === "ton"
      ? Math.ceil(ton * config.ton_rate)
      : stars * config.stars_rate
    : 0;
  const canAfford = profile.coins >= coinsCost;
  const savedWallet = address ?? q.data?.ton_wallet ?? profile.ton_wallet ?? null;
  const methodEnabled = tab === "ton" ? !!config?.ton_enabled : !!config?.enabled;

  return (
    <>
      <Header
        coins={profile.coins}
        username={profile.username ?? profile.first_name ?? "Player"}
        photoUrl={profile.photo_url}
      />
      <main className="flex-1 px-4 pb-28 pt-4 space-y-4">
        <div className="rounded-2xl bg-gradient-to-br from-primary/25 via-accent/15 to-transparent p-5 text-center ring-1 ring-white/10">
          <Star className="h-10 w-10 mx-auto text-primary fill-primary/40" />
          <div className="text-xs uppercase tracking-widest text-muted-foreground mt-2">
            Balance
          </div>
          <div className="text-4xl font-black text-gradient-gold tabular-nums">
            {formatNumber(profile.coins)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Total earned: {formatNumber(profile.total_earned)}
          </div>
        </div>

        {config && !methodEnabled && (
          <div className="flex gap-2 rounded-2xl card-glass p-3">
            <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-muted-foreground">
              <div className="font-semibold text-foreground mb-0.5">Withdrawals coming soon</div>
              {tab === "ton" ? "TON payouts" : "Stars withdrawals"} will open right after our
              AdsGram monetization review clears. Keep tapping — your coins are safe.
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/30 p-1">
          {(["stars", "ton"] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                haptic("light");
                setTab(t);
              }}
              className={`rounded-xl py-2 text-sm font-bold ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {t === "stars" ? "Telegram Stars" : "TON"}
            </button>
          ))}
        </div>

        <div className="rounded-2xl card-glass p-4 space-y-3">
          <div>
            <h2 className="font-bold text-lg">
              {tab === "ton" ? "Convert to TON" : "Convert to Stars"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tab === "ton"
                ? `Rate: ${config ? formatNumber(config.ton_rate) : "—"} coins = 1 TON · Min: ${config?.min_ton ?? 1} TON`
                : `Rate: ${config ? formatNumber(config.stars_rate) : "—"} coins = 1 ⭐ · Min: ${config?.min_stars ?? 50} ⭐`}
            </p>
          </div>

          {tab === "ton" && (
            <ClientOnly
              fallback={
                <div className="rounded-xl bg-black/30 p-3 text-xs text-muted-foreground">
                  Loading wallet…
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="rounded-xl bg-black/30 p-3 text-xs text-muted-foreground">
                    Loading wallet…
                  </div>
                }
              >
                <TonWallet onAddress={onAddress} />
              </Suspense>
            </ClientOnly>
          )}

          <div className="rounded-xl bg-black/30 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Amount</span>
              <span className="tabular-nums font-bold">
                {tab === "ton" ? `${ton} TON` : `${stars} ⭐`}
              </span>
            </div>
            {tab === "ton" ? (
              <input
                type="range"
                min={config?.min_ton ?? 1}
                max={100}
                step={0.5}
                value={ton}
                onChange={(e) => setTon(Number(e.target.value))}
                className="w-full mt-2 accent-primary"
              />
            ) : (
              <input
                type="range"
                min={config?.min_stars ?? 50}
                max={1000}
                step={10}
                value={stars}
                onChange={(e) => setStars(Number(e.target.value))}
                className="w-full mt-2 accent-primary"
              />
            )}
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>Cost: {formatNumber(coinsCost)} coins</span>
              <span className={canAfford ? "text-primary" : "text-destructive"}>
                {canAfford ? "Enough balance" : "Not enough coins"}
              </span>
            </div>
          </div>
          <button
            onClick={() => submit.mutate()}
            disabled={
              !methodEnabled || !canAfford || submit.isPending || (tab === "ton" && !savedWallet)
            }
            className="w-full rounded-xl bg-primary py-3 font-bold text-primary-foreground shadow-lg shadow-primary/20 disabled:opacity-40"
          >
            {!methodEnabled ? (
              "Withdrawals disabled"
            ) : tab === "ton" ? (
              savedWallet ? (
                <span className="inline-flex items-center gap-2">
                  <Wallet2 className="h-4 w-4" /> Withdraw {ton} TON
                </span>
              ) : (
                "Connect wallet first"
              )
            ) : (
              `Withdraw ${stars} ⭐`
            )}
          </button>
        </div>

        <div>
          <h2 className="text-lg font-bold mb-2 flex items-center gap-2">
            <Clock className="h-5 w-5" /> History
          </h2>
          {(q.data?.withdrawals?.length ?? 0) === 0 ? (
            <div className="rounded-2xl card-glass p-4 text-center text-sm text-muted-foreground">
              No withdrawals yet.
            </div>
          ) : (
            <div className="space-y-2">
              {q.data!.withdrawals.map((w: any) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl card-glass p-3 text-sm"
                >
                  <div>
                    <div className="font-bold">{w.stars_amount} ⭐</div>
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(w.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded-full ${w.status === "paid" ? "bg-primary/20 text-primary" : w.status === "rejected" ? "bg-destructive/20 text-destructive" : "bg-white/10 text-muted-foreground"}`}
                  >
                    {w.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <PayoutProofs />

        <div className="text-center pt-2">
          <a href="/privacy" className="text-[11px] text-muted-foreground underline">
            Privacy
          </a>
          <span className="text-[11px] text-muted-foreground mx-2">·</span>
          <a href="/terms" className="text-[11px] text-muted-foreground underline">
            Terms
          </a>
          <span className="text-[11px] text-muted-foreground mx-2">·</span>
          <a href="/about" className="text-[11px] text-muted-foreground underline">
            About
          </a>
        </div>
      </main>
      <BottomNav />
    </>
  );
}
