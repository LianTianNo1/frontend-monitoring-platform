import { SectionCard } from '@monitor/ui-kit';
import { useState } from 'react';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchIssueDetail, fetchIssues } from '../lib/api';

export function IssuesPage() {
  const { data: issues, loading, error } = usePollingApiQuery(fetchIssues);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchIssueDetail(selectedId) : Promise.resolve(null)),
    3000,
  );

  return (
    <SectionCard
      title="Issue 列表"
      subtitle="示例页面展示未来的聚合视图形态"
      accent="linear-gradient(135deg, #293557, #465d94)"
    >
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
              <table className="data-table compact-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>类型</th>
                    <th>摘要</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.data.relatedEvents.map((event) => (
                    <tr key={event.id}>
                      <td>{event.occurredAt}</td>
                      <td>{event.type}</td>
                      <td>{event.payloadPreview}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h4>回放时间锚点</h4>
              <div className="timeline-anchor-list">
                {detail.data.replayAnchors.map((anchor, index) => (
                  <div className="timeline-anchor" key={`${anchor.occurredAt}-${index}`}>
                    <strong>{anchor.occurredAt}</strong>
                    <span>{anchor.type}</span>
                    <p>{anchor.label}</p>
                  </div>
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
