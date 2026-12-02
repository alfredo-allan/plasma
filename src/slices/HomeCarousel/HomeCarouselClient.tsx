"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { HomeSlide, SlideTheme } from "@/lib/shop/home";
import { SCRIBBLE_PATH } from "./scribblePath";
import { InterestBadge } from "@/components/shop/InterestBadge";

const AUTOPLAY_MS = 6500;

/** Painel de texto em cada cor da marca (texto escuro/claro conforme o fundo) */
const THEME: Record<SlideTheme, { panel: string; text: string; muted: string; scribble: string; tag: string }> = {
  Orange: { panel: "bg-brand-orange", text: "text-black", muted: "text-black/75", scribble: "#DD3726", tag: "bg-black text-white" },
  Blue: { panel: "bg-brand-blue", text: "text-white", muted: "text-white/85", scribble: "#4876ff", tag: "bg-white text-black" },
  Navy: { panel: "bg-brand-navy", text: "text-white", muted: "text-white/80", scribble: "#2e3192", tag: "bg-brand-plasma text-white" },
  Lime: { panel: "bg-[#d9f154]", text: "text-black", muted: "text-black/75", scribble: "#9bb51f", tag: "bg-black text-white" },
  Pink: { panel: "bg-brand-pink", text: "text-black", muted: "text-black/70", scribble: "#DD3726", tag: "bg-brand-plasma text-white" },
};

/**
 * Carrossel com a cara da Plasma: card de borda preta grossa e sombra
 * sólida (igual aos botões recortados), foto em cima do rabisco vermelho e
 * painel de texto na cor da marca escolhida no painel.
 *
 * - Celular: foto em cima, texto embaixo; arrasta com o dedo.
 * - Tablet/desktop: foto e texto lado a lado; setas e teclado (← →).
 * - Troca sozinho a cada 6,5 s - pausa com o mouse em cima, com foco num
 *   controle, com a aba escondida ou no botão de pausa. Quem pediu menos
 *   movimento no sistema não tem autoplay nem animação.
 */
export function HomeCarouselClient({ slides }: { slides: HomeSlide[] }) {
  const [index, setIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const [dragDx, setDragDx] = useState(0);
  const count = slides.length;
  const multiple = count > 1;
  const playing = multiple && !userPaused && !hovering && !focused && !reducedMotion && !tabHidden;

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      mq.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [playing, index, go]);

  function onPointerDown(e: React.PointerEvent) {
    if (!multiple || e.pointerType === "mouse") return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dragDx) < 8) return; // rolagem vertical: deixa a página rolar
    setDragDx(dx);
  }
  function onPointerEnd() {
    if (!drag.current) return;
    if (dragDx < -50) go(index + 1);
    else if (dragDx > 50) go(index - 1);
    drag.current = null;
    setDragDx(0);
  }

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Destaques da Plasma"
      className="mx-auto w-full max-w-6xl"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
    >
      {/* card com borda preta + sombra sólida */}
      <div className="relative border-4 border-black bg-black shadow-[8px_8px_0_0_#DD3726] sm:shadow-[12px_12px_0_0_#DD3726]">
        <div
          className="overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          style={{ touchAction: "pan-y" }}
        >
          <div
            className={clsx("flex", !reducedMotion && dragDx === 0 && "transition-transform duration-700 ease-[cubic-bezier(.77,0,.18,1)]")}
            style={{ transform: `translateX(calc(${-index * 100}% + ${dragDx}px))` }}
          >
            {slides.map((slide, i) => (
              <Slide key={slide.id} slide={slide} active={i === index} position={i + 1} total={count} eager={i === 0} />
            ))}
          </div>
        </div>
      </div>

      {multiple && (
        <div className="mt-8 flex items-center gap-3 sm:gap-5">
          <ControlButton label="Slide anterior" onClick={() => go(index - 1)}>
            <ArrowLeft className="size-5" />
          </ControlButton>

          {/* progresso: um traço por slide, o atual enche durante o autoplay */}
          <div className="flex flex-1 items-center gap-1.5 sm:gap-2" role="tablist" aria-label="Escolher slide">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`${i + 1}: ${slide.title}`}
                onClick={() => go(i)}
                className="group relative h-3 flex-1 py-1"
              >
                <span className="block h-1 w-full overflow-hidden bg-white/20 transition-colors group-hover:bg-white/40">
                  <span
                    key={`${i}-${index}-${playing}`}
                    className={clsx("block h-full bg-brand-plasma", i < index && "w-full", i > index && "w-0")}
                    style={
                      i === index
                        ? playing
                          ? { width: "0%", animation: `plasma-carousel-fill ${AUTOPLAY_MS}ms linear forwards` }
                          : { width: "100%" }
                        : undefined
                    }
                  />
                </span>
              </button>
            ))}
          </div>

          <span className="hidden font-sans tabular-nums text-white/80 sm:inline ~text-base/lg" aria-hidden>
            {String(index + 1).padStart(2, "0")}
            <span className="text-white/40"> / {String(count).padStart(2, "0")}</span>
          </span>

          {!reducedMotion && (
            <ControlButton label={userPaused ? "Retomar troca automática" : "Pausar troca automática"} onClick={() => setUserPaused((p) => !p)} subtle>
              {userPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </ControlButton>
          )}
          <ControlButton label="Próximo slide" onClick={() => go(index + 1)}>
            <ArrowRight className="size-5" />
          </ControlButton>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {`Slide ${index + 1} de ${count}: ${slides[index]?.title}`}
      </p>

      <style>{`@keyframes plasma-carousel-fill { from { width: 0% } to { width: 100% } }`}</style>
    </section>
  );
}

function Slide({ slide, active, position, total, eager }: { slide: HomeSlide; active: boolean; position: number; total: number; eager: boolean }) {
  const theme = THEME[slide.theme] ?? THEME.Orange;
  return (
    <article
      role="group"
      aria-roledescription="slide"
      aria-label={`${position} de ${total}`}
      aria-hidden={!active}
      inert={!active}
      className="grid w-full shrink-0 grid-cols-1 md:grid-cols-[1.1fr_1fr]"
    >
      {/* foto em cima do rabisco */}
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-brand-gray bg-texture md:aspect-auto md:min-h-[26rem] lg:min-h-[30rem]">
        {slide.badge && <InterestBadge label={slide.badge} size="lg" className="absolute left-5 top-5 z-10" />}
        <svg viewBox="0 0 166 306" preserveAspectRatio="none" className="absolute inset-[8%] h-[84%] w-[84%]" aria-hidden>
          <path
            d={SCRIBBLE_PATH}
            filter="url(#scribble)"
            stroke={theme.scribble}
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            className="opacity-60 [stroke-dasharray:1700] motion-safe:transition-[stroke-dashoffset] motion-safe:duration-[1400ms] motion-safe:ease-out"
            style={{ strokeDashoffset: active ? 0 : 1700 }}
          />
        </svg>
        <Image
          src={slide.image}
          alt={slide.title}
          fill
          sizes="(min-width: 1152px) 600px, (min-width: 768px) 52vw, 100vw"
          priority={eager}
          className={clsx(
            "object-contain p-[7%] drop-shadow-[0_18px_22px_rgba(0,0,0,.25)] motion-safe:transition-transform motion-safe:duration-[1200ms] motion-safe:ease-out",
            active ? "scale-100" : "scale-90",
          )}
        />
      </div>

      {/* painel de texto na cor da marca */}
      <div className={clsx("relative flex flex-col justify-center gap-4 border-t-4 border-black p-6 sm:p-8 md:border-l-4 md:border-t-0 lg:p-12", theme.panel, theme.text)}>
        <span className={clsx("self-start px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em]", theme.tag)}>{slide.kicker}</span>
        <h3 className="font-sans uppercase leading-[0.95] ~text-3xl/5xl [text-wrap:balance]">{slide.title}</h3>
        {slide.description && <p className={clsx("max-w-md text-sm leading-relaxed sm:text-base", theme.muted)}>{slide.description}</p>}
        {slide.href && (
          <Link
            href={slide.href}
            className="button-cutout group mt-2 inline-flex items-center gap-3 self-start bg-black px-6 py-3 font-bold text-white transition-colors hover:bg-brand-plasma ~text-base/lg"
          >
            {slide.buttonLabel}
            <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
          </Link>
        )}
        <span aria-hidden className="pointer-events-none absolute bottom-4 right-5 font-sans opacity-20 ~text-5xl/7xl">
          {String(position).padStart(2, "0")}
        </span>
      </div>
    </article>
  );
}

function ControlButton({ label, onClick, children, subtle }: { label: string; onClick: () => void; children: React.ReactNode; subtle?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={clsx(
        "flex shrink-0 items-center justify-center border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-plasma",
        subtle ? "size-10 border-white/40 text-white/80 hover:border-white hover:text-white" : "size-12 border-white bg-white text-black hover:border-brand-plasma hover:bg-brand-plasma hover:text-white",
      )}
    >
      {children}
    </button>
  );
}
