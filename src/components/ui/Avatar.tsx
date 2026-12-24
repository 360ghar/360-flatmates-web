import type { HTMLAttributes } from "react";
import { Pencil } from "lucide-react";
import { cn, getInitials, focusRing } from "./component-utils";
import { optimizeImageUrl } from "@/lib/image-utils";

export type AvatarSize = "compact" | "sm" | "md" | "lg" | "xl";
export type AvatarShape = "editorial" | "circle";

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  name: string;
  src?: string | null;
  alt?: string;
  size?: AvatarSize;
  shape?: AvatarShape;
  editable?: boolean;
  onEdit?: () => void;
}

const sizeClasses: Record<AvatarSize, string> = {
  compact: "h-[34px] w-[34px] text-caption",
  sm: "h-10 w-10 text-label-md",
  md: "h-[52px] w-[52px] text-body-md",
  lg: "h-20 w-20 text-h3",
  xl: "h-[120px] w-[120px] text-h2"
};

const editButtonSize: Record<AvatarSize, string> = {
  compact: "hidden",
  sm: "h-5 w-5",
  md: "h-6 w-6",
  lg: "h-7 w-7",
  xl: "h-8 w-8"
};

const avatarWidthMap: Record<AvatarSize, number> = {
  compact: 100,
  sm: 100,
  md: 120,
  lg: 200,
  xl: 300,
};

export function Avatar({
  name,
  src,
  alt,
  size = "md",
  shape = "editorial",
  editable = false,
  onEdit,
  className,
  ...props
}: AvatarProps) {
  const roundedClass = shape === "circle" ? "rounded-full" : "rounded-cut-md";
  const initials = getInitials(name);

  const optimizedSrc = optimizeImageUrl(src, { width: avatarWidthMap[size] });

  return (
    <div className={cn("relative inline-flex shrink-0", className)} {...props}>
      <span
        role={optimizedSrc ? undefined : "img"}
        aria-label={optimizedSrc ? undefined : (alt ?? name)}
        className={cn(
          "relative inline-flex items-center justify-center overflow-hidden bg-pine-soft font-display text-ink shadow-xs",
          sizeClasses[size],
          roundedClass
        )}
      >
        {optimizedSrc ? (
          <img
            alt={alt ?? name}
            className="object-cover absolute inset-0 h-full w-full"
            src={optimizedSrc}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span aria-hidden="true">{initials}</span>
        )}
      </span>
      {editable ? (
        <button
          type="button"
          aria-label={`Edit ${name} avatar`}
          className={cn(
            "absolute -bottom-1 -right-1 inline-flex items-center justify-center rounded-full bg-accent text-on-clay shadow-md transition-colors duration-150 ease-out hover:bg-clay-press",
            focusRing,
            editButtonSize[size]
          )}
          onClick={onEdit}
        >
          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
