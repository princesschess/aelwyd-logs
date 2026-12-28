import type { ReactNode } from "react";

export function PageHead({ eyebrow, title, desc, right }: { eyebrow?: ReactNode; title: ReactNode; desc?: ReactNode; right?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        {eyebrow && <div className="eyebrow">{typeof eyebrow === "string" ? `✦ ${eyebrow}` : eyebrow}</div>}
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {right && <div className="right">{right}</div>}
    </header>
  );
}

export function Card({ title, right, children, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {right && <div className="right">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
