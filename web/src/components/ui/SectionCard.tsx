import Link from "next/link";

type SectionCardProps = {
  title: string;
  description?: string;
  href: string;
  icon?: string;
};

export function SectionCard({ title, description, href, icon }: SectionCardProps) {
  return (
    <Link href={href} className="card card-interactive" style={{ padding: 16, display: "block" }}>
      {icon ? <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>{icon}</div> : null}
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{title}</div>
      {description ? <div className="muted" style={{ fontSize: 13, lineHeight: 1.4 }}>{description}</div> : null}
    </Link>
  );
}
