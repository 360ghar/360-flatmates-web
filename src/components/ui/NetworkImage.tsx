import type { ImgHTMLAttributes } from "react";
import { useState } from "react";
import { paperArt } from "@/components/paper/art";

/** Missing photo: the cut-paper house on layer-1 paper, not a generic icon. */
function MissingPhoto() {
  return (
    <svg aria-hidden="true" viewBox="0 0 160 160" className="w-1/3 max-w-[96px]">
      <path d={paperArt.house.d} fillRule="evenodd" fill="var(--color-scene-town-far)" />
    </svg>
  );
}
import { cn } from "./component-utils";
import { optimizeImageUrl } from "@/lib/image-utils";

export interface NetworkImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string | null;
  alt: string;
  wrapperClassName?: string;
  width?: number;
}

function NetworkImageInner({
  src,
  alt,
  wrapperClassName,
  className,
  width,
  ...props
}: Omit<NetworkImageProps, "src"> & { src: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-label={alt}
        role="img"
        className={cn(
          "paper-grain flex items-center justify-center bg-paper-1",
          wrapperClassName ?? "h-full w-full"
        )}
      >
        <MissingPhoto />
      </div>
    );
  }

  return (
    <span className={cn("relative block overflow-hidden bg-surface-soft", wrapperClassName ?? "h-full w-full")}>
      <img
        alt={alt}
        className={cn("object-cover absolute inset-0 h-full w-full", className)}
        src={src}
        onError={() => setFailed(true)}
        loading="lazy"
        decoding="async"
        width={width}
        {...props}
      />
    </span>
  );
}

export function NetworkImage({
  src,
  alt,
  wrapperClassName,
  className,
  width,
  ...props
}: NetworkImageProps) {
  const optimizedSrc = optimizeImageUrl(src, { width });

  if (!optimizedSrc) {
    return (
      <div
        aria-label={alt}
        role="img"
        className={cn(
          "paper-grain flex items-center justify-center bg-paper-1",
          wrapperClassName ?? "h-full w-full"
        )}
      >
        <MissingPhoto />
      </div>
    );
  }

  // Using optimizedSrc as key ensures the inner component remounts when src changes,
  // resetting the failed state so a new image can attempt loading.
  return (
    <NetworkImageInner
      key={optimizedSrc}
      src={optimizedSrc}
      alt={alt}
      wrapperClassName={wrapperClassName}
      className={className}
      width={width}
      {...props}
    />
  );
}
