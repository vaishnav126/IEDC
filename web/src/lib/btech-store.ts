import { mockBTechResources } from "./mock-data";
import type { BTechCategory, BTechResource } from "./types";
import { BTECH_CATEGORIES } from "../config/btech";

export { BTECH_CATEGORIES };

const CATEGORY_ORDER: Record<BTechCategory, number> = {
  academic_calendar: 0,
  syllabus: 1,
  exam: 2,
  study_material: 3,
  link: 4,
  other: 5,
};

export function sortBTechResources(resources: BTechResource[]): BTechResource[] {
  return [...resources].sort((a, b) => {
    const c = (CATEGORY_ORDER[a.category] ?? 99) - (CATEGORY_ORDER[b.category] ?? 99);
    if (c !== 0) return c;
    return a.title.localeCompare(b.title);
  });
}

export type BTechInput = {
  category?: BTechCategory;
  title?: string;
  description?: string;
  department?: string;
  semester?: string;
  url?: string;
  fileUrl?: string;
};

function validateLink(raw: unknown, field: string, max = 500): { value?: string; error?: string } {
  if (raw === undefined || raw === null || raw === "") return { value: undefined };
  if (typeof raw !== "string") return { error: `${field} must be a string.` };
  const v = raw.trim();
  if (!v) return { value: undefined };
  if (v.length > max) return { error: `${field} is too long.` };
  if (!/^https?:\/\/\S+$/i.test(v) && !v.startsWith("/")) {
    return { error: `${field} must start with http://, https:// or /.` };
  }
  return { value: v };
}

export function validateBTechInput(
  body: Record<string, unknown>,
  opts: { partial?: boolean } = {},
): { value?: BTechInput; error?: string } {
  const partial = !!opts.partial;
  const out: BTechInput = {};

  if (!partial || "category" in body) {
    const raw = body.category;
    if (typeof raw !== "string" || !BTECH_CATEGORIES.includes(raw as BTechCategory)) {
      return { error: `category must be one of: ${BTECH_CATEGORIES.join(", ")}.` };
    }
    out.category = raw as BTechCategory;
  }
  if (!partial || "title" in body) {
    const raw = body.title;
    const v = typeof raw === "string" ? raw.trim() : "";
    if (!v) return { error: "title is required." };
    if (v.length < 2) return { error: "title is too short." };
    if (v.length > 160) return { error: "title is too long." };
    out.title = v;
  }
  if ("description" in body) {
    if (body.description !== undefined && body.description !== null && typeof body.description !== "string") {
      return { error: "description must be a string." };
    }
    const v = typeof body.description === "string" ? body.description.trim() : "";
    if (v.length > 1000) return { error: "description is too long." };
    out.description = v || undefined;
  }
  for (const [field, max] of [
    ["department", 120],
    ["semester", 40],
  ] as const) {
    if (!(field in body)) continue;
    const raw = body[field];
    if (raw !== undefined && raw !== null && typeof raw !== "string") {
      return { error: `${field} must be a string.` };
    }
    const v = typeof raw === "string" ? raw.trim() : "";
    if (v.length > max) return { error: `${field} is too long.` };
    (out as Record<string, unknown>)[field] = v || undefined;
  }
  if ("url" in body) {
    const r = validateLink(body.url, "url");
    if (r.error) return { error: r.error };
    out.url = r.value;
  }
  if ("fileUrl" in body) {
    const r = validateLink(body.fileUrl, "fileUrl");
    if (r.error) return { error: r.error };
    out.fileUrl = r.value;
  }
  return { value: out };
}

export function createBTechResource(input: BTechInput): BTechResource {
  const resource: BTechResource = {
    id: `res_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    category: input.category!,
    title: input.title!,
    description: input.description,
    department: input.department,
    semester: input.semester,
    url: input.url,
    fileUrl: input.fileUrl,
    updatedAt: new Date().toISOString(),
  };
  mockBTechResources.push(resource);
  return resource;
}

export function updateBTechResource(id: string, input: BTechInput): BTechResource | null {
  const resource = mockBTechResources.find((r) => r.id === id);
  if (!resource) return null;
  if (input.category !== undefined) resource.category = input.category;
  if (input.title !== undefined) resource.title = input.title;
  if ("description" in input) resource.description = input.description;
  if ("department" in input) resource.department = input.department;
  if ("semester" in input) resource.semester = input.semester;
  if ("url" in input) resource.url = input.url;
  if ("fileUrl" in input) resource.fileUrl = input.fileUrl;
  resource.updatedAt = new Date().toISOString();
  return resource;
}

export function deleteBTechResource(id: string): boolean {
  const idx = mockBTechResources.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  mockBTechResources.splice(idx, 1);
  return true;
}
