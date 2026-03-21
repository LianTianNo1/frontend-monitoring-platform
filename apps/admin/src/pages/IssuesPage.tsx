import { SectionCard } from '@monitor/ui-kit';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchIssues } from '../lib/api';

export function IssuesPage() {
  const { data: issues, loading, error } = usePollingApiQuery(fetchIssues);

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
          <article className="issue-card" key={issue.id}>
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
    </SectionCard>
  );
}
