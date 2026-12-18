"use client";

import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
};

export function Button({ variant = "secondary", size = "md", style, ...props }: Props) {
  const cls = ["btn", variant === "primary" ? "btn-primary" : variant === "ghost" ? "btn-ghost" : variant === "danger" ? "btn-danger" : ""].filter(Boolean).join(" ");
  return <button {...props} className={[cls, props.className].filter(Boolean).join(" ")} style={{ ...(size === "sm" ? { minHeight: 36, padding: "6px 10px", fontSize: 13 } : null), ...style }} />;
}
