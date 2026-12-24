import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const DISMISSED = "360-flatmates-swipe-hint-dismissed";

function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-block min-w-6 rounded-cut-sm bg-paper-3 px-1.5 py-0.5 text-center font-sans text-label-md text-ink shadow-xs">
      {children}
    </kbd>
  );
}

export function SwipeHint({ expanded, onDismiss }: { expanded: boolean; onDismiss: () => void }) {
  const keyboard = useMediaQuery("(hover: hover) and (pointer: fine)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [dismissed, setDismissed] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(DISMISSED));
    } catch {
      return false;
    }
  });
  if (dismissed) return null;

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED, "1");
    } catch {
      // Storage may be disabled. Dismiss for the current deck anyway.
    }
    onDismiss();
  }

  return (
    <div
      role="note"
      aria-label="Swipe controls overview"
      className="paper-grain mx-auto -mt-1 flex w-fit max-w-full items-center gap-1 rounded-hand bg-surface py-1 pl-3 pr-1 text-caption text-ink-2 shadow-xs md:-mt-2 md:gap-2 md:pl-4"
    >
      {keyboard ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-label-md text-ink">Tab to the card</span>
          <span className="whitespace-nowrap"><Key>←</Key> Pass</span>
          <span className="whitespace-nowrap">
            {expanded && <><Key>Esc</Key> then </>}<Key>↑</Key> Super like
          </span>
          <span className="whitespace-nowrap"><Key>→</Key> Like</span>
          <span className="whitespace-nowrap"><Key>Space</Key> {expanded ? "Close details" : "Open details"}</span>
        </div>
      ) : (
        <p>
          {reducedMotion
            ? "× Pass · ★ Super like · ♥ Like."
            : `Swipe ← to pass, → to like. ${expanded ? "Tap ★" : "Swipe ↑"} to super like.`}{" "}
          {expanded ? "Tap the bar to close." : "Tap the card for details."}
        </p>
      )}
      <Button variant="tertiary" size="compact" className="px-2" onClick={dismiss}>
        Got it
      </Button>
      <Button variant="icon" aria-label="Dismiss swipe hint" onClick={dismiss}>
        <X aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}
