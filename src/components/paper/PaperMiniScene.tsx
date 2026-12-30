import { useId } from "react";
import { cn } from "@/components/ui/component-utils";
import { paperArt, type PaperShape } from "./art";

/** Shared drop shadow for one cut-paper layer: tight, down-right (DESIGN.md §4). */
export function PaperShadowFilter({ id }: { id: string }) {
  return (
    <filter id={id} x="-5%" y="-5%" width="110%" height="115%">
      <feDropShadow dx="1" dy="2" stdDeviation="0.75" style={{ floodColor: "var(--scene-shadow)" }} />
    </filter>
  );
}

export function ArtPath({ shape, fill, filter, className }: { shape: PaperShape; fill: string; filter?: string; className?: string }) {
  return (
    <path
      className={className}
      d={shape.d}
      fill={fill}
      fillRule={shape.evenOdd ? "evenodd" : "nonzero"}
      filter={filter ? `url(#${filter})` : undefined}
    />
  );
}

export type PaperProp = "house" | "chat" | "heart" | "magnifier" | "bell" | "rainCloud";

const PROP_FILL: Record<PaperProp, string> = {
  house: "var(--color-clay)",
  chat: "var(--color-pine)",
  heart: "var(--color-clay)",
  magnifier: "var(--color-pine)",
  bell: "var(--color-marigold)",
  rainCloud: "var(--color-ink-3)"
};

/**
 * Compact scene for empty, error and offline states: small hills, the sun
 * and one prop standing on the near hill. Decorative (aria-hidden).
 */
export function PaperMiniScene({ prop, className }: { prop: PaperProp; className?: string }) {
  const filterId = useId().replace(/:/g, "");
  const showSun = prop !== "rainCloud";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 200"
      className={cn("h-auto w-full max-w-[260px]", className)}
      data-testid="paper-mini-scene"
      data-prop={prop}
    >
      <defs>
        <PaperShadowFilter id={filterId} />
        <clipPath id={`${filterId}-clip`}>
          <rect width="320" height="200" rx="18" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${filterId}-clip)`}>
        <rect width="320" height="200" fill="var(--color-sky)" />
        {showSun ? <ArtPath className="scene-day-only" shape={paperArt.miniSun} fill="var(--color-scene-sun)" filter={filterId} /> : null}
        <ArtPath shape={paperArt.miniHillsFar} fill="var(--color-scene-hill-far)" filter={filterId} />
        <ArtPath shape={paperArt.miniHillsNear} fill="var(--color-scene-hill-near)" filter={filterId} />
      </g>
      {/* The prop is 160 x 160; scaled to 96 and centred on the near hill. */}
      <g transform="translate(112 58) scale(0.6)">
        <ArtPath shape={paperArt[prop]} fill={PROP_FILL[prop]} filter={filterId} />
      </g>
    </svg>
  );
}
