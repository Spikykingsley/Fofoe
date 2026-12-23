// Math Storm — 45 seconds, 3 lives, escalating arithmetic.
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/hooks/useTelegram";

type Q = { text: string; answer: number; options: number[] };

function makeQ(level: number): Q {
  const hard = level > 6;
  const a = 2 + Math.floor(Math.random() * (hard ? 24 : 12));
  const b = 2 + Math.floor(Math.random() * (hard ? 14 : 9));
  const ops = hard ? ["+", "-", "×", "×"] : ["+", "-", "×"];
  const op = ops[Math.floor(Math.random() * ops.length)]!;
  const answer = op === "+" ? a + b : op === "-" ? a - b : a * b;
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    const delta = Math.max(1, Math.round(Math.abs(answer) * 0.15)) * (Math.random() < 0.5 ? -1 : 1);
    set.add(answer + delta + Math.floor(Math.random() * 5) - 2);
  }
  const options = [...set];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return { text: `${a} ${op} ${b}`, answer, options };
}

export function MathStorm({
  onEnd,
  paused = false,
}: {
  onEnd: (score: number) => void;
  paused?: boolean;
}) {
  const [q, setQ] = useState<Q>(() => makeQ(0));
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [left, setLeft] = useState(45);
  const ended = useRef(false);
  const scoreRef = useRef(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const id = setInterval(() => {
      if (pausedRef.current) return;
      setLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          if (!ended.current) {
            ended.current = true;
            onEnd(scoreRef.current);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      ended.current = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function answer(v: number) {
    if (ended.current || pausedRef.current) return;
    if (v === q.answer) {
      haptic("light");
      const s = score + 1;
      scoreRef.current = s;
      setScore(s);
      setQ(makeQ(s));
    } else {
      haptic("error");
      const l = lives - 1;
      setLives(l);
      if (l <= 0) {
        ended.current = true;
        onEnd(scoreRef.current);
        return;
      }
      setQ(makeQ(score));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          Correct: <span className="font-bold text-foreground tabular-nums">{score}</span>
        </span>
        <span>{"❤".repeat(Math.max(0, lives))}</span>
        <span className="tabular-nums">{left}s</span>
      </div>
      <div className="rounded-2xl bg-black/30 py-8 text-center text-4xl font-black tabular-nums">
        {q.text}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {q.options.map((o) => (
          <button
            key={o}
            onClick={() => answer(o)}
            className="rounded-xl bg-white/5 py-4 text-lg font-bold tabular-nums active:scale-[0.97]"
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
