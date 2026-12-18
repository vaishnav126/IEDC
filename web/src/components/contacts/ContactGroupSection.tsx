import type { Contact, ContactGroup } from "../../lib/types";
import { ContactCard } from "./ContactCard";

export function ContactGroupSection({
  group,
  label,
  contacts,
}: {
  group: ContactGroup;
  label: string;
  contacts: Contact[];
}) {
  if (contacts.length === 0) return null;

  return (
    <section aria-labelledby={`contacts-group-${group}`} style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <h2 id={`contacts-group-${group}`} style={{ margin: 0, fontSize: 18 }}>
          {label}
        </h2>
        <span className="muted" style={{ fontSize: 12 }}>
          {contacts.length} {contacts.length === 1 ? "person" : "people"}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
        {contacts.map((contact) => (
          <ContactCard key={contact.id} contact={contact} />
        ))}
      </div>
    </section>
  );
}
