import type { Contact } from "../../lib/types";
import { ContactActions } from "./ContactActions";

export function ContactCard({ contact }: { contact: Contact }) {
  const initials = getInitials(contact.name);

  return (
    <article className="card" style={{ padding: 16, display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 10 }}>
        {contact.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={contact.photoUrl}
            alt={`${contact.name} photo`}
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              objectFit: "cover",
              border: "1px solid var(--border)",
              background: "var(--surface-muted)",
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            aria-hidden
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              background: "var(--surface-muted)",
              border: "1px solid var(--border)",
              display: "grid",
              placeItems: "center",
              color: "var(--accent)",
              fontWeight: 700,
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, lineHeight: 1.3 }}>{contact.name}</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
            {contact.role}
          </div>
        </div>
      </div>

      {contact.department ? (
        <div className="muted" style={{ fontSize: 13 }}>
          {contact.department}
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 4, marginTop: 10, fontSize: 14 }}>
        {contact.email ? (
          <a
            href={`mailto:${contact.email}`}
            style={{ color: "var(--text)", wordBreak: "break-word", textDecoration: "underline", textDecorationColor: "var(--border)" }}
          >
            {contact.email}
          </a>
        ) : null}
        {contact.phone ? (
          <a href={`tel:${normalizePhone(contact.phone)}`} style={{ color: "var(--text)" }}>
            {contact.phone}
          </a>
        ) : null}
      </div>

      <div style={{ marginTop: "auto" }}>
        <ContactActions
          name={contact.name}
          phone={contact.phone}
          email={contact.email}
          socials={contact.socials}
        />
      </div>
    </article>
  );
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "I";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function normalizePhone(phone: string) {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return trimmed;
  return hasPlus ? `+${digits}` : digits;
}
