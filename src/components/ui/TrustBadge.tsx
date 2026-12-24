import type { HTMLAttributes } from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "./component-utils";

export function TrustBadge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        // Solid surface backing so the badge reads over photos. Cut radius,
        // never a pill (DESIGN.md §8 bans filled pills for status).
        "inline-flex items-center gap-1 rounded-cut-sm bg-surface px-1.5 py-0.5 text-label-md text-success shadow-xs",
        className
      )}
      {...props}
    >
      <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
      Verified
    </span>
  );
}

