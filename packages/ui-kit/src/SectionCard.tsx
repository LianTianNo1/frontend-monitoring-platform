import type { PropsWithChildren } from 'react';

type SectionCardProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  accent?: string;
}>;

export function SectionCard({ title, subtitle, accent, children }: SectionCardProps) {
  return (
    <section className="section-card">
      <div className="section-header">
        <div>
          <h3>{title}</h3>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        <span className="section-accent" style={{ background: accent }} />
      </div>
      {children}
    </section>
  );
}
