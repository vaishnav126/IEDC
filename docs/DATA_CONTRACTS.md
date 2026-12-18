# Data Contracts

Shared entities for IEDC Connect. The TypeScript source of truth is `web/src/lib/types.ts`. Keep this doc aligned when types change.

## User / Student
```ts
User {
  id: string
  name: string
  email: string
  phone?: string
  rollNo?: string
  department?: string
  year?: string            // e.g. "1", "2", "3", "4"
  semester?: string        // e.g. "S5"
  college?: string
  avatarUrl?: string
  photoUrl?: string
  role: "student" | "admin"   // legacy; use `post` for content permissions
  post: "student" | "student_lead" | "faculty_coordinator" // default student, read-only on /api/me
  createdAt: string (ISO)
}
```

## Notice
```ts
Notice {
  id: string
  title: string
  body: string
  category?: "general" | "event" | "important" | "result" // legacy
  date?: string (ISO)      // legacy display date
  postedBy?: string        // legacy
  pinned: boolean
  attachmentUrl?: string
  attachmentName?: string
  createdAt: string (ISO)
  updatedAt?: string (ISO)
}
```

## Event
```ts
Event {
  id: string
  title: string
  description: string
  date: string (ISO)
  startAt?: string (ISO)   // legacy alias
  endAt?: string (ISO)
  venue: string
  type?: "workshop" | "hackathon" | "talk" | "meetup" | "competition" | "other"
  mode?: "online" | "offline" | "hybrid"
  posterUrl?: string
  registrationDeadline?: string (ISO)
  capacity?: number
  registeredCount?: number
  registrationOpen: boolean
  organizer?: string
  eligibility?: string
  certificateAvailable?: boolean
  contactName?: string
  contactPhone?: string
  createdAt?: string (ISO)
  updatedAt?: string (ISO)
}
```

## Registration
```ts
Registration {
  id: string
  eventId: string
  studentId: string
  name: string
  email: string
  phone: string
  rollNo: string
  department: string
  year: string
  semester?: string
  answers?: Record<string, string>   // event-specific questions
  status: "registered" | "cancelled"
  attendance: "pending" | "present" | "absent"
  registeredAt: string (ISO)
}
```

## Certificate
```ts
Certificate {
  id: string
  eventId: string
  studentId: string
  eventTitle: string
  studentName: string
  issuedAt?: string (ISO)
  certificateUrl?: string
  status: "available" | "processing" | "not_eligible"
}
```

## Contact
```ts
Contact {
  id: string
  name: string
  role: string
  group: "faculty" | "student_lead" | "team" | "general"
  department?: string
  phone?: string
  email?: string
  photoUrl?: string
  socials?: { label: string; url: string }[]
  order?: number
}
```

## B.Tech Resource
```ts
BTechResource {
  id: string
  category: "academic_calendar" | "syllabus" | "exam" | "study_material" | "link" | "other"
  title: string
  description?: string
  department?: string
  semester?: string
  url?: string
  fileUrl?: string
  updatedAt: string (ISO)
}
```

## Idea (Idea Bin)
```ts
Idea {
  id: string
  title: string
  description: string
  status: "new" | "reviewing" | "accepted" | "declined"
  createdBy: string          // user id (derived from session)
  createdByName?: string
  createdAt: string (ISO)
  updatedAt?: string (ISO)
  reviewNote?: string
}
```

## Key Rules
- **Registration uniqueness:** one active registration per `studentId + eventId`.
- **Certificate visibility:** show/download only when attendance is `present` and certificate status is `available`.
- **Event open state:** `registrationOpen` AND now <= (`registrationDeadline` or `date`) AND (no capacity or `registeredCount < capacity`).
- **Student privacy:** `/my-events`, `/certificates`, `/profile`, `/api/ideas/mine` show only the logged-in student's data.
- **Posts:** `student` (default), `student_lead`, `faculty_coordinator`. Content writes require the latter two; changing `post` requires `faculty_coordinator` and is never accepted on `/api/me`.
