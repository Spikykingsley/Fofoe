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
  const left = op === "-" ? Math.max(a, b) : a;
  const right = op === "-" ? Math.min(a, b) : b;
  const answer = op === "+" ? left + right : op === "-" ? left - right : left * right;
  const options = new Set<number>([answer]);
  let attempts = 0;
  while (options.size < 4 && attempts < 40) {
    attempts += 1;
    const spread = Math.max(2, Math.ceil(Math.abs(answer) * 0.18));
    const distractor = Math.max(0, answer + Math.floor(Math.random() * (spread * 2 + 1)) - spread);
    if (distractor !== answer) options.add(distractor);
  }
  for (let candidate = 0; options.size < 4; candidate += 1) {
    if (candidate !== answer) options.add(candidate);
  }
  const shuffled = [...options];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap]!, shuffled[index]!];
  }
  return { text: `${left} ${op} ${right}`, answer, options: shuffled };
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
  const livesRef = useRef(3);
  const pausedRef = useRef(paused);
  const answerLock = useRef(false);
  pausedRef.current = paused;

  function finish() {
    if (ended.current) return;
    ended.current = true;
    onEnd(scoreRef.current);
  }

  useEffect(() => {
    const interval = setInterval(() => {
      if (pausedRef.current || ended.current) return;
      setLeft((remaining) => {
        if (remaining <= 1) {
          clearInterval(interval);
          finish();
          return 0;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => {
      ended.current = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function answer(value: number) {
    if (ended.current || pausedRef.current || answerLock.current) return;
    answerLock.current = true;
    window.setTimeout(() => {
      answerLock.current = false;
    }, 100);

    if (value === q.answer) {
      haptic("light");
      const nextScore = scoreRef.current + 1;
      scoreRef.current = nextScore;
      setScore(nextScore);
      setQ(makeQ(nextScore));
      return;
    }

    haptic("error");
    const nextLives = livesRef.current - 1;
    livesRef.current = nextLives;
    setLives(nextLives);
    if (nextLives <= 0) {
      finish();
      return;
    }
    setQ(makeQ(scoreRef.current));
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
        {q.options.map((option) => (
          <button
            key={option}
            onClick={() => answer(option)}
            disabled={paused || ended.current}
            className="rounded-xl bg-white/5 py-4 text-lg font-bold tabular-nums active:scale-[0.97] disabled:opacity-60"
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
