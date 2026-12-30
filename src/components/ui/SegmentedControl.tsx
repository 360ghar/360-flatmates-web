import type { HTMLAttributes } from "react";
import { RadioGroup } from "radix-ui";
import { cn, focusRing, interactiveMotion } from "./component-utils";

export interface SegmentedControlOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SegmentedControlProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "dir" | "defaultValue"> {
  options: SegmentedControlOption[];
  value: string;
  onValueChange?: (value: string) => void;
  ariaLabel?: string;
}

/**
 * One choice from a short set (a filter, a view, a period). A radio group:
 * one tab stop, arrow keys move and select. The raised sheet slides to the
 * chosen segment.
 */
export function SegmentedControl({ options, value, onValueChange, ariaLabel, className, ...props }: SegmentedControlProps) {
  const chosen = options.findIndex((option) => option.value === value);
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onValueChange}
      aria-label={ariaLabel}
      orientation="horizontal"
      loop
      className={cn("relative inline-grid max-w-full auto-cols-fr grid-flow-col rounded-cut-md bg-surface-soft p-1", className)}
      {...props}
    >
      {chosen >= 0 ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 rounded-cut-md bg-surface shadow-sm transition-transform duration-[var(--duration-normal)] ease-[var(--ease-paper-out)] motion-reduce:transition-none"
          // The columns are equal, so one step is the width of the sheet (the box less its 4 px sides).
          style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${chosen * 100}%)` }}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className={cn(
              "relative min-h-11 min-w-0 whitespace-nowrap rounded-cut-md px-4 text-body-md font-semibold disabled:cursor-not-allowed disabled:text-ink-4",
              interactiveMotion,
              focusRing,
              selected ? "text-ink" : "text-ink-3 hover:text-ink"
            )}
          >
            <span className="relative">{option.label}</span>
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}
