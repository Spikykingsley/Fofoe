// Dodge Storm — drag to survive an accelerating hail of blocks.
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/hooks/useTelegram";

type Block = { id: number; x: number; y: number; w: number; v: number };

export function DodgeStorm({
  onEnd,
  paused = false,
}: {
  onEnd: (score: number) => void;
  paused?: boolean;
}) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const [playerX, setPlayerX] = useState(50);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [score, setScore] = useState(0);
  const px = useRef(50);
  const scoreRef = useRef(0);
  const ended = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let spawn = 0;
    let id = 0;
    let list: Block[] = [];

    const loop = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      if (ended.current) return;
      if (pausedRef.current) {
        raf = requestAnimationFrame(loop);
        return;
      }
      spawn += dt;
      const difficulty = 1 + scoreRef.current * 0.06;
      if (spawn > Math.max(220, 620 - scoreRef.current * 14)) {
        spawn = 0;
        const w = 12 + Math.random() * 16;
        list.push({ id: id++, x: Math.random() * (100 - w), y: -12, w, v: 0.028 * difficulty });
      }
      let dead = false;
      list = list.filter((b) => {
        b.y += b.v * dt * 100;
        if (b.y > 86 && b.y < 100) {
          if (px.current + 7 > b.x && px.current - 7 < b.x + b.w) dead = true;
        }
        if (b.y > 108) {
          scoreRef.current += 1;
          setScore(scoreRef.current);
          return false;
        }
        return true;
      });
      setBlocks([...list]);
      if (dead) {
        ended.current = true;
        haptic("error");
        onEnd(scoreRef.current);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      ended.current = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function move(clientX: number) {
    const el = areaRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pct = Math.max(7, Math.min(93, ((clientX - r.left) / r.width) * 100));
    px.current = pct;
    setPlayerX(pct);
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          Dodged: <span className="font-bold text-foreground tabular-nums">{score}</span>
        </span>
        <span>Drag to move</span>
      </div>
      <div
        ref={areaRef}
        onPointerDown={(e) => move(e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons || e.pointerType === "touch") move(e.clientX);
        }}
        onTouchMove={(e) => move(e.touches[0]!.clientX)}
        className="relative h-72 touch-none overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10"
      >
        {blocks.map((b) => (
          <div
            key={b.id}
            className="absolute rounded bg-gradient-to-b from-destructive to-destructive/50"
            style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: "7%" }}
          />
        ))}
        <div
          className="absolute bottom-2 h-5 w-[14%] -translate-x-1/2 rounded-full bg-gradient-to-br from-primary to-accent shadow-[0_0_18px_oklch(0.72_0.19_45/0.7)]"
          style={{ left: `${playerX}%` }}
        />
      </div>
      <p className="text-center text-[11px] text-muted-foreground">One hit ends the run.</p>
    </div>
  );
}
