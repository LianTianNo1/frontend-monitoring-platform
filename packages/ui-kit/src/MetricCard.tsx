import type { ReactNode } from 'react';

type MetricCardProps = {
  label: string;
  value: string;
  trend: string;
  icon?: ReactNode;
};

export function MetricCard({ label, value, trend, icon }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        {icon ?? <span className="metric-dot" />}
      </div>
      <strong>{value}</strong>
      <p>{trend}</p>
    </article>
  );
}
