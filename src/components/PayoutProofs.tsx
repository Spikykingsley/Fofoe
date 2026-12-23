import { useEffect, useState } from "react";
import { ShieldCheck, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/useProfile";
import type { PayoutProof } from "@/lib/settings-types";

type Proof = PayoutProof;

const CHANNEL = "https://t.me/Ninjatutlpay";
const PAGE = 20;

/** Payout proofs copied from Fofo Gemstone (Ninja Turtle payout channel). Shown only when the admin turns "Show Proofs" ON. */
export function PayoutProofs({ preview = false }: { preview?: boolean }) {
  const settings = useSettings();
  const enabled = preview || settings.show_proofs === true;
  const custom = settings.custom_payout_proofs ?? [];
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    if (!enabled || proofs.length) return;
    import("@/lib/ninja-proofs.json").then((m) => setProofs(m.default as Proof[])).catch(() => {});
  }, [enabled, proofs.length]);

  if (!enabled) return null;

  // Admin-added proofs come first, newest first, then the copied list.
  const all = [...[...custom].sort((a, b) => (b.d || "").localeCompare(a.d || "")), ...proofs];
  const totalTon = all.reduce((n, p) => n + Number(p.t || 0), 0);

  return (
    <div className="card-neon rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-neon-green" />
          <div className="font-bold">Payout Proofs</div>
        </div>
        <a
          href={CHANNEL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-neon-cyan"
        >
          Channel <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {preview
          ? "Published historical TON payout records shown for preview. Open each transaction in Tonviewer to inspect its on-chain details."
          : "Published TON payout records. Each transaction can be checked on Tonviewer."}
      </p>
      {all.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-2">Loading proofs…</p>
      ) : (
        <>
          <div className="text-xs font-semibold">
            {all.length.toLocaleString()} payouts ·{" "}
            {totalTon.toLocaleString(undefined, { maximumFractionDigits: 2 })} TON paid
          </div>
          <div className="space-y-2">
            {all.slice(0, shown).map((p, i) => {
              const tx = p.x.startsWith("http")
                ? p.x
                : p.x
                  ? `https://tonviewer.com/transaction/${p.x}`
                  : "";
              return (
                <div
                  key={`${p.p}-${i}`}
                  className="rounded-xl border border-border/60 bg-background/40 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span className="truncate">{p.r || "🥷 Anonymous"}</span>
                    <span className="text-neon-green tabular-nums shrink-0">
                      +{Number(p.t).toLocaleString(undefined, { maximumFractionDigits: 4 })} TON
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>{p.d} · ✅ Paid</span>
                    {tx && (
                      <a
                        href={tx}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-neon-cyan"
                      >
                        Tonviewer <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {shown < all.length && (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setShown((n) => n + PAGE)}
            >
              Show more
            </Button>
          )}
        </>
      )}
    </div>
  );
}
