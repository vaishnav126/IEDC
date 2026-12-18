import { siteConfig } from "../../config/site";
import type { Contact } from "../../lib/types";
import { ContactActions } from "./ContactActions";

export function GeneralContactCard({ contact }: { contact: Contact | null }) {
  const email = contact?.email ?? siteConfig.contactEmail;
  const phone = contact?.phone;
  const socials = (contact?.socials ?? []).filter((s) => s.url);

  // Fall back to site config social links when the contact record has none.
  const configSocials = Object.entries(siteConfig.socials)
    .filter(([, url]) => Boolean(url))
    .map(([label, url]) => ({ label: capitalize(label), url }));

  const resolvedSocials = socials.length > 0 ? socials : configSocials;
  const name = contact?.name ?? siteConfig.name;

  return (
    <section className="card" style={{ padding: 18, background: "var(--bg-soft)" }} aria-label="General IEDC contact">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em" }}>
            GENERAL CONTACT
          </p>
          <h2 style={{ margin: "6px 0 4px", fontSize: 20 }}>{name}</h2>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            For general IEDC queries, event support, or registration help.
          </p>
        </div>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "6px 10px",
            borderRadius: 999,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            color: "var(--text-muted)",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          Public contact
        </span>
      </div>

      <div style={{ display: "grid", gap: 6, marginTop: 14, fontSize: 14 }}>
        {email ? (
          <div>
            <span className="muted">Email: </span>
            <a href={`mailto:${email}`} style={{ textDecoration: "underline", textDecorationColor: "var(--border)" }}>
              {email}
            </a>
          </div>
        ) : (
          <div className="muted">Email: Will be updated soon.</div>
        )}
        {phone ? (
          <div>
            <span className="muted">Phone: </span>
            <a href={`tel:${normalizePhone(phone)}`}>{phone}</a>
          </div>
        ) : null}
        <div className="muted" style={{ fontSize: 13 }}>
          Location/office hours: will be updated when available.
        </div>
      </div>

      <ContactActions name={name} phone={phone} email={email} socials={resolvedSocials} />
    </section>
  );
}

function capitalize(value: string) {
  return value.length ? value[0].toUpperCase() + value.slice(1) : value;
}

function normalizePhone(phone: string) {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return trimmed;
  return hasPlus ? `+${digits}` : digits;
}
