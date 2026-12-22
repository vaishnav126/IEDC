"use client";

import { useState } from "react";
import { siteConfig } from "../../config/site";

type LogoProps = {
  size?: number;
  className?: string;
  /** Optional accessible label; omit when the logo is decorative next to text. */
  alt?: string;
};

/**
 * Brand logo. Renders /logo.svg and falls back to the original text placeholder
 * if the image is missing or fails to load.
 */
export function Logo({ size = 36, className, alt = "" }: LogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden={alt ? undefined : "true"}
        aria-label={alt || undefined}
        role={alt ? "img" : undefined}
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: Math.max(8, Math.round(size * 0.28)),
          background: "var(--accent-soft)",
          border: "1px solid color-mix(in srgb, var(--accent) 22%, var(--border))",
          display: "grid",
          placeItems: "center",
          fontWeight: 700,
          fontSize: Math.max(10, Math.round(size * 0.33)),
          color: "var(--accent)",
          flexShrink: 0,
          lineHeight: 1,
        }}
      >
        {siteConfig.shortName}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- small local SVG brand asset; avoids the Image optimizer on the static public asset.
    <img
      src="/logo.svg"
      alt={alt}
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(8, Math.round(size * 0.28)),
        display: "block",
        flexShrink: 0,
      }}
    />
  );
}
