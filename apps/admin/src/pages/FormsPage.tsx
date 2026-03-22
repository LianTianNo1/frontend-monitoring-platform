import { SectionCard } from '@monitor/ui-kit';
import { useMemo } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchFormsWithFilters } from '../lib/api';

export function FormsPage() {
  const { currentProjectId } = useProjectContext();
  const { data: forms, loading, error } = usePollingApiQuery(() => fetchFormsWithFilters({ projectId: currentProjectId || undefined }), 3000, [currentProjectId]);
  const totals = useMemo(() => {
    const rows = forms ?? [];
    const totalSubmits = rows.reduce((sum, item) => sum + item.submits, 0);
    const successRates = rows
      .map((item) => Number.parseFloat(item.successRate))
      .filter((value) => Number.isFinite(value));
    const abandonRates = rows
      .map((item) => Number.parseFloat(item.abandonRate))
      .filter((value) => Number.isFinite(value));

    const avgSuccess = successRates.length
      ? `${(successRates.reduce((sum, item) => sum + item, 0) / successRates.length).toFixed(1)}%`
      : '--';
    const avgAbandon = abandonRates.length
      ? `${(abandonRates.reduce((sum, item) => sum + item, 0) / abandonRates.length).toFixed(1)}%`
      : '--';

    return {
      totalSubmits,
      avgSuccess,
      avgAbandon,
      topRisk: rows[0]?.topErrorField ?? '--',
    };
  }, [forms]);

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-forms">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Conversion Signals</p>
          <h3>把提交成功率、流失率和字段失败热点收束到同一张表单运营视图。</h3>
          <p>适合用于排查 checkout、注册、支付等关键表单链路，在前端异常与回放之间建立更清晰的转化上下文。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Total Submits</span>
            <strong>{totals.totalSubmits}</strong>
          </div>
          <div>
            <span>Avg Success</span>
            <strong>{totals.avgSuccess}</strong>
          </div>
          <div>
            <span>Avg Abandon</span>
            <strong>{totals.avgAbandon}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="表单分析"
        subtitle="提升字段级洞察与信息密度，弱化简单报表感"
        accent="linear-gradient(135deg, #1e473f, #2f8a79)"
      >
        {error ? <p className="status-message error">加载失败: {error}</p> : null}
        {loading && !forms ? <p className="status-message">表单数据加载中...</p> : null}

        <div className="forms-grid">
          <div className="monitoring-kpi-strip monitoring-kpi-strip-wide">
            <article className="monitoring-mini-stat monitoring-mini-stat-mint">
              <span>Top Risk Field</span>
              <strong>{totals.topRisk}</strong>
            </article>
            <article className="monitoring-mini-stat monitoring-mini-stat-neutral">
              <span>Tracked Forms</span>
              <strong>{forms?.length ?? 0}</strong>
            </article>
            <article className="monitoring-mini-stat monitoring-mini-stat-alert">
              <span>Focus</span>
              <strong>Funnel Health</strong>
            </article>
          </div>

          <div className="forms-list-shell">
            {(forms ?? []).map((row) => {
              const successValue = Math.max(0, Math.min(100, Number.parseFloat(row.successRate) || 0));
              const abandonValue = Math.max(0, Math.min(100, Number.parseFloat(row.abandonRate) || 0));

              return (
                <article className="form-analytics-card" key={row.formId}>
                  <div className="form-analytics-head">
                    <div>
                      <p className="eyebrow">Form</p>
                      <h3>{row.formId}</h3>
                    </div>
                    <div className="form-analytics-volume">
                      <span>提交量</span>
                      <strong>{row.submits}</strong>
                    </div>
                  </div>

                  <div className="form-analytics-bars">
                    <div>
                      <div className="form-analytics-label-row">
                        <span>成功率</span>
                        <strong>{row.successRate}</strong>
                      </div>
                      <div className="progress-track">
                        <span className="progress-fill progress-fill-mint" style={{ width: `${successValue}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="form-analytics-label-row">
                        <span>放弃率</span>
                        <strong>{row.abandonRate}</strong>
                      </div>
                      <div className="progress-track">
                        <span className="progress-fill progress-fill-amber" style={{ width: `${abandonValue}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="form-analytics-footer">
                    <span className="table-chip table-chip-warn">热点字段</span>
                    <strong>{row.topErrorField}</strong>
                  </div>
                </article>
              );
            })}

            {!loading && !error && !forms?.length ? <p className="status-message">暂无表单分析数据</p> : null}
          </div>

          <div className="monitoring-table-shell">
            <div className="monitoring-table-headline">
              <strong>紧凑数据表</strong>
              <span>适合对比多个表单</span>
            </div>
            <div className="monitoring-table-wrap">
              <table className="data-table data-table-dense">
                <thead>
                  <tr>
                    <th>表单</th>
                    <th>提交量</th>
                    <th>成功率</th>
                    <th>放弃率</th>
                    <th>热点字段</th>
                  </tr>
                </thead>
                <tbody>
                  {(forms ?? []).map((row) => (
                    <tr key={row.formId}>
                      <td><strong>{row.formId}</strong></td>
                      <td>{row.submits}</td>
                      <td>{row.successRate}</td>
                      <td>{row.abandonRate}</td>
                      <td>{row.topErrorField}</td>
                    </tr>
                  ))}
                  {!forms?.length ? (
                    <tr>
                      <td colSpan={5}>暂无表单分析数据</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
