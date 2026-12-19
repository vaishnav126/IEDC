"use client";

import { useEffect, useState } from "react";

type ActionLink = {
  href: string;
  label: string;
  external?: boolean;
};

type CopyAction = {
  value: string;
  label: string;
};

export function ContactActions({
  phone,
  email,
  socials,
  name,
}: {
  phone?: string;
  email?: string;
  socials?: { label: string; url: string }[];
  name: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch {
      // Fallback for environments where Clipboard API is unavailable.
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "true");
      area.style.position = "absolute";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        setCopied(key);
      } catch {
        setCopied(null);
        window.prompt("Copy this value:", value);
      } finally {
        document.body.removeChild(area);
      }
    }
  }

  const telHref = phone ? `tel:${normalizePhone(phone)}` : undefined;
  const mailHref = email ? `mailto:${email}` : undefined;

  const linkActions: ActionLink[] = [];
  if (telHref) linkActions.push({ href: telHref, label: "Call" });
  if (mailHref) linkActions.push({ href: mailHref, label: "Email" });
  for (const social of socials ?? []) {
    if (!social.url) continue;
    linkActions.push({ href: social.url, label: social.label, external: true });
  }

  const copyActions: CopyAction[] = [];
  if (phone) copyActions.push({ value: phone, label: "Copy phone" });
  if (email) copyActions.push({ value: email, label: "Copy email" });

  if (linkActions.length === 0 && copyActions.length === 0) return null;

  return (
    <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {linkActions.map((action) => (
          <a
            key={`${action.label}-${action.href}`}
            href={action.href}
            target={action.external ? "_blank" : undefined}
            rel={action.external ? "noreferrer noopener" : undefined}
            aria-label={`${action.label} ${name}`}
            className="card"
            style={{
              padding: "9px 12px",
              fontSize: 13,
              background: "var(--bg-soft)",
              color: "var(--text)",
              minHeight: 40,
              display: "inline-flex",
              alignItems: "center",
              fontWeight: 500,
            }}
          >
            {action.label}
          </a>
        ))}
        {copyActions.map((action) => {
          const key = `${action.label}-${action.value}`;
          const isCopied = copied === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => copy(action.value, key)}
              aria-label={`${action.label} for ${name}`}
              className="card"
              style={{
                padding: "9px 12px",
                fontSize: 13,
                background: isCopied ? "color-mix(in srgb, var(--success) 12%, var(--surface))" : "var(--surface)",
                color: isCopied ? "var(--success)" : "var(--text-muted)",
                minHeight: 40,
                display: "inline-flex",
                alignItems: "center",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              {isCopied ? "Copied" : action.label}
            </button>
          );
        })}
      </div>
      <span aria-live="polite" className="muted" style={{ fontSize: 12, minHeight: 16 }}>
        {copied ? "Copied to clipboard." : ""}
      </span>
    </div>
  );
}

function normalizePhone(phone: string) {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return trimmed;
  return hasPlus ? `+${digits}` : digits;
}
