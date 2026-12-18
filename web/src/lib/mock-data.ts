import type {
  BTechResource,
  Certificate,
  Contact,
  Event,
  Idea,
  Notice,
  Registration,
  User,
} from "./types";

// Mock data for UI development. Replace with real API/DB queries per section.
export const mockUser: User = {
  id: "stu_001",
  name: "Student Name",
  email: "student@college.edu",
  phone: "9000000000",
  rollNo: "BT23CSE000",
  department: "CSE",
  year: "3",
  semester: "S6",
  college: "Thejus Engineering College",
  role: "student",
  post: "faculty_coordinator", // mock as admin-capable for local testing; real auth derives this
  createdAt: "2026-01-01T00:00:00+05:30",
};

export const mockUsers: User[] = [
  mockUser,
  {
    ...mockUser,
    id: "stu_002",
    name: "Student Lead",
    email: "lead@college.edu",
    post: "student_lead",
  },
];

export const mockNotices: Notice[] = [
  {
    id: "notice_001",
    title: "IEDC Orientation Meeting",
    body: "All interested students are invited to the IEDC orientation meeting. Venue details will be shared in the event page.",
    category: "important",
    date: "2026-06-10T10:00:00+05:30",
    postedBy: "IEDC Coordinator",
    pinned: true,
    createdAt: "2026-06-10T10:00:00+05:30",
  },
  {
    id: "notice_002",
    title: "Hackathon team registration reminder",
    body: "Teams must complete registration before the deadline.",
    category: "event",
    date: "2026-06-08T09:00:00+05:30",
    postedBy: "IEDC Team",
    pinned: false,
    createdAt: "2026-06-08T09:00:00+05:30",
  },
];

export const mockEvents: Event[] = [
  {
    id: "evt_001",
    title: "Design Thinking Workshop",
    description: "Hands-on workshop on problem discovery and prototyping for student innovators.",
    type: "workshop",
    date: "2026-06-15T10:00:00+05:30",
    startAt: "2026-06-15T10:00:00+05:30",
    endAt: "2026-06-15T13:00:00+05:30",
    venue: "Main Seminar Hall",
    mode: "offline",
    posterUrl: "/images/placeholders/event-poster.svg",
    registrationDeadline: "2026-06-14T18:00:00+05:30",
    capacity: 120,
    registeredCount: 48,
    registrationOpen: true,
    organizer: "IEDC",
    eligibility: "All B.Tech students",
    certificateAvailable: true,
    contactName: "Student Lead",
    contactPhone: "9000000001",
    createdAt: "2026-06-01T09:00:00+05:30",
  },
  {
    id: "evt_002",
    title: "24-Hour Hackathon",
    description: "Build solutions for real campus and community problems.",
    type: "hackathon",
    date: "2026-06-28T09:00:00+05:30",
    startAt: "2026-06-28T09:00:00+05:30",
    endAt: "2026-06-29T09:00:00+05:30",
    venue: "Innovation Lab",
    mode: "offline",
    posterUrl: "/images/placeholders/event-poster.svg",
    registrationDeadline: "2026-06-25T18:00:00+05:30",
    capacity: 80,
    registeredCount: 80,
    registrationOpen: false,
    organizer: "IEDC",
    eligibility: "Teams of 2-4",
    certificateAvailable: true,
    createdAt: "2026-06-01T09:00:00+05:30",
  },
];

export const mockRegistrations: Registration[] = [
  {
    id: "reg_001",
    eventId: "evt_001",
    studentId: "stu_001",
    name: "Student Name",
    email: "student@college.edu",
    phone: "9000000000",
    rollNo: "BT23CSE000",
    department: "CSE",
    year: "3",
    semester: "S6",
    status: "registered",
    attendance: "pending",
    registeredAt: "2026-06-11T12:00:00+05:30",
  },
];

export const mockCertificates: Certificate[] = [
  {
    id: "cert_001",
    eventId: "evt_000",
    studentId: "stu_001",
    eventTitle: "Intro to Innovation",
    studentName: "Student Name",
    issuedAt: "2026-05-20T10:00:00+05:30",
    certificateUrl: "/certificates/sample.pdf",
    status: "available",
  },
];

export const mockContacts: Contact[] = [
  {
    id: "contact_001",
    name: "Faculty Coordinator Name",
    role: "Faculty Coordinator",
    group: "faculty",
    department: "IEDC",
    email: "iedc.faculty@college.edu",
    phone: "9000000010",
    order: 1,
  },
  {
    id: "contact_002",
    name: "Student Lead Name",
    role: "Student Lead",
    group: "student_lead",
    department: "CSE",
    email: "iedc.lead@college.edu",
    phone: "9000000011",
    order: 2,
  },
  {
    id: "contact_003",
    name: "IEDC Cell",
    role: "General Contact",
    group: "general",
    email: "iedc@college.edu",
    socials: [{ label: "Instagram", url: "https://instagram.com/" }],
    order: 3,
  },
];

export const mockBTechResources: BTechResource[] = [
  {
    id: "res_001",
    category: "academic_calendar",
    title: "Academic Calendar (Even Semester)",
    description: "Official academic calendar for the current semester.",
    semester: "S6",
    url: "https://example.com/calendar",
    updatedAt: "2026-06-01T09:00:00+05:30",
  },
  {
    id: "res_002",
    category: "syllabus",
    title: "B.Tech Syllabus",
    description: "Semester-wise syllabus links.",
    url: "https://example.com/syllabus",
    updatedAt: "2026-06-01T09:00:00+05:30",
  },
];

export const mockIdeas: Idea[] = [
  {
    id: "idea_001",
    title: "Campus waste segregation tracker",
    description: "A simple app to track segregation compliance and reward hostels.",
    status: "new",
    createdBy: "stu_001",
    createdByName: "Student Name",
    createdAt: "2026-06-05T10:00:00+05:30",
  },
];
