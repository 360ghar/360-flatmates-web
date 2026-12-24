import type { InputHTMLAttributes } from "react";
import { Search, X } from "lucide-react";
import { cn, focusRing, interactiveMotion } from "./component-utils";

export interface SearchBarProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  onClear?: () => void;
}

export function SearchBar({
  onClear,
  className,
  value,
  defaultValue,
  disabled,
  placeholder = "Search listings, localities, or flatmates",
  ...props
}: SearchBarProps) {
  const rawValue = value ?? defaultValue;
  const hasValue = typeof rawValue === "string" && rawValue.length > 0;
  return (
    <div className="relative w-full">
      <div
        className={cn(
          "group flex h-12 items-center gap-2 rounded-full border border-line bg-surface px-4 text-ink shadow-sm focus-within:border-ink focus-within:shadow-md",
          interactiveMotion,
          disabled && "bg-surface-soft text-ink-3",
          className
        )}
      >
        <span className="text-ink-3 group-focus-within:text-ink">
          <Search aria-hidden="true" className="h-5 w-5" />
        </span>
        <input
          type="search"
          className={cn(
            "min-w-0 flex-1 bg-transparent text-body-md text-ink outline-none placeholder:text-ink-3 disabled:cursor-not-allowed",
            focusRing
          )}
          disabled={disabled}
          placeholder={placeholder}
          value={value}
          defaultValue={defaultValue}
          {...props}
        />
        {hasValue && onClear ? (
          <button
            type="button"
            aria-label="Clear search"
            className={cn("rounded-full p-1 text-ink-3 hover:bg-surface-soft hover:text-ink", focusRing)}
            onClick={onClear}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
