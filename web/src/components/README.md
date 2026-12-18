# Components

## Layout (`layout/`)
- `AppShell.tsx` - global page wrapper (top bar + content + bottom taskbar)
- `TopBar.tsx` - logo/name + greeting/login/notification
- `BottomTaskbar.tsx` - **fixed 3-icon taskbar only** (Contact, Registration, Profile)

## UI (`ui/`)
Reusable components for section agents:
- `SectionCard.tsx` - home/section navigation card
- `StatusBadge.tsx` - consistent status labels

Add shared UI here (buttons, inputs, empty states, event/notice cards) instead of duplicating per page.
