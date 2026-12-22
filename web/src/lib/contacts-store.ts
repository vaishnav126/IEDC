import { mockContacts } from "./mock-data";
import type { Contact, ContactGroup } from "./types";
import { isValidEmail, isValidPhone, safeTrim } from "./utils";

export const CONTACT_GROUPS: ContactGroup[] = ["faculty", "student_lead", "team", "general"];

const GROUP_PRIORITY: Record<ContactGroup, number> = {
  faculty: 0,
  student_lead: 1,
  team: 2,
  general: 3,
};

export function sortContacts(contacts: Contact[]): Contact[] {
  return [...contacts].sort((a, b) => {
    const groupDiff = (GROUP_PRIORITY[a.group] ?? 99) - (GROUP_PRIORITY[b.group] ?? 99);
    if (groupDiff !== 0) return groupDiff;
    return (a.order ?? 999) - (b.order ?? 999);
  });
}

export type ContactInput = {
  name?: string;
  role?: string;
  group?: ContactGroup;
  department?: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  socials?: { label: string; url: string }[];
  order?: number;
};

function optionalText(
  body: Record<string, unknown>,
  field: string,
  max: number,
): { value?: string | null; error?: string } {
  if (!(field in body)) return { value: undefined };
  const raw = body[field];
  if (raw === undefined || raw === null) return { value: null };
  if (typeof raw !== "string") return { error: `${field} must be a string.` };
  const v = raw.trim();
  if (!v) return { value: null };
  if (v.length > max) return { error: `${field} is too long.` };
  return { value: v };
}

export function validateContactInput(
  body: Record<string, unknown>,
  opts: { partial?: boolean } = {},
): { value?: ContactInput; error?: string } {
  const partial = !!opts.partial;
  const out: ContactInput = {};

  if (!partial || "name" in body) {
    const raw = body.name;
    const v = typeof raw === "string" ? raw.trim() : "";
    if (!v) return { error: "name is required." };
    if (v.length < 2) return { error: "name is too short." };
    if (v.length > 100) return { error: "name is too long." };
    out.name = v;
  }
  if (!partial || "role" in body) {
    const raw = body.role;
    const v = typeof raw === "string" ? raw.trim() : "";
    if (!v) return { error: "role is required." };
    if (v.length < 2) return { error: "role is too short." };
    if (v.length > 100) return { error: "role is too long." };
    out.role = v;
  }
  if (!partial || "group" in body) {
    const raw = body.group;
    if (typeof raw !== "string" || !CONTACT_GROUPS.includes(raw as ContactGroup)) {
      return { error: "group must be one of: faculty, student_lead, team, general." };
    }
    out.group = raw as ContactGroup;
  }

  for (const [field, max] of [
    ["department", 120],
    ["photoUrl", 500],
  ] as const) {
    const r = optionalText(body, field, max);
    if (r.error) return { error: r.error };
    if (r.value !== undefined) (out as Record<string, unknown>)[field] = r.value ?? undefined;
  }

  if ("email" in body) {
    const raw = body.email;
    if (raw !== undefined && raw !== null && raw !== "") {
      if (typeof raw !== "string") return { error: "email must be a string." };
      const v = raw.trim();
      if (v && !isValidEmail(v)) return { error: "Enter a valid email address." };
      if (v.length > 160) return { error: "email is too long." };
      out.email = v || undefined;
    } else {
      out.email = undefined;
    }
  }
  if ("phone" in body) {
    const raw = body.phone;
    if (raw !== undefined && raw !== null && raw !== "") {
      if (typeof raw !== "string") return { error: "phone must be a string." };
      const v = raw.trim();
      if (v && !isValidPhone(v)) return { error: "Enter a valid phone number." };
      out.phone = v || undefined;
    } else {
      out.phone = undefined;
    }
  }
  if ("socials" in body) {
    const raw = body.socials;
    if (raw === undefined || raw === null) {
      out.socials = [];
    } else if (!Array.isArray(raw)) {
      return { error: "socials must be an array of { label, url }." };
    } else {
      if (raw.length > 10) return { error: "Too many social links (max 10)." };
      const socials: { label: string; url: string }[] = [];
      for (const item of raw) {
        if (!item || typeof item !== "object") return { error: "Each social link must have a label and url." };
        const label = safeTrim((item as Record<string, unknown>).label);
        const url = safeTrim((item as Record<string, unknown>).url);
        if (!label || !url) continue;
        if (label.length > 40) return { error: "Social label is too long." };
        if (url.length > 500) return { error: "Social URL is too long." };
        if (!/^https?:\/\/\S+$/i.test(url)) {
          return { error: "Social links must start with http:// or https://." };
        }
        socials.push({ label, url });
      }
      out.socials = socials;
    }
  }
  if ("order" in body) {
    const raw = body.order;
    if (raw === undefined || raw === null || raw === "") {
      out.order = undefined;
    } else {
      const n = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
        return { error: "order must be a non-negative integer." };
      }
      out.order = n;
    }
  }
  return { value: out };
}

export function nextContactOrder(group: ContactGroup): number {
  const orders = mockContacts.filter((c) => c.group === group).map((c) => c.order ?? 0);
  return (orders.length ? Math.max(...orders) : 0) + 1;
}

export function createContact(input: ContactInput): Contact {
  const group = input.group!;
  const contact: Contact = {
    id: `contact_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: input.name!,
    role: input.role!,
    group,
    department: input.department,
    phone: input.phone,
    email: input.email,
    photoUrl: input.photoUrl,
    socials: input.socials && input.socials.length ? input.socials : undefined,
    order: input.order ?? nextContactOrder(group),
  };
  mockContacts.push(contact);
  return contact;
}

export function updateContact(id: string, input: ContactInput): Contact | null {
  const contact = mockContacts.find((c) => c.id === id);
  if (!contact) return null;
  if (input.name !== undefined) contact.name = input.name;
  if (input.role !== undefined) contact.role = input.role;
  if (input.group !== undefined) contact.group = input.group;
  if ("department" in input) contact.department = input.department || undefined;
  if ("phone" in input) contact.phone = input.phone || undefined;
  if ("email" in input) contact.email = input.email || undefined;
  if ("photoUrl" in input) contact.photoUrl = input.photoUrl || undefined;
  if ("socials" in input) contact.socials = input.socials && input.socials.length ? input.socials : undefined;
  if ("order" in input && input.order !== undefined) contact.order = input.order;
  return contact;
}

export function deleteContact(id: string): boolean {
  const idx = mockContacts.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  mockContacts.splice(idx, 1);
  return true;
}
