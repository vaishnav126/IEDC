export type GameDef = {
  slug: string;
  title: string;
  description: string;
  icon: string; // key used by GameCenter icon renderer
  route: string;
  daily?: boolean;
  ready: boolean;
};

export const GAMES: GameDef[] = [
  {
    slug: "word-guess",
    title: "Word Guess",
    description: "Guess the 5-letter word in 6 tries. A new puzzle every day.",
    icon: "word",
    route: "/games/word-guess",
    daily: true,
    ready: true,
  },
  {
    slug: "mini-sudoku",
    title: "Mini Sudoku",
    description: "Fill the 6×6 grid. A fresh daily puzzle.",
    icon: "sudoku",
    route: "/games/mini-sudoku",
    daily: true,
    ready: true,
  },
  {
    slug: "number-merge",
    title: "Number Merge",
    description: "Slide and merge tiles to reach a bigger number.",
    icon: "merge",
    route: "/games/number-merge",
    ready: true,
  },
  {
    slug: "memory-match",
    title: "Memory Match",
    description: "Flip cards and find matching pairs.",
    icon: "memory",
    route: "/games/memory-match",
    ready: true,
  },
  {
    slug: "logic-gates",
    title: "Logic Gates",
    description: "Flip inputs, light the bulb. Learn gates hands-on.",
    icon: "circuit",
    route: "/games/logic-gates",
    ready: true,
  },
  {
    slug: "tech-quiz",
    title: "Startup & Tech Quiz",
    description: "10 quick questions on startups, electronics and tech.",
    icon: "quiz",
    route: "/games/tech-quiz",
    ready: true,
  },
];

export function getGameBySlug(slug: string): GameDef | undefined {
  return GAMES.find((g) => g.slug === slug);
}
