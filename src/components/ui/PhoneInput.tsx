import { useId } from "react";
import { cn, interactiveMotion } from "./component-utils";

interface PhoneInputProps {
  value: string;
  onChange: (rawDigits: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  label?: string;
}

export function PhoneInput({
  value,
  onChange,
  disabled = false,
  autoFocus = false,
  className,
  label
}: PhoneInputProps) {
  const inputId = useId();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(-10);
    onChange(digits);
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <label
          className="text-label-md text-ink-2"
          htmlFor={inputId}
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          "group flex min-h-[var(--control-h-md)] items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 shadow-xs focus-within:border-accent focus-within:shadow-[0_0_0_1px_var(--color-accent)]",
          interactiveMotion,
          disabled && "bg-paper-4"
        )}
      >
        <span className="select-none text-body-md font-medium text-ink-3">+91</span>
        <span className="h-6 w-px bg-line" />
        <input
          id={inputId}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="98765 43210"
          value={value}
          onChange={handleChange}
          disabled={disabled}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 bg-transparent py-3 text-body-md text-ink outline-none placeholder:text-ink-3 disabled:cursor-not-allowed disabled:text-ink-4"
        />
      </div>
    </div>
  );
}
