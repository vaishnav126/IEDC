import type { HTMLAttributes } from "react";

export function Card({ style, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={["card", className].filter(Boolean).join(" ")} style={{ padding: 16, ...style }} />;
}
