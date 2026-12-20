import { getQuoteForDate } from "../../config/quotes";

export function QuoteSection({ quote }: { quote?: { text: string; attribution: string } }) {
  const q = quote || getQuoteForDate(new Date());
  return (
    <section aria-label="Quote" style={{ padding: "10px 8px 4px", textAlign: "center" }}>
      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.8, fontStyle: "italic" }}>
        “{q.text}”
      </p>
      <p className="muted" style={{ margin: "8px 0 0", fontSize: 12, letterSpacing: "0.02em" }}>
        — {q.attribution}
      </p>
    </section>
  );
}
