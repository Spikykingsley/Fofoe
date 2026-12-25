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
  const lastCell = useRef(-1);
  live.current = { round, score };

  function clearRoundTimer() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }

  function windowMs(currentRound: number) {
    return Math.max(320, 950 - currentRound * 26);
  }

  function finish(finalScore: number) {
    if (ended.current) return;
    ended.current = true;
    clearRoundTimer();
    setCell(-1);
    onEnd(finalScore);
  }

  function next(currentRound: number, currentScore: number) {
    if (ended.current || pausedRef.current) return;
    clearRoundTimer();
    let nextCell = Math.floor(Math.random() * 9);
    if (nextCell === lastCell.current) nextCell = (nextCell + 1 + Math.floor(Math.random() * 8)) % 9;
    lastCell.current = nextCell;
    setCell(nextCell);
    setRound(currentRound);
    timer.current = setTimeout(() => finish(currentScore), windowMs(currentRound));
  }

  useEffect(() => {
    pausedRef.current = paused;
    if (ended.current) return;
    if (paused) {
      clearRoundTimer();
      setCell(-1);
    } else if (wasPaused.current) {
      wasPaused.current = false;
      next(live.current.round, live.current.score);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  const wasPaused = useRef(false);
  useEffect(() => {
    next(0, 0);
    return () => {
      ended.current = true;
      clearRoundTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track the transition separately so the first render does not restart a round.
  useEffect(() => {
    if (paused) wasPaused.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  function hit(index: number) {
    if (ended.current || pausedRef.current || cell < 0) return;
    if (index !== cell) {
      haptic("error");
      finish(score);
      return;
    }
    clearRoundTimer();
    haptic("light");
    const nextScore = score + 1;
    setScore(nextScore);
    next(round + 1, nextScore);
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
        {Array.from({ length: 9 }).map((_, index) => (
          <button
            key={index}
            onClick={() => hit(index)}
            disabled={paused || cell < 0}
            className={`aspect-square rounded-xl transition-colors disabled:cursor-default ${
              index === cell
                ? "bg-gradient-to-br from-primary to-accent shadow-[0_0_24px_oklch(0.72_0.19_45/0.6)]"
                : "bg-white/5"
            }`}
            aria-label={`cell ${index + 1}`}
          />
        ))}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        One miss ends the run. The target changes every hit and the window gets shorter.
      </p>
    </div>
  );
}
