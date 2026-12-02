"use client";

import { useEffect, useMemo, useState } from "react";
import s from "./contato.module.css";

/**
 * Abertura de terror da página Contato: o mascote espreita, avança na tela
 * e "cospe" sangue + gosma tóxica que escorre. Gerado em SVG na hora (com
 * semente fixa - sempre igual), então é leve e nítido em qualquer tela.
 * ~4s; botão "Pular"; quem pede menos movimento não vê (CSS).
 */
const COLORS = [
  { fill: "#8a0b07", shine: "#c4140f" },
  { fill: "#b3120f", shine: "#e0281f" },
  { fill: "#6d0704", shine: "#a5100c" },
  { fill: "#5f9e2a", shine: "#a8dc4a" }, // gosma tóxica
  { fill: "#7fbf3a", shine: "#c8f06a" },
];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function blob(cx: number, cy: number, r: number, rand: () => number) {
  const n = 16;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    const rr = r * (0.62 + rand() * 0.55) * (rand() < 0.18 ? 1.35 : 1);
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  });
  let d = "";
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    d += i === 0 ? `M${mx.toFixed(1)},${my.toFixed(1)}` : "";
    d += `Q${x2.toFixed(1)},${y2.toFixed(1)} ${((x2 + pts[(i + 2) % n][0]) / 2).toFixed(1)},${((y2 + pts[(i + 2) % n][1]) / 2).toFixed(1)}`;
  }
  return d + "Z";
}

type Splat = { d: string; color: (typeof COLORS)[number]; delay: number; drops: { x: number; y: number; r: number }[]; drips: { x: number; y: number; w: number; h: number; delay: number }[]; shine: { x: number; y: number; rx: number; ry: number } };

function makeSplats(w: number, h: number): Splat[] {
  const rand = rng(666);
  const base = Math.min(w, h);
  const out: Splat[] = [];
  const count = w < 640 ? 11 : 16;
  for (let i = 0; i < count; i++) {
    // o cuspe sai da "boca" (centro) e se espalha, mais denso no meio
    const ang = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.7) * 0.55;
    const cx = w / 2 + Math.cos(ang) * dist * w;
    const cy = h * 0.46 + Math.sin(ang) * dist * h * 0.8;
    const r = base * (0.04 + rand() * (i < 4 ? 0.16 : 0.09));
    const color = COLORS[i % 5 === 3 || i % 7 === 4 ? 3 + (i % 2) : Math.floor(rand() * 3)];
    const drops = Array.from({ length: 6 + Math.floor(rand() * 8) }, () => {
      const a = rand() * Math.PI * 2;
      const dd = r * (1.2 + rand() * 1.6);
      return { x: cx + Math.cos(a) * dd, y: cy + Math.sin(a) * dd, r: r * (0.05 + rand() * 0.14) };
    });
    const drips = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({
      x: cx + (rand() - 0.5) * r * 1.1,
      y: cy + r * 0.3,
      w: r * (0.12 + rand() * 0.14),
      h: base * (0.12 + rand() * 0.45),
      delay: 1.35 + rand() * 0.5,
    }));
    out.push({
      d: blob(cx, cy, r, rand),
      color,
      delay: 1.1 + rand() * 0.22,
      drops,
      drips,
      shine: { x: cx - r * 0.25, y: cy - r * 0.3, rx: r * 0.28, ry: r * 0.14 },
    });
  }
  return out;
}

export function SpitIntro({ onDone }: { onDone: () => void }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    setSize({ w: window.innerWidth, h: window.innerHeight });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(onDone, 4100);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [onDone]);

  const splats = useMemo(() => (size ? makeSplats(size.w, size.h) : []), [size]);

  // Antes do JS carregar: só uma tela preta parada. As animações (CSS) só
  // nascem junto com o SVG - senão o "cuspe" chegava atrasado.
  if (!size) return <div className="fixed inset-0 z-[80] bg-black" aria-hidden />;

  return (
    <div className={s.overlay} role="presentation">
      <div className={s.shake}>
        {/* eslint-disable-next-line @next/next/no-img-element -- quadro da animação; já pré-carregado na página Sobre */}
        <img src="/sobre/plasma-revolta.webp" alt="" className={s.mascot} />

        {(
          <svg className={s.goo} viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden>
            {splats.map((sp, i) => (
              <g key={i}>
                {sp.drips.map((dr, j) => (
                  <path
                    key={j}
                    className={s.drip}
                    style={{ animationDelay: `${dr.delay}s` }}
                    fill={sp.color.fill}
                    d={`M${dr.x - dr.w / 2},${dr.y}h${dr.w}v${dr.h}a${dr.w / 2},${dr.w / 2} 0 0 1 ${-dr.w},0z`}
                  />
                ))}
                <g className={s.splat} style={{ animationDelay: `${sp.delay}s` }}>
                  <path d={sp.d} fill={sp.color.fill} />
                  {sp.drops.map((dp, j) => (
                    <circle key={j} cx={dp.x} cy={dp.y} r={dp.r} fill={sp.color.fill} />
                  ))}
                  <ellipse cx={sp.shine.x} cy={sp.shine.y} rx={sp.shine.rx} ry={sp.shine.ry} fill={sp.color.shine} opacity={0.55} />
                </g>
              </g>
            ))}
          </svg>
        )}

        <div className={s.scareText}>
          <span className="font-sans uppercase ~text-4xl/7xl">Queria contato?</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onDone}
        className={`${s.skip} border-2 border-white/40 bg-black/60 px-4 py-2 font-mono text-xs uppercase tracking-[0.25em] text-white/80 hover:border-white hover:text-white`}
      >
        Pular ▸
      </button>
    </div>
  );
}
