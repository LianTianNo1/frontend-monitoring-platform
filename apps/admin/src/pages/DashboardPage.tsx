import { MetricCard, SectionCard } from '@monitor/ui-kit';
import { useMemo, useState } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { EChart } from '../components/EChart';
import { useProjectContext } from '../context/ProjectContext';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchIssues, fetchOverview } from '../lib/api';

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat('zh-CN', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function DashboardPage() {
  const { currentProjectId } = useProjectContext();
  const [env, setEnv] = useState('');
  const [release, setRelease] = useState('');
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '14d' | '30d'>('7d');
  const filters = useMemo(() => ({ projectId: currentProjectId || undefined, env: env || undefined, release: release || undefined, dateRange }), [currentProjectId, env, release, dateRange]);
  const { data: overview, loading, error } = usePollingApiQuery(() => fetchOverview(filters), 3000, [currentProjectId, env, release, dateRange]);
  const { data: issues } = usePollingApiQuery(() => fetchIssues(filters), 3000, [currentProjectId, env, release, dateRange]);
  const hasMetrics =
    !!overview &&
    (overview.errors24h > 0 ||
      overview.affectedUsers > 0 ||
      overview.replaySessions > 0 ||
      overview.formSuccessRate > 0);

  const metrics = overview
    ? [
        { label: '24h 错误数', value: String(overview.errors24h), trend: hasMetrics ? '较上一轮持续刷新' : '暂无数据' },
        { label: '受影响用户', value: String(overview.affectedUsers), trend: hasMetrics ? '核心影响面监控中' : '暂无数据' },
        { label: 'LCP P75', value: overview.lcpP75, trend: hasMetrics ? '性能窗口实时聚合' : '暂无数据' },
        {
          label: '表单提交成功率',
          value: formatPercent(overview.formSuccessRate),
          trend: hasMetrics ? '转化链路持续跟踪' : '暂无数据',
        },
      ]
    : [];

  const trendRows = overview?.stabilityTrend ?? [];
  const trendOption = useMemo<EChartsOption>(() => ({
    animationDuration: 700,
    animationEasing: 'cubicOut',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(7, 17, 25, 0.92)',
      borderColor: 'rgba(140, 222, 255, 0.18)',
      textStyle: { color: '#eff5f8' },
    },
    legend: {
      top: 0,
      itemGap: 20,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: 'rgba(239,245,248,0.72)' },
      data: ['错误事件', '性能异常', '请求超时'],
    },
    grid: { left: 8, right: 12, top: 56, bottom: 12, containLabel: true },
    xAxis: {
      type: 'category' as const,
      data: trendRows.map((item) => item.date),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
      axisLabel: { color: 'rgba(239,245,248,0.58)' },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value' as const,
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      axisLabel: { color: 'rgba(239,245,248,0.52)' },
    },
    series: [
      {
        name: '错误事件',
        type: 'line' as const,
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        showSymbol: false,
        itemStyle: { color: '#84ddff' },
        lineStyle: { width: 3, color: '#84ddff' },
        areaStyle: { color: 'rgba(132,221,255,0.14)' },
        emphasis: { focus: 'series' },
        data: trendRows.map((item) => item.errorCount),
      },
      {
        name: '性能异常',
        type: 'line' as const,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: false,
        itemStyle: { color: '#5ce3b2' },
        lineStyle: { width: 2, color: '#5ce3b2' },
        areaStyle: { color: 'rgba(92,227,178,0.08)' },
        emphasis: { focus: 'series' },
        data: trendRows.map((item) => item.performanceCount),
      },
      {
        name: '请求超时',
        type: 'bar' as const,
        barWidth: 18,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#ffd28a' },
            { offset: 1, color: '#ff9f5a' },
          ]),
          borderRadius: [8, 8, 0, 0],
        },
        emphasis: { focus: 'series' },
        data: trendRows.map((item) => item.timeoutCount),
      },
    ],
  }), [trendRows]);

  const topIssues = (issues ?? []).slice(0, 5);

  const issueBarOption = useMemo<EChartsOption>(() => ({
    animationDuration: 700,
    animationEasing: 'cubicOut',
    grid: { left: 0, right: 8, top: 12, bottom: 0, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: 'rgba(7, 17, 25, 0.92)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#eff5f8' },
    },
    xAxis: {
      type: 'value' as const,
      axisLabel: { color: 'rgba(239,245,248,0.52)' },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'category' as const,
      data: topIssues.map((item) => item.title.slice(0, 18)),
      axisLabel: { color: 'rgba(239,245,248,0.7)' },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series: [
      {
        type: 'bar' as const,
        barWidth: 14,
        itemStyle: {
          color: '#ff9f5a',
          borderRadius: [0, 10, 10, 0],
        },
        data: topIssues.map((item) => item.count),
      },
    ],
  }), [topIssues]);

  const totalIssueCount = (issues ?? []).reduce((sum, item) => sum + item.count, 0);
  const openIssueCount = (issues ?? []).filter((item) => item.status === 'open').length;
  const regressionCount = (issues ?? []).filter((item) => item.isRegression).length;
  const activeCoverage = overview ? `${formatCompactNumber(overview.affectedUsers)} 用户` : '--';

  return (
    <div className="page-grid">
      <section className="dashboard-hero">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Ops Snapshot</p>
          <h3>将错误、性能与版本信号收束成一个可执行的监控总览。</h3>
          <p>以时间窗、环境与发布版本为主轴，快速识别异常峰值、重要回归和高影响 issue。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Issue Volume</span>
            <strong>{formatCompactNumber(totalIssueCount)}</strong>
          </div>
          <div>
            <span>Open Queue</span>
            <strong>{openIssueCount}</strong>
          </div>
          <div>
            <span>Coverage</span>
            <strong>{activeCoverage}</strong>
          </div>
        </div>
      </section>

      <section className="filter-panel">
        <div className="filter-panel-heading">
          <div>
            <p className="eyebrow">Filter Scope</p>
            <h3>当前分析窗口</h3>
          </div>
          <span className="filter-panel-note">自动轮询中</span>
        </div>
        <section className="filter-bar">
          <label className="filter-field">
            <span>环境</span>
            <select value={env} onChange={(event) => setEnv(event.target.value)}>
              <option value="">全部环境</option>
              <option value="dev">dev</option>
              <option value="staging">staging</option>
              <option value="prod">prod</option>
            </select>
          </label>
          <label className="filter-field filter-field-wide">
            <span>Release</span>
            <input value={release} onChange={(event) => setRelease(event.target.value)} placeholder="过滤 release，例如 2026.03.21" />
          </label>
          <label className="filter-field">
            <span>时间窗</span>
            <select value={dateRange} onChange={(event) => setDateRange(event.target.value as '24h' | '7d' | '14d' | '30d')}>
              <option value="24h">24h</option>
              <option value="7d">7d</option>
              <option value="14d">14d</option>
              <option value="30d">30d</option>
            </select>
          </label>
        </section>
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

      <section className="dashboard-analytics-grid">
        <SectionCard
          title="稳定性趋势"
          subtitle="最近时间窗内错误、性能与超时信号对比"
          accent="linear-gradient(135deg, #103d5c, #2a6f8f)"
        >
          <div className="dashboard-chart-meta">
            <div>
              <span>聚合维度</span>
              <strong>Errors / Performance / Timeout</strong>
            </div>
            <div>
              <span>数据刷新</span>
              <strong>3s 轮询</strong>
            </div>
          </div>
          <EChart height={360} option={trendOption} />
        </SectionCard>

        <div className="dashboard-side-stack">
          <article className="ops-mini-card ops-mini-card-amber">
            <span>Regression Issues</span>
            <strong>{regressionCount}</strong>
            <p>检测到可能与近期发布相关的回归问题。</p>
          </article>
          <article className="ops-mini-card ops-mini-card-mint">
            <span>API Failure Rate</span>
            <strong>{overview?.apiFailureRate ?? '--'}</strong>
            <p>与性能及错误事件联动观察接口可靠性。</p>
          </article>
          <article className="ops-mini-card ops-mini-card-cyan">
            <span>Replay Sessions</span>
            <strong>{overview ? formatCompactNumber(overview.replaySessions) : '--'}</strong>
            <p>可进入回放的数据样本池规模。</p>
          </article>
        </div>
      </section>

      <SectionCard
        title="高优先级 Issue"
        subtitle="按影响用户与频次排序，便于快速进入处置队列"
        accent="linear-gradient(135deg, #5c3410, #a8672f)"
      >
        <div className="dashboard-split">
          <div className="dashboard-chart-panel">
            <div className="panel-kpi-row">
              <div>
                <span>Top 5 聚合频次</span>
                <strong>{formatCompactNumber(topIssues.reduce((sum, item) => sum + item.count, 0))}</strong>
              </div>
              <div>
                <span>活跃环境</span>
                <strong>{env || 'all envs'}</strong>
              </div>
            </div>
            <EChart height={320} option={issueBarOption} />
          </div>
          <div className="issue-highlight-list">
            {(issues ?? []).slice(0, 4).map((issue) => (
              <article className="issue-highlight-item" key={issue.id}>
                <div className="issue-highlight-main">
                  <div className={`issue-level-pill issue-level-${issue.level.toLowerCase()}`}>{issue.level}</div>
                  <div>
                    <h4>{issue.title}</h4>
                    <p>{issue.page} / {issue.environment} / 最近出现 {issue.lastSeenAt}</p>
                  </div>
                </div>
                <div className="issue-highlight-side">
                  <strong>{issue.count}</strong>
                  <span>{issue.status}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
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
