import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/components/ui/component-utils";
import { ArtPath, PaperShadowFilter } from "./PaperMiniScene";
import { sceneArt, type SceneArtName } from "./scene-art";

/* Back-to-front layers of the hero scene with their parallax travel (px) as
   the scene scrolls out. Far layers travel further, so they read as distant. */
type SceneLayer = { name: SceneArtName; fill: string; travel: number; only?: "day" | "night" };

const HERO_LAYERS: ReadonlyArray<SceneLayer> = [
  { name: "sun", fill: "var(--color-scene-sun)", travel: 70 },
  { name: "cloudA", fill: "var(--color-scene-cloud)", travel: 56 },
  { name: "cloudB", fill: "var(--color-scene-cloud)", travel: 60 },
  { name: "hillsFar", fill: "var(--color-scene-hill-far)", travel: 40 },
  { name: "townFar", fill: "var(--color-scene-town-far)", travel: 30 },
  { name: "hillsNear", fill: "var(--color-scene-hill-near)", travel: 18 },
  { name: "townWindows", fill: "var(--color-scene-window)", travel: 8 },
  { name: "townNear", fill: "var(--color-scene-town)", travel: 8 },
  { name: "tree", fill: "var(--color-scene-tree)", travel: 4 }
];

const SKY: ReadonlySet<SceneArtName> = new Set(["sun", "moon", "stars", "cloudA", "cloudB"]);

/* Night: the moon replaces the sun and stars come out. Colours come from the
   dark scene tokens, so a night scene sits inside a data-theme="dark" subtree. */
const NIGHT_LAYERS: ReadonlyArray<SceneLayer> = [
  { name: "stars", fill: "var(--color-scene-window)", travel: 60 },
  { name: "moon", fill: "var(--color-scene-sun)", travel: 70 },
  ...HERO_LAYERS.filter((layer) => layer.name !== "sun" && layer.name !== "cloudA")
];

/* "auto" follows the theme: the sky of a dark page is a night sky. CSS picks the
   layers (globals.css .scene-day-only / .scene-night-only), so no theme state. */
const AUTO_LAYERS: ReadonlyArray<SceneLayer> = [
  { name: "stars", fill: "var(--color-scene-window)", travel: 60, only: "night" },
  { name: "moon", fill: "var(--color-scene-sun)", travel: 70, only: "night" },
  ...HERO_LAYERS.map((layer): SceneLayer => (layer.name === "sun" || layer.name === "cloudA" ? { ...layer, only: "day" } : layer))
];

function HeroLayer({
  name,
  fill,
  travel,
  only,
  hidden,
  direction
}: {
  name: SceneArtName;
  fill: string;
  travel: number;
  only?: "day" | "night";
  hidden: boolean;
  direction: "exit" | "enter";
}) {
  // "exit": layers drift apart as the scene scrolls away (hero).
  // "enter": they settle into place as the scene scrolls in (page end).
  const y =
    direction === "exit" ? `calc(var(--scene-progress) * ${travel}px)` : `calc((1 - var(--scene-progress)) * ${travel * 0.6}px)`;
  const filterId = useId().replace(/:/g, "");
  const shape = sceneArt[name];
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${shape.w} ${shape.h}`}
      preserveAspectRatio="xMidYMax slice"
      // Bottom-anchored band at the art's own aspect (0.3) on wide screens;
      // never shorter than the container allows on phones, where it crops in.
      className={cn(
        "absolute inset-x-0 bottom-0 h-[min(85%,max(30vw,300px))] w-full will-change-transform motion-reduce:!transform-none",
        only === "day" && "scene-day-only",
        only === "night" && "scene-night-only",
        hidden && "sm:!hidden"
      )}
      style={{ transform: `translateY(${y})` }}
    >
      <defs>
        <PaperShadowFilter id={filterId} />
      </defs>
      <ArtPath shape={shape} fill={fill} filter={name === "townWindows" || name === "stars" ? undefined : filterId} />
    </svg>
  );
}

/**
 * The signature cut-paper neighbourhood (DESIGN.md §6). Layers sit at
 * opacity 1 from the first paint; scrolling only shifts them (parallax),
 * and reduced motion keeps them still. A torn paper edge closes the bottom.
 */
export function PaperScene({
  className,
  children,
  edgeClassName = "bg-paper",
  torn = true,
  time = "auto",
  strip = false
}: {
  className?: string;
  children?: ReactNode;
  /** Colour of the torn paper that closes the scene: match what sits below. */
  edgeClassName?: string;
  /** Close the bottom with a torn paper strip (off when the scene ends the page). */
  torn?: boolean;
  /** auto: day in the light theme, night in the dark one. night: always night (inside a dark-theme subtree). */
  time?: "auto" | "day" | "night";
  /** A band too low for the sky: from sm the sun, moon, stars and clouds, which its top would cut, are left out. */
  strip?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const direction = time === "night" ? "enter" : "exit";

  // --scene-progress goes from 0 to 1 while the scene leaves through the top of
  // the window (exit) or comes in from its bottom (enter).
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const scene = ref.current;
        if (!scene) return;
        const { top, height } = scene.getBoundingClientRect();
        const passed = direction === "exit" ? -top : window.innerHeight - top;
        const progress = height > 0 ? Math.min(1, Math.max(0, passed / height)) : 0;
        scene.style.setProperty("--scene-progress", String(progress));
      });
    };
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [direction]);

  const layers = time === "night" ? NIGHT_LAYERS : time === "day" ? HERO_LAYERS : AUTO_LAYERS;

  return (
    <div
      ref={ref}
      className={cn("relative isolate overflow-hidden bg-sky [--scene-progress:0]", className)}
      data-testid="paper-scene"
    >
      {layers.map((layer) => (
        <HeroLayer key={layer.name} {...layer} hidden={strip && SKY.has(layer.name)} direction={direction} />
      ))}
      {children ? <div className="relative z-10 h-full">{children}</div> : null}
      {torn ? <div
        aria-hidden="true"
        className={cn("paper-edge-torn-top paper-grain absolute inset-x-0 bottom-0 z-10 h-[calc(var(--torn-depth)+2px)]", edgeClassName)}
      /> : null}
    </div>
  );
}
