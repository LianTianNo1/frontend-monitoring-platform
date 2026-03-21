import { SectionCard } from '@monitor/ui-kit';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchIssueDetail, fetchIssues, updateIssue } from '../lib/api';

export function IssuesPage() {
  const navigate = useNavigate();
  const [env, setEnv] = useState('');
  const [release, setRelease] = useState('');
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '14d' | '30d'>('7d');
  const filters = useMemo(() => ({ env: env || undefined, release: release || undefined, dateRange }), [env, release, dateRange]);
  const { data: issues, loading, error } = usePollingApiQuery(() => fetchIssues(filters), 3000, [env, release, dateRange]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchIssueDetail(selectedId) : Promise.resolve(null)),
    3000,
    [selectedId],
  );

  async function updateCurrentIssue(input: { status?: 'open' | 'resolved' | 'ignored'; assignee?: string | null }) {
    if (!selectedId) return;
    await updateIssue(selectedId, input);
  }

  return (
    <SectionCard
      title="Issue 列表"
      subtitle="示例页面展示未来的聚合视图形态"
      accent="linear-gradient(135deg, #293557, #465d94)"
    >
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

      {error ? <p className="status-message error">加载失败: {error}</p> : null}
      {loading && !issues ? <p className="status-message">Issue 数据加载中...</p> : null}

      <div className="issue-list">
        {(issues ?? []).map((issue) => (
          <article className="issue-card clickable-card" key={issue.id} onClick={() => setSelectedId(issue.id)}>
            <div>
              <h3>{issue.title}</h3>
              <p>
                {issue.environment} / {issue.page} / {issue.browser} / 最近出现 {issue.lastSeenAt}
              </p>
            </div>
            <div className="issue-side">
              <strong>{issue.count}</strong>
              <span>{issue.fingerprint}</span>
            </div>
          </article>
        ))}
        {!loading && !error && !issues?.length ? <p className="status-message">暂无错误聚合数据。</p> : null}
      </div>

      {selectedId ? (
        <div className="detail-drawer">
          <div className="detail-header">
            <h3>Issue 详情</h3>
            <button onClick={() => setSelectedId(null)}>关闭</button>
          </div>
          {detail.error ? <p className="status-message error">详情加载失败: {detail.error}</p> : null}
          {detail.loading ? <p className="status-message">Issue 详情加载中...</p> : null}
          {detail.data ? (
            <div className="detail-body">
              <p><strong>标题:</strong> {detail.data.title}</p>
              <p><strong>发生时间:</strong> {detail.data.latestOccurredAt}</p>
              <p><strong>页面:</strong> {detail.data.page}</p>
              <p><strong>状态:</strong> {detail.data.status}</p>
              <p><strong>指派:</strong> {detail.data.assignee ?? '未指派'}</p>
              <p><strong>回归:</strong> {detail.data.isRegression ? '是' : '否'}</p>
              <p><strong>相似事件:</strong> {detail.data.similarCount}</p>
              <div className="issue-actions">
                <button onClick={() => void updateCurrentIssue({ status: 'resolved' })}>标记已解决</button>
                <button onClick={() => void updateCurrentIssue({ status: 'ignored' })}>忽略</button>
                <button onClick={() => void updateCurrentIssue({ status: 'open', assignee: 'lang' })}>指派给 lang</button>
                <button onClick={() => {
                  if (detail.data?.replay) {
                    navigate(`/replays?replayId=${detail.data.replay.id}&at=${detail.data.replayAnchors[0]?.timestamp ?? 0}`);
                  }
                }}>
                  打开关联回放
                </button>
              </div>
              <p><strong>回放:</strong> {detail.data.replay ? `${detail.data.replay.id} / ${detail.data.replay.duration}` : '暂无关联回放'}</p>
              <h4>错误样本</h4>
              <table className="data-table compact-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>Session</th>
                    <th>消息</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.data.samples.map((sample) => (
                    <tr key={sample.eventId}>
                      <td>{sample.occurredAt}</td>
                      <td>{sample.sessionId}</td>
                      <td>{sample.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h4>关联事件</h4>
              <div className="issue-timeline">
                {detail.data.relatedEvents.map((event) => (
                  <button
                    className="issue-timeline-item"
                    key={event.id}
                    onClick={() => detail.data?.replay && navigate(`/replays?replayId=${detail.data.replay.id}&at=${event.timestamp}`)}
                    type="button"
                  >
                    <div className="issue-timeline-time">{event.occurredAt}</div>
                    <div className="issue-timeline-content">
                      <strong>{event.type}</strong>
                      <p>{event.payloadPreview}</p>
                    </div>
                  </button>
                ))}
              </div>
              <h4>回放时间锚点</h4>
              <div className="timeline-anchor-list">
                {detail.data.replayAnchors.map((anchor, index) => (
                  <button
                    className="timeline-anchor clickable-card"
                    key={`${anchor.occurredAt}-${index}`}
                    onClick={() => detail.data?.replay && navigate(`/replays?replayId=${detail.data.replay.id}&at=${anchor.timestamp}`)}
                    type="button"
                  >
                    <strong>{anchor.occurredAt}</strong>
                    <span>{anchor.type}</span>
                    <p>{anchor.label}</p>
                  </button>
                ))}
              </div>
              <h4>反解堆栈</h4>
              <pre>{JSON.stringify(detail.data.mappedFrames, null, 2)}</pre>
              <h4>源码片段</h4>
              <pre>{detail.data.sourceSnippet.map((line) => `${line.highlight ? '>' : ' '} ${line.lineNumber} ${line.content}`).join('\n') || '暂无源码片段'}</pre>
              <h4>原始堆栈</h4>
              <pre>{detail.data.stack ?? '无堆栈'}</pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </SectionCard>
  );
}
