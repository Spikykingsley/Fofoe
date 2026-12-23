// Memory Vault — repeat an ever-growing colour sequence. One mistake ends it.
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/hooks/useTelegram";

const PADS = [
  "from-primary to-accent",
  "from-emerald-400 to-teal-500",
  "from-sky-400 to-indigo-500",
  "from-fuchsia-400 to-purple-600",
];

export function MemoryVault({
  onEnd,
  paused = false,
}: {
  onEnd: (score: number) => void;
  paused?: boolean;
}) {
  const [seq, setSeq] = useState<number[]>([]);
  const [flash, setFlash] = useState(-1);
  const [showing, setShowing] = useState(true);
  const [step, setStep] = useState(0);
  const ended = useRef(false);
  const pausedRef = useRef(paused);
  const wasPaused = useRef(false);
  pausedRef.current = paused;

  // After an ad break, replay the current sequence so nothing was missed.
  useEffect(() => {
    if (paused) {
      wasPaused.current = true;
      return;
    }
    if (wasPaused.current && !ended.current) {
      wasPaused.current = false;
      setSeq((s) => [...s]);
    }
  }, [paused]);

  useEffect(() => {
    setSeq([Math.floor(Math.random() * 4)]);
    return () => {
      ended.current = true;
    };
  }, []);

  useEffect(() => {
    if (!seq.length || ended.current) return;
    setShowing(true);
    let i = 0;
    const speed = Math.max(280, 620 - seq.length * 25);
    const id = setInterval(() => {
      if (ended.current) return clearInterval(id);
      if (pausedRef.current) return;
      setFlash(seq[i]!);
      setTimeout(() => setFlash(-1), speed * 0.55);
      i += 1;
      if (i >= seq.length) {
        clearInterval(id);
        setTimeout(() => {
          setShowing(false);
          setStep(0);
        }, speed);
      }
    }, speed);
    return () => clearInterval(id);
  }, [seq]);

  function press(i: number) {
    if (showing || ended.current || pausedRef.current) return;
    if (seq[step] !== i) {
      haptic("error");
      ended.current = true;
      onEnd(seq.length - 1);
      return;
    }
    haptic("light");
    setFlash(i);
    setTimeout(() => setFlash(-1), 140);
    if (step + 1 === seq.length) {
      setTimeout(() => {
        if (ended.current) return;
        setSeq((s) => [...s, Math.floor(Math.random() * 4)]);
      }, 420);
    } else {
      setStep(step + 1);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          Level: <span className="font-bold text-foreground tabular-nums">{seq.length}</span>
        </span>
        <span>{showing ? "Watch…" : "Your turn"}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {PADS.map((c, i) => (
          <button
            key={i}
            onClick={() => press(i)}
            className={`aspect-square rounded-2xl bg-gradient-to-br ${c} transition-opacity ${
              flash === i ? "opacity-100" : "opacity-25"
            }`}
            aria-label={`pad ${i + 1}`}
          />
        ))}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        Score = the longest sequence you repeat perfectly.
      </p>
    </div>
  );
}
