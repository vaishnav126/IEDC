import type { HTMLAttributes } from "react";

export function Card({ style, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={["card", "card-interactive", className].filter(Boolean).join(" ")} style={{ padding: 16, ...style }} />;
}
