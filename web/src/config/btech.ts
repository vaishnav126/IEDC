import type { BTechCategory } from "../lib/types";

export const BTECH_CATEGORIES: BTechCategory[] = [
  "academic_calendar",
  "syllabus",
  "exam",
  "study_material",
  "link",
  "other",
];

export const BTECH_CATEGORY_LABELS: Record<BTechCategory, string> = {
  academic_calendar: "Academic Calendar",
  syllabus: "Syllabus",
  exam: "Exam",
  study_material: "Study Material",
  link: "Useful Links",
  other: "Other",
};
