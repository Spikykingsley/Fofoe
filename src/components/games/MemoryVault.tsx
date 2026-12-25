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
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  pausedRef.current = paused;

  function clearTimers() {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
  }

  function schedule(callback: () => void, delay: number) {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      callback();
    }, delay);
    timers.current.add(timer);
  }

  useEffect(() => {
    setSeq([Math.floor(Math.random() * 4)]);
    return () => {
      ended.current = true;
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every pause cancels every pending flash. On resume, the whole current
  // sequence is replayed from the beginning so no input is lost.
  useEffect(() => {
    clearTimers();
    setFlash(-1);
    if (paused || !seq.length || ended.current) {
      if (paused) setShowing(true);
      return;
    }

    setShowing(true);
    setStep(0);
    const speed = Math.max(320, 680 - seq.length * 22);
    seq.forEach((pad, index) => {
      const start = (index + 1) * speed;
      schedule(() => {
        if (pausedRef.current || ended.current) return;
        setFlash(pad);
        schedule(() => setFlash(-1), speed * 0.55);
      }, start);
    });
    schedule(() => {
      if (pausedRef.current || ended.current) return;
      setFlash(-1);
      setShowing(false);
      setStep(0);
    }, (seq.length + 1) * speed);

    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, paused]);

  function press(index: number) {
    if (showing || ended.current || pausedRef.current) return;
    if (seq[step] !== index) {
      haptic("error");
      ended.current = true;
      clearTimers();
      onEnd(Math.max(0, seq.length - 1));
      return;
    }

    haptic("light");
    setFlash(index);
    schedule(() => setFlash(-1), 140);

    if (step + 1 === seq.length) {
      setShowing(true);
      schedule(() => {
        if (ended.current || pausedRef.current) return;
        setSeq((current) => [...current, Math.floor(Math.random() * 4)]);
      }, 420);
    } else {
      setStep((current) => current + 1);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          Level: <span className="font-bold text-foreground tabular-nums">{seq.length}</span>
        </span>
        <span>{paused ? "Paused" : showing ? "Watch…" : "Your turn"}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {PADS.map((className, index) => (
          <button
            key={index}
            onClick={() => press(index)}
            disabled={paused || showing}
            className={`aspect-square rounded-2xl bg-gradient-to-br ${className} transition-opacity disabled:cursor-default ${
              flash === index ? "opacity-100" : "opacity-25"
            }`}
            aria-label={`pad ${index + 1}`}
          />
        ))}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        Score = the longest sequence you repeat perfectly.
      </p>
    </div>
  );
}
