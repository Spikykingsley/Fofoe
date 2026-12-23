// TON Connect wallet UI. Client-only: the SDK touches window/localStorage.
import { TonConnectUIProvider, useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import { useEffect } from "react";
import { Wallet2, LogOut } from "lucide-react";

const APP_URL = import.meta.env.VITE_APP_URL || "http://localhost:3000";
const MANIFEST_URL = import.meta.env.VITE_TONCONNECT_MANIFEST_URL || new URL("/tonconnect-manifest.json", APP_URL).toString();

function short(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function Inner({ onAddress }: { onAddress: (a: string | null) => void }) {
  const address = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  useEffect(() => {
    onAddress(address || null);
  }, [address, onAddress]);

  if (!address) {
    return (
      <button
        onClick={() => tonConnectUI.openModal()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0098EA] py-3 font-bold text-white shadow-lg shadow-[#0098EA]/25 active:scale-[0.98]"
      >
        <Wallet2 className="h-4 w-4" /> Connect TON wallet
      </button>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-black/30 p-3">
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Connected wallet</div>
        <div className="truncate font-mono text-sm font-semibold">{short(address)}</div>
      </div>
      <button
        onClick={() => tonConnectUI.disconnect()}
        className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[11px] text-muted-foreground"
      >
        <LogOut className="h-3.5 w-3.5" /> Disconnect
      </button>
    </div>
  );
}

export default function TonWallet({ onAddress }: { onAddress: (a: string | null) => void }) {
  return (
    <TonConnectUIProvider manifestUrl={MANIFEST_URL}>
      <Inner onAddress={onAddress} />
    </TonConnectUIProvider>
  );
}
