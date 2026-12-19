"use client";

import Image from "next/image";
import { createElement, useState } from "react";

import { categoryIcon, type CategoryIconKey } from "./categoryStyle";

// A product without a photo, or whose photo fails to load, shows its category's icon instead.
export function ProductPhoto({
  src,
  alt,
  icon,
  sizes,
  priority,
  onError,
  className,
  iconClassName,
}: {
  src?: string;
  alt: string;
  icon: CategoryIconKey;
  sizes: string;
  priority?: boolean;
  onError?: () => void;
  className: string;
  iconClassName: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return createElement(categoryIcon(icon), {
      "aria-hidden": true,
      className: iconClassName,
    });
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      onError={() => {
        setFailed(true);
        onError?.();
      }}
      className={className}
    />
  );
}
