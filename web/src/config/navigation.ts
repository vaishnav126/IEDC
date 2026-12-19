export type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: string;
  description?: string;
  showInBottomBar?: boolean;
  showOnHome?: boolean;
  primary?: boolean;
};

export type GameItem = {
  key: string;
  title: string;
  description: string;
  icon: string;
  href: string;
  status: "coming-soon" | "available";
  daily?: boolean;
  ready?: boolean;
};

export type MenuItem = {
  key: string;
  label: string;
  href: string;
  icon: string;
  /** When true, the item requires auth-aware label/behavior (sign in vs sign out). */
  authAction?: "sign-in-out";
};

/**
 * Single source of truth for app navigation.
 * Bottom taskbar items are the ones with showInBottomBar: true, rendered in array order.
 * Order (owner-requested): Home, Profile, B.Tech, Contact (Registration removed from taskbar).
 */
export const NAV_ITEMS: NavItem[] = [
  {
    key: "home",
    label: "Home",
    href: "/",
    icon: "home",
    description: "IEDC hub and latest updates",
    showInBottomBar: true,
    showOnHome: false,
  },
  {
    key: "notices",
    label: "Notice Board",
    href: "/notices",
    icon: "megaphone",
    description: "Announcements from IEDC",
    showOnHome: true,
  },
  {
    key: "events",
    label: "Events",
    href: "/events",
    icon: "calendar",
    description: "Upcoming workshops, hackathons and similar",
    showInBottomBar: false,
    showOnHome: true,
  },
  {
    key: "my-events",
    label: "Registered Events",
    href: "/my-events",
    icon: "list-checks",
    description: "A student's own list of events they've joined",
    showOnHome: true,
  },
  {
    key: "certificates",
    label: "Certificates",
    href: "/certificates",
    icon: "badge-check",
    description: "Getting certificates for events attended",
    showOnHome: true,
  },
  {
    key: "profile",
    label: "Profile",
    href: "/profile",
    icon: "user",
    description: "The student's account and details",
    showInBottomBar: true,
    showOnHome: true,
  },
  {
    key: "btech",
    label: "B.Tech",
    href: "/btech",
    icon: "graduation-cap",
    description: "College-related academic info",
    showInBottomBar: true,
    showOnHome: true,
  },
  {
    key: "contacts",
    label: "Contact",
    href: "/contacts",
    icon: "phone",
    description: "Who to reach in the cell",
    showInBottomBar: true,
    showOnHome: true,
  },
];

export const BOTTOM_NAV_ITEMS = NAV_ITEMS.filter((item) => item.showInBottomBar);
export const HOME_SECTION_ITEMS = NAV_ITEMS.filter((item) => item.showOnHome);

// Guardrail (updated per owner request): bottom taskbar order/keys.
export const REQUIRED_BOTTOM_NAV_KEYS = ["home", "profile", "btech", "contacts"] as const;

/**
 * Top-right hamburger menu items (single source of truth).
 * "auth" is rendered as Sign in / Sign out based on current session state.
 */
export const MENU_ITEMS: MenuItem[] = [
  { key: "games", label: "Game Center", href: "/games", icon: "gamepad" },
  { key: "ideas", label: "Idea Bin", href: "/ideas", icon: "lightbulb" },
  { key: "settings", label: "Settings", href: "/settings", icon: "settings" },
  { key: "my-events", label: "Registered Events", href: "/my-events", icon: "list-checks" },
  { key: "certificates", label: "Certificates", href: "/certificates", icon: "badge-check" },
  { key: "auth", label: "Sign in", href: "/profile", icon: "log-in", authAction: "sign-in-out" },
];

/**
 * Game Center entries (config-driven, like a hub). Add games here later.
 */
export const GAME_ITEMS: GameItem[] = [
  { key: "word-guess", title: "Word Guess", description: "Guess the 5-letter word in 6 tries. New puzzle daily.", icon: "word", href: "/games/word-guess", status: "available", daily: true, ready: true },
  { key: "mini-sudoku", title: "Mini Sudoku", description: "Fill the 6×6 grid. A fresh daily puzzle.", icon: "sudoku", href: "/games/mini-sudoku", status: "available", daily: true, ready: true },
  { key: "number-merge", title: "Number Merge", description: "Slide and merge tiles to reach a bigger number.", icon: "merge", href: "/games/number-merge", status: "available", ready: true },
  { key: "memory-match", title: "Memory Match", description: "Flip cards and find matching pairs.", icon: "memory", href: "/games/memory-match", status: "available", ready: true },
  { key: "logic-gates", title: "Logic Gates", description: "Flip inputs, light the bulb. Learn gates hands-on.", icon: "circuit", href: "/games/logic-gates", status: "available", ready: true },
  { key: "tech-quiz", title: "Startup & Tech Quiz", description: "10 quick questions on startups, electronics and tech.", icon: "quiz", href: "/games/tech-quiz", status: "available", ready: true },
  { key: "logic-grid", title: "Logic Grid", description: "Quick logic puzzles to warm up your brain.", icon: "puzzle", href: "/games/logic-grid", status: "coming-soon" },
  { key: "word-sprint", title: "Word Sprint", description: "Build words against the clock.", icon: "type", href: "/games/word-sprint", status: "coming-soon" },
  { key: "number-dash", title: "Number Dash", description: "Fast mental math challenges.", icon: "hash", href: "/games/number-dash", status: "coming-soon" },
]
