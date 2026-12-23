// Reflex Rush — tap the lit cell before the shrinking window closes.
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/hooks/useTelegram";

export function ReflexRush({
  onEnd,
  paused = false,
}: {
  onEnd: (score: number) => void;
  paused?: boolean;
}) {
  const [cell, setCell] = useState(-1);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ended = useRef(false);
  const pausedRef = useRef(paused);
  const live = useRef({ round: 0, score: 0 });
  live.current = { round, score };

  const wasPaused = useRef(false);
  // Ad break: stop the countdown while paused, then give a fresh window.
  useEffect(() => {
    pausedRef.current = paused;
    if (ended.current) return;
    if (paused) {
      wasPaused.current = true;
      if (timer.current) clearTimeout(timer.current);
      setCell(-1);
    } else if (wasPaused.current) {
      wasPaused.current = false;
      next(live.current.round, live.current.score);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  function windowMs(r: number) {
    return Math.max(280, 900 - r * 28);
  }

  function next(r: number, s: number) {
    if (ended.current || pausedRef.current) return;
    const idx = Math.floor(Math.random() * 9);
    setCell(idx);
    setRound(r);
    timer.current = setTimeout(() => {
      finish(s);
    }, windowMs(r));
  }

  function finish(s: number) {
    if (ended.current) return;
    ended.current = true;
    if (timer.current) clearTimeout(timer.current);
    setCell(-1);
    onEnd(s);
  }

  useEffect(() => {
    next(0, 0);
    return () => {
      ended.current = true;
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function hit(i: number) {
    if (ended.current || pausedRef.current) return;
    if (i !== cell) {
      haptic("error");
      finish(score);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    haptic("light");
    const s = score + 1;
    setScore(s);
    next(round + 1, s);
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          Hits: <span className="font-bold text-foreground tabular-nums">{score}</span>
        </span>
        <span>Window: {windowMs(round)}ms</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 9 }).map((_, i) => (
          <button
            key={i}
            onPointerDown={() => hit(i)}
            className={`aspect-square rounded-xl transition-colors ${
              i === cell
                ? "bg-gradient-to-br from-primary to-accent shadow-[0_0_24px_oklch(0.72_0.19_45/0.6)]"
                : "bg-white/5"
            }`}
            aria-label={`cell ${i + 1}`}
          />
        ))}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        One miss ends the run. The window shrinks every hit.
      </p>
    </div>
  );
}
