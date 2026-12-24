import type { ButtonHTMLAttributes } from "react";
import { cn, focusRing } from "./component-utils";

export type ChipVariant = "filter" | "choice" | "info";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ChipVariant;
  selected?: boolean;
}

const sizeClasses: Record<ChipVariant, string> = {
  filter: "px-3.5 py-2 text-label-md",
  choice: "px-3.5 py-2 text-label-md",
  info: "px-3 py-1.5 text-caption"
};

/** Paper chip look (DESIGN.md §8): paper-2 + e1; selected = clay-soft. */
export function chipClasses(selected: boolean, variant: ChipVariant = "filter"): string {
  return cn(
    "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-cut-md font-semibold shadow-xs disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-surface-strong disabled:text-ink-3 disabled:shadow-none",
    "chip-spring",
    focusRing,
    selected ? "bg-clay-soft text-ink" : "bg-surface text-ink-2 hover:bg-surface-soft",
    sizeClasses[variant]
  );
}

export function Chip({
  variant = "filter",
  selected = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ChipProps) {
  const role = props.role ?? (variant === "choice" ? "radio" : "checkbox");
  return (
    <button
      type={type}
      role={role}
      aria-checked={props["aria-checked"] ?? selected}
      disabled={disabled}
      className={cn(chipClasses(selected, variant), className)}
      {...props}
    >
      <span className="truncate">{children}</span>
    </button>
  );
}

