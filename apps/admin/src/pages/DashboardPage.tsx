import { MetricCard, SectionCard } from '@monitor/ui-kit';
import { useMemo, useState } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { EChart } from '../components/EChart';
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
  const trendOption = useMemo<EChartsOption>(() => ({
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(7, 17, 25, 0.92)',
      borderColor: 'rgba(140, 222, 255, 0.18)',
      textStyle: { color: '#eff5f8' },
    },
    legend: {
      top: 0,
      textStyle: { color: 'rgba(239,245,248,0.72)' },
      data: ['错误事件', '性能异常', '请求超时'],
    },
    grid: { left: 8, right: 12, top: 48, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category' as const,
      data: trendRows.map((item) => item.date),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
      axisLabel: { color: 'rgba(239,245,248,0.58)' },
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
        itemStyle: { color: '#84ddff' },
        lineStyle: { width: 3, color: '#84ddff' },
        areaStyle: { color: 'rgba(132,221,255,0.14)' },
        data: trendRows.map((item) => item.errorCount),
      },
      {
        name: '性能异常',
        type: 'line' as const,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#5ce3b2' },
        lineStyle: { width: 2, color: '#5ce3b2' },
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
        data: trendRows.map((item) => item.timeoutCount),
      },
    ],
  }), [trendRows]);

  const issueBarOption = useMemo<EChartsOption>(() => ({
    grid: { left: 0, right: 0, top: 12, bottom: 0, containLabel: true },
    xAxis: {
      type: 'value' as const,
      axisLabel: { color: 'rgba(239,245,248,0.52)' },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    },
    yAxis: {
      type: 'category' as const,
      data: (issues ?? []).slice(0, 5).map((item) => item.title.slice(0, 16)),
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
        data: (issues ?? []).slice(0, 5).map((item) => item.count),
      },
    ],
  }), [issues]);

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
        <EChart height={340} option={trendOption} />
      </SectionCard>

      <SectionCard
        title="高优先级 Issue"
        subtitle="按影响用户与频次排序"
        accent="linear-gradient(135deg, #5c3410, #a8672f)"
      >
        <div className="dashboard-split">
          <div>
            <EChart height={280} option={issueBarOption} />
          </div>
          <div className="issue-highlight-list">
            {(issues ?? []).slice(0, 4).map((issue) => (
              <article className="issue-highlight-item" key={issue.id}>
                <div>
                  <h4>{issue.title}</h4>
                  <p>{issue.page} / {issue.environment} / {issue.lastSeenAt}</p>
                </div>
                <strong>{issue.count}</strong>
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
