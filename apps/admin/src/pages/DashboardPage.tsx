import { MetricCard, SectionCard } from '@monitor/ui-kit';
import { useMemo, useState } from 'react';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchIssues, fetchOverview } from '../lib/api';

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

export function DashboardPage() {
  const [env, setEnv] = useState('');
  const [release, setRelease] = useState('');
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '14d' | '30d'>('7d');
  const filters = useMemo(() => ({ env: env || undefined, release: release || undefined, dateRange }), [env, release, dateRange]);
  const { data: overview, loading, error } = usePollingApiQuery(() => fetchOverview(filters), 3000, [env, release, dateRange]);
  const { data: issues } = usePollingApiQuery(() => fetchIssues(filters), 3000, [env, release, dateRange]);
  const hasMetrics =
    !!overview &&
    (overview.errors24h > 0 ||
      overview.affectedUsers > 0 ||
      overview.replaySessions > 0 ||
      overview.formSuccessRate > 0);

  const metrics = overview
    ? [
        { label: '24h 错误数', value: String(overview.errors24h), trend: hasMetrics ? '实时数据' : '暂无数据' },
        { label: '受影响用户', value: String(overview.affectedUsers), trend: hasMetrics ? '实时数据' : '暂无数据' },
        { label: 'LCP P75', value: overview.lcpP75, trend: hasMetrics ? '等待性能上报' : '暂无数据' },
        {
          label: '表单提交成功率',
          value: formatPercent(overview.formSuccessRate),
          trend: hasMetrics ? '实时数据' : '暂无数据',
        },
      ]
    : [];

  const trendRows = overview?.stabilityTrend ?? [];
  const maxTrendValue = Math.max(
    1,
    ...trendRows.map((item) => item.errorCount + item.performanceCount + item.timeoutCount),
  );

  return (
    <div className="page-grid">
      <section className="filter-bar">
        <select value={env} onChange={(event) => setEnv(event.target.value)}>
          <option value="">全部环境</option>
          <option value="dev">dev</option>
          <option value="staging">staging</option>
          <option value="prod">prod</option>
        </select>
        <input value={release} onChange={(event) => setRelease(event.target.value)} placeholder="过滤 release" />
        <select value={dateRange} onChange={(event) => setDateRange(event.target.value as '24h' | '7d' | '14d' | '30d')}>
          <option value="24h">24h</option>
          <option value="7d">7d</option>
          <option value="14d">14d</option>
          <option value="30d">30d</option>
        </select>
      </section>

      {error ? <p className="status-message error">API 加载失败: {error}</p> : null}
      {loading && !overview ? <p className="status-message">概览数据加载中...</p> : null}

      <section className="metric-grid">
        {metrics.map((item) => (
          <MetricCard key={item.label} {...item} />
        ))}
      </section>

      {!loading && !error && !hasMetrics ? (
        <p className="status-message">当前数据库还没有监控数据，请先在 demo 页触发事件。</p>
      ) : null}

      <SectionCard
        title="稳定性趋势"
        subtitle="最近 7 天错误与性能总览"
        accent="linear-gradient(135deg, #103d5c, #2a6f8f)"
      >
        <div className="chart-placeholder">
          <div className="bars">
            {trendRows.map((item) => (
              <span
                key={item.date}
                title={`${item.date} 错误:${item.errorCount} 性能:${item.performanceCount} 超时:${item.timeoutCount}`}
                style={{
                  height: `${Math.max(8, ((item.errorCount + item.performanceCount + item.timeoutCount) / maxTrendValue) * 100)}%`,
                }}
              />
            ))}
          </div>
          <div className="date-row">
            {trendRows.map((item) => (
              <span key={item.date}>{item.date}</span>
            ))}
          </div>
          <div className="legend-row">
            <span>错误事件</span>
            <span>性能异常</span>
            <span>请求超时</span>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="高优先级 Issue"
        subtitle="按影响用户与频次排序"
        accent="linear-gradient(135deg, #5c3410, #a8672f)"
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>错误</th>
              <th>页面</th>
              <th>频次</th>
              <th>等级</th>
            </tr>
          </thead>
          <tbody>
            {(issues ?? []).slice(0, 3).map((issue) => (
              <tr key={issue.id}>
                <td>{issue.title}</td>
                <td>{issue.page}</td>
                <td>{issue.count} 次</td>
                <td>{issue.level}</td>
              </tr>
            ))}
            {!issues?.length ? (
              <tr>
                <td colSpan={4}>暂无 Issue 数据</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </SectionCard>

      <SectionCard
        title="推荐里程碑"
        subtitle="建议按这个顺序推进编码"
        accent="linear-gradient(135deg, #183d30, #287457)"
      >
        <ol className="milestone-list">
          <li>打通 SDK 错误上报到 ingest-api</li>
          <li>接上 Issue 列表和详情页</li>
          <li>加入 Source Map 和版本管理</li>
          <li>叠加 Session Replay 和表单漏斗</li>
        </ol>
      </SectionCard>
    </div>
  );
}
