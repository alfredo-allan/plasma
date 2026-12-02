"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bodies,
  Composite,
  Engine,
  Mouse,
  MouseConstraint,
  Query,
  Render,
  Runner,
  World,
  type Vector,
} from "matter-js";

type FooterPhysicsProps = {
  boardTextureURLs: string[];
  className?: string;
};

// Texturas dos shapes: 520x2000px, com o shape (500x1980) centralizado e
// 10px de margem transparente. Formato "popsicle" de shape de verdade:
// laterais retas e nose/tail numa curva mais longa e quadrada que um
// semicírculo (superelipse). O corpo físico usa EXATAMENTE o mesmo contorno
// (ver `deckOutline`), então visual e colisão batem.
const DECK_TEXTURE_WIDTH = 500; // largura do shape dentro da textura
const DECK_TEXTURE_LENGTH = 1980;
const DECK_CAP_RATIO = 0.64; // comprimento da curva do nose/tail ÷ largura
const DECK_CAP_EXPONENT = 2.7; // >2 = ponta mais "quadrada" (2 = elipse)
const BOARD_BODY_WIDTH = 78;
const SPRITE_SCALE = BOARD_BODY_WIDTH / DECK_TEXTURE_WIDTH;
const BOARD_BODY_LENGTH = DECK_TEXTURE_LENGTH * SPRITE_SCALE;

/** Contorno do shape (convexo), centrado em (0,0), em px do corpo físico */
function deckOutline(steps = 14): Vector[] {
  const a = BOARD_BODY_WIDTH / 2;
  const cap = DECK_CAP_RATIO * BOARD_BODY_WIDTH;
  const half = BOARD_BODY_LENGTH / 2 - cap;
  const e = 2 / DECK_CAP_EXPONENT;
  const pts: Vector[] = [];
  for (const end of [-1, 1]) {
    for (let k = 0; k <= steps; k++) {
      const t = (Math.PI * k) / steps;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const x = a * Math.sign(c) * Math.abs(c) ** e;
      const y = half + cap * Math.abs(s) ** e;
      pts.push({ x: end === -1 ? x : -x, y: end * y });
    }
  }
  return pts;
}

export function FooterPhysics({
  boardTextureURLs = [],
  className,
}: FooterPhysicsProps) {
  // The div we'll inject our canvas into
  const scene = useRef<HTMLDivElement>(null);
  // Engine handles the physics simulations
  const engine = useRef(Engine.create());
  // Intersection Observer state
  const [inView, setInView] = useState(false);
  // We show fewer boards on mobile
  const [isMobile, setIsMobile] = useState(false);

  // Handle mobile detection
  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== "undefined") {
        setIsMobile(window.matchMedia("(max-width: 768px)").matches);
      }
    };

    handleResize(); // Run on mount
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Fewer boards on mobile
  const limitedBoardTextures = isMobile
    ? boardTextureURLs.slice(0, 3)
    : boardTextureURLs;

  // Intersection Observer to start/stop the physics simulation
  useEffect(() => {
    const currentScene = scene.current;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { threshold: 0.5 } // Trigger at 50% so users see the boards drop
    );

    if (currentScene) observer.observe(currentScene);

    return () => {
      if (currentScene) observer.unobserve(currentScene);
    };
  }, []);

  useEffect(() => {
    if (!scene.current || !inView) return;

    // If the user prefers reduced motion, don't run the physics simulation
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const cw = scene.current.clientWidth;
    const ch = scene.current.clientHeight;

    engine.current.gravity.y = 0.5; // Gravity on vertical axis

    // Create Matter.js renderer
    const render = Render.create({
      element: scene.current, // attach to our scene div
      engine: engine.current,
      options: {
        width: cw,
        height: ch,
        pixelRatio: window.devicePixelRatio,
        wireframes: false,
        background: "transparent",
      },
    });

    // Add boundaries to the scene
    let boundaries = createBoundaries(cw, ch);
    World.add(engine.current.world, boundaries);

    // Add mouse interaction for dragging boards
    const mouse = Mouse.create(render.canvas);
    const canvas = render.canvas;
    // @ts-expect-error - matter.js has incorrect types
    canvas.removeEventListener("wheel", mouse.mousewheel);

    // TOQUE (celular): o Matter.js escuta touchstart/touchmove no canvas
    // inteiro e chama preventDefault - como a seção ocupa quase a tela
    // toda, o dedo nunca conseguia rolar a página (ficava "preso" aqui).
    // Agora: o toque só vira arrasto se COMEÇAR em cima de um shape; em
    // qualquer outro lugar, a página rola normalmente.
    // @ts-expect-error - matter.js has incorrect types
    canvas.removeEventListener("touchstart", mouse.mousedown);
    // @ts-expect-error - matter.js has incorrect types
    canvas.removeEventListener("touchmove", mouse.mousemove);
    // @ts-expect-error - matter.js has incorrect types
    canvas.removeEventListener("touchend", mouse.mouseup);
    let touchDragging = false;
    const mouseHandlers = mouse as unknown as Record<"mousedown" | "mousemove" | "mouseup", (e: Event) => void>;
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      const rect = canvas.getBoundingClientRect();
      const point = { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
      const boards = Composite.allBodies(engine.current.world).filter((body) => !body.isStatic);
      if (Query.point(boards, point).length === 0) return; // toque no vazio: deixa rolar
      touchDragging = true;
      mouseHandlers.mousedown(event);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (touchDragging) mouseHandlers.mousemove(event);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!touchDragging) return;
      touchDragging = false;
      mouseHandlers.mouseup(event);
    };
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);

    const mouseConstraint = MouseConstraint.create(engine.current, {
      mouse,
      constraint: {
        stiffness: 0.2,
        render: { visible: false },
      },
    });
    World.add(engine.current.world, mouseConstraint);

    window.addEventListener("resize", onResize);

    function onResize() {
      if (!scene.current) return;

      const cw = scene.current.clientWidth;
      const ch = scene.current.clientHeight;

      // Update canvas and renderer dimensions
      render.canvas.width = cw;
      render.canvas.height = ch;
      render.options.width = cw;
      render.options.height = ch;
      Render.setPixelRatio(render, window.devicePixelRatio);

      World.remove(engine.current.world, boundaries);
      boundaries = createBoundaries(cw, ch);
      World.add(engine.current.world, boundaries);
    }

    // Create walls/boundaries around the scene to keep boards in
    function createBoundaries(width: number, height: number) {
      return [
        Bodies.rectangle(width / 2, -10, width, 20, { isStatic: true }), // Top
        Bodies.rectangle(-10, height / 2, 20, height, { isStatic: true }), // Left
        Bodies.rectangle(width / 2, height + 10, width, 20, { isStatic: true }), // Bottom
        Bodies.rectangle(width + 10, height / 2, 20, height, {
          isStatic: true,
        }), // Right
      ];
    }

    // Runner manages the animation loop and updates engine 60 times per second
    const runner = Runner.create();
    Runner.run(runner, engine.current);
    Render.run(render);

    const currentEngine = engine.current;

    // Clean up
    return () => {
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);

      Render.stop(render);
      Runner.stop(runner);
      if (currentEngine) {
        World.clear(currentEngine.world, false);
        Engine.clear(currentEngine);
      }
      render.canvas.remove();
      render.textures = {};
    };
  }, [inView]);

  // Add boards to the scene
  useEffect(() => {
    if (!scene.current || !inView) return;

    const world = engine.current.world;
    const cw = scene.current.clientWidth;
    const ch = scene.current.clientHeight;

    const boards = limitedBoardTextures.map((texture) => {
      // Randomize board position and rotation
      const x = Math.random() * cw;
      const y = Math.random() * (ch / 2 - 100) + 50;
      const rotation = ((Math.random() * 100 - 50) * Math.PI) / 180;

      // Contorno de shape de verdade (convexo, então não precisa de poly-decomp)
      return Bodies.fromVertices(x, y, [deckOutline()], {
        angle: rotation,
        restitution: 0.8, // Bounciness
        friction: 0.005, // minimal friction
        render: {
          sprite: {
            texture,
            xScale: SPRITE_SCALE, // mesma escala nos dois eixos - o shape não deforma
            yScale: SPRITE_SCALE,
          },
        },
      });
    });

    if (boards.length > 0) {
      World.add(engine.current.world, boards); // Add boards to the world
    }

    return () => {
      World.remove(world, boards);
    };
  }, [limitedBoardTextures, inView]);

  return <div ref={scene} className={className} />;
}
