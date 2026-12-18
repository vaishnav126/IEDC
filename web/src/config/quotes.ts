export type EventFee = {
  amount: number; // INR, 0 = free
  currency: "INR";
};

export type Quote = {
  text: string;
  attribution: string; // use "Unknown" if unsure
};

export const QUOTES: Quote[] = [
  { text: "The best way to predict the future is to create it.", attribution: "Peter Drucker" },
  { text: "Innovation distinguishes between a leader and a follower.", attribution: "Steve Jobs" },
  { text: "It's not about ideas. It's about making ideas happen.", attribution: "Scott Belsky" },
  { text: "The only way to do great work is to love what you do.", attribution: "Steve Jobs" },
  { text: "Build something 100 people love, not something 1 million people kind of like.", attribution: "Brian Chesky" },
  { text: "Fall seven times and stand up eight.", attribution: "Unknown" },
  { text: "An entrepreneur is someone who jumps off a cliff and builds a plane on the way down.", attribution: "Reid Hoffman" },
  { text: "The secret of getting ahead is getting started.", attribution: "Mark Twain" },
  { text: "Dream big. Start small. Act now.", attribution: "Robin Sharma" },
  { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", attribution: "Winston Churchill" },
  { text: "Do one thing every day that scares you.", attribution: "Eleanor Roosevelt" },
  { text: "What you do makes a difference, and you have to decide what kind of difference you want to make.", attribution: "Jane Goodall" },
  { text: "The biggest risk is not taking any risk.", attribution: "Mark Zuckerberg" },
  { text: "Ideas are easy. Implementation is hard.", attribution: "Guy Kawasaki" },
  { text: "Make something people want.", attribution: "Paul Graham" },
  { text: "If you're not embarrassed by the first version of your product, you've launched too late.", attribution: "Reid Hoffman" },
  { text: "Chase the vision, not the money; the money will end up following you.", attribution: "Tony Hsieh" },
  { text: "The way to get started is to quit talking and begin doing.", attribution: "Walt Disney" },
  { text: "You don't have to be great to start, but you have to start to be great.", attribution: "Zig Ziglar" },
  { text: "Small deeds done are better than great deeds planned.", attribution: "Peter Marshall" },
  { text: "Opportunities don't happen. You create them.", attribution: "Chris Grosser" },
  { text: "Everything you’ve ever wanted is on the other side of fear.", attribution: "George Addair" },
  { text: "A person who never made a mistake never tried anything new.", attribution: "Albert Einstein" },
  { text: "Execution is everything.", attribution: "Unknown" },
  { text: "Stay hungry. Stay foolish.", attribution: "Stewart Brand" },
  { text: "The best time to plant a tree was 20 years ago. The second best time is now.", attribution: "Unknown" },
  { text: "Courage is resistance to fear, mastery of fear, not absence of fear.", attribution: "Mark Twain" },
  { text: "It always seems impossible until it's done.", attribution: "Nelson Mandela" },
  { text: "Don't worry about failure; you only have to be right once.", attribution: "Drew Houston" },
  { text: "Learn from yesterday, live for today, hope for tomorrow.", attribution: "Albert Einstein" },
  { text: "Act as if what you do makes a difference. It does.", attribution: "William James" },
];

/** Deterministic quote for a given date (local date string YYYY-MM-DD). */
export function getQuoteForDate(date = new Date()): Quote {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  // Simple stable hash of day number.
  const key = y * 10000 + m * 100 + d;
  const idx = Math.abs(key) % QUOTES.length;
  return QUOTES[idx];
}
