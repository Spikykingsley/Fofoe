// Dodge Storm — move left and right to avoid the falling blocks.
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/hooks/useTelegram";

type Block = { id: number; x: number; y: number; w: number; speed: number };

export function DodgeStorm({
  onEnd,
  paused = false,
}: {
  onEnd: (score: number) => void;
  paused?: boolean;
}) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const pointerId = useRef<number | null>(null);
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
      // Use elapsed milliseconds directly. A small cap prevents a background-tab
      // resume from teleporting obstacles across the play area.
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      if (ended.current) return;
      if (pausedRef.current) {
        raf = requestAnimationFrame(loop);
        return;
      }

      spawn += dt;
      const difficulty = Math.min(1.7, 1 + scoreRef.current * 0.012);
      const spawnEvery = Math.max(720, 1050 - scoreRef.current * 5);
      if (spawn >= spawnEvery) {
        spawn -= spawnEvery;
        const w = 12 + Math.random() * 12;
        list.push({
          id: id++,
          x: Math.random() * (100 - w),
          y: -8,
          // Percent of the playfield per millisecond: about 12%/second
          // at the start, increasing gradually as the score rises.
          speed: 0.012 * difficulty,
        });
      }

      const areaHeight = areaRef.current?.clientHeight ?? 288;
      const playerTop = ((areaHeight - 8 - 20) / areaHeight) * 100;
      const playerBottom = ((areaHeight - 8) / areaHeight) * 100;
      let dead = false;

      list = list.filter((block) => {
        const previousY = block.y;
        block.y += block.speed * dt;

        // Swept vertical collision: detects a block crossing the player between
        // animation frames, even if the phone briefly drops frames.
        const overlapsVertically =
          previousY < playerBottom && block.y + 7 > playerTop;
        const overlapsHorizontally =
          px.current + 7 > block.x && px.current - 7 < block.x + block.w;
        if (overlapsVertically && overlapsHorizontally) dead = true;

        if (block.y > 108) {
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
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const pct = Math.max(7, Math.min(93, ((clientX - rect.left) / rect.width) * 100));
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
        onPointerDown={(e) => {
          pointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e.clientX);
        }}
        onPointerMove={(e) => {
          if (pointerId.current === e.pointerId) move(e.clientX);
        }}
        onPointerUp={(e) => {
          if (pointerId.current === e.pointerId) pointerId.current = null;
        }}
        onPointerCancel={() => {
          pointerId.current = null;
        }}
        className="relative h-72 touch-none select-none overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10"
      >
        {blocks.map((block) => (
          <div
            key={block.id}
            className="absolute rounded bg-gradient-to-b from-destructive to-destructive/50"
            style={{ left: `${block.x}%`, top: `${block.y}%`, width: `${block.w}%`, height: "7%" }}
          />
        ))}
        <div
          className="absolute bottom-2 h-5 w-[14%] -translate-x-1/2 rounded-full bg-gradient-to-br from-primary to-accent shadow-[0_0_18px_oklch(0.72_0.19_45/0.7)]"
          style={{ left: `${playerX}%` }}
        />
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        Avoid the falling blocks. They fall more slowly at first and speed up gradually. One hit ends the run.
      </p>
    </div>
  );
}
