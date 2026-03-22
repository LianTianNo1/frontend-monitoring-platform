import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectContext } from '../context/ProjectContext';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { deleteIssue, fetchIssueDetail, fetchIssues, updateIssue } from '../lib/api';

export function IssuesPage() {
  const { currentProjectId } = useProjectContext();
  const navigate = useNavigate();
  const [env, setEnv] = useState('');
  const [release, setRelease] = useState('');
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '14d' | '30d'>('7d');
  const [pollSeed, setPollSeed] = useState(0);
  const [assignee, setAssignee] = useState('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const filters = useMemo(() => ({ projectId: currentProjectId || undefined, env: env || undefined, release: release || undefined, dateRange }), [currentProjectId, env, release, dateRange]);
  const { data: issues, loading, error } = usePollingApiQuery(() => fetchIssues(filters), 3000, [currentProjectId, env, release, dateRange, pollSeed]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchIssueDetail(selectedId) : Promise.resolve(null)),
    3000,
    [selectedId, pollSeed],
  );

  async function updateCurrentIssue(input: { status?: 'open' | 'resolved' | 'ignored'; assignee?: string | null }) {
    if (!selectedId) return;

    setActionLoading(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await updateIssue(selectedId, input);
      setPollSeed((value) => value + 1);
      if (typeof input.assignee !== 'undefined') {
        setActionMessage(input.assignee ? `已指派给 ${input.assignee}` : '已清空指派');
      } else if (input.status) {
        setActionMessage(`状态已更新为 ${input.status}`);
      }
    } catch (nextError) {
      setActionError(nextError instanceof Error ? nextError.message : 'Issue 操作失败');
    } finally {
      setActionLoading(false);
    }
  }

  async function removeCurrentIssue() {
    if (!selectedId) return;
    const confirmed = window.confirm('确认删除该 issue 及其对应错误事件？此操作会直接影响当前聚合结果。');
    if (!confirmed) {
      return;
    }

    setActionLoading(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const result = await deleteIssue(selectedId);
      setPollSeed((value) => value + 1);
      setSelectedId(null);
      setAssignee('');
      setActionMessage(`已删除 issue，移除 ${String(result.deletedEvents ?? 0)} 条事件`);
    } catch (nextError) {
      setActionError(nextError instanceof Error ? nextError.message : 'Issue 删除失败');
    } finally {
      setActionLoading(false);
    }
  }

  const issueList = issues ?? [];
  const openCount = issueList.filter((issue) => issue.status === 'open').length;
  const resolvedCount = issueList.filter((issue) => issue.status === 'resolved').length;
  const regressionCount = issueList.filter((issue) => issue.isRegression).length;
  const assignedCount = issueList.filter((issue) => issue.assignee).length;
  const selectedDetail = detail.data;
  const selectedIssue = issueList.find((issue) => issue.id === selectedId) ?? null;

  useEffect(() => {
    setAssignee(selectedDetail?.assignee ?? '');
  }, [selectedDetail?.id, selectedDetail?.assignee]);

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-issues">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Issue Triage</p>
          <h3>把错误聚合、分派与回放入口收束成同一条排障动线。</h3>
          <p>先在高密度列表判断优先级，再在详情侧栏完成指派、状态变更、样本核对与关联回放跳转。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Open Queue</span>
            <strong>{openCount}</strong>
          </div>
          <div>
            <span>Resolved</span>
            <strong>{resolvedCount}</strong>
          </div>
          <div>
            <span>Regression</span>
            <strong>{regressionCount}</strong>
          </div>
          <div>
            <span>Assigned</span>
            <strong>{assignedCount}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="Issue 列表"
        subtitle="集中处理高影响错误、回归与待分派问题"
        accent="linear-gradient(135deg, #293557, #465d94)"
      >
      <div className="issues-toolbar">
        <div className="issues-summary-grid">
          <article className="issues-summary-card">
            <span>Open Queue</span>
            <strong>{openCount}</strong>
            <p>待处置 issue</p>
          </article>
          <article className="issues-summary-card issues-summary-card-soft">
            <span>Resolved</span>
            <strong>{resolvedCount}</strong>
            <p>当前筛选条件下已解决</p>
          </article>
          <article className="issues-summary-card issues-summary-card-alert">
            <span>Regression</span>
            <strong>{regressionCount}</strong>
            <p>建议优先核查发布影响</p>
          </article>
        </div>

        <section className="filter-panel filter-panel-compact">
          <div className="filter-panel-heading">
            <div>
              <p className="eyebrow">Triage Filters</p>
              <h3>筛选与定位</h3>
            </div>
            <span className="filter-panel-note">实时同步</span>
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
              <input value={release} onChange={(event) => setRelease(event.target.value)} placeholder="过滤 release" />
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
          <div className="toolbar-meta-strip">
            <span className="table-chip table-chip-muted">assigned {assignedCount}</span>
            <span className="table-chip table-chip-muted">selected {selectedIssue?.status ?? 'none'}</span>
            <span className="table-chip table-chip-muted">range {dateRange}</span>
          </div>
        </section>
      </div>

      {error ? <p className="status-message error">加载失败: {error}</p> : null}
      {loading && !issues ? <p className="status-message">Issue 数据加载中...</p> : null}
      {actionMessage ? <p className="status-message">{actionMessage}</p> : null}
      {actionError ? <p className="status-message error">{actionError}</p> : null}

      <div className="issue-list issue-list-elevated issue-list-scrollable">
        {issueList.map((issue) => (
          <article className={selectedId === issue.id ? 'issue-card clickable-card issue-card-dense issue-card-active' : 'issue-card clickable-card issue-card-dense'} key={issue.id} onClick={() => setSelectedId(issue.id)}>
            <div className="issue-card-main">
              <div className="issue-card-topline">
                <span className={`issue-level-pill issue-level-${issue.level.toLowerCase()}`}>{issue.level}</span>
                <span className={`issue-status-pill issue-status-${issue.status}`}>{issue.status}</span>
                {issue.isRegression ? <span className="issue-flag">Regression</span> : null}
              </div>
              <h3>{issue.title}</h3>
              <p>
                {issue.environment} / {issue.page} / {issue.browser} / 最近出现 {issue.lastSeenAt}
              </p>
              <div className="issue-meta-row">
                <span>Fingerprint · {issue.fingerprint}</span>
                <span>Similar · {issue.similarCount}</span>
                <span>Assignee · {issue.assignee ?? '未指派'}</span>
              </div>
            </div>
            <div className="issue-side">
              <strong>{issue.count}</strong>
              <span>events</span>
            </div>
          </article>
        ))}
        {!loading && !error && !issues?.length ? <div className="panel-empty-state"><strong>暂无错误聚合数据</strong><span>当前筛选条件下没有 issue，可继续观察实时上报或放宽过滤条件。</span></div> : null}
      </div>

      {selectedId ? (
        <div className="detail-drawer detail-drawer-issue">
          <div className="detail-header">
            <div>
              <p className="eyebrow">Issue Detail</p>
              <h3>Issue 详情</h3>
            </div>
            <div className="detail-header-actions">
              {selectedIssue ? <span className={`issue-status-pill issue-status-${selectedIssue.status}`}>{selectedIssue.status}</span> : null}
              <button onClick={() => setSelectedId(null)}>关闭</button>
            </div>
          </div>
          {detail.error ? <p className="status-message error">详情加载失败: {detail.error}</p> : null}
          {detail.loading ? <p className="status-message">Issue 详情加载中...</p> : null}
          {selectedDetail ? (
            <div className="detail-body detail-body-rich issue-detail-body">
              <div className="detail-stat-grid">
                <article>
                  <span>最近发生</span>
                  <strong>{selectedDetail.latestOccurredAt}</strong>
                </article>
                <article>
                  <span>状态</span>
                  <strong>{selectedDetail.status}</strong>
                </article>
                <article>
                  <span>指派</span>
                  <strong>{selectedDetail.assignee ?? '未指派'}</strong>
                </article>
                <article>
                  <span>相似事件</span>
                  <strong>{selectedDetail.similarCount}</strong>
                </article>
              </div>

              <div className="detail-meta-list issue-detail-meta-grid">
                <div>
                  <span>标题</span>
                  <strong>{selectedDetail.title}</strong>
                </div>
                <div>
                  <span>页面</span>
                  <strong>{selectedDetail.page}</strong>
                </div>
                <div>
                  <span>回归</span>
                  <strong>{selectedDetail.isRegression ? '是' : '否'}</strong>
                  </div>
                </div>

                <div className="detail-pill-list detail-pill-list-compact">
                  <span className={`issue-level-pill issue-level-${selectedDetail.level.toLowerCase()}`}>{selectedDetail.level}</span>
                  <span className={`issue-status-pill issue-status-${selectedDetail.status}`}>{selectedDetail.status}</span>
                  <span className="table-chip table-chip-muted">{selectedDetail.environment}</span>
                  <span className="table-chip table-chip-muted">{selectedDetail.browser}</span>
                </div>

              <div className="issue-actions issue-actions-panel">
                <input
                  className="issue-assignee-input"
                  onChange={(event) => setAssignee(event.target.value)}
                  placeholder={selectedDetail.assignee ?? '输入指派人，例如 alice'}
                  value={assignee}
                />
                <button className="primary-action" disabled={actionLoading} onClick={() => void updateCurrentIssue({ assignee: assignee.trim() || null })}>保存指派</button>
                <button disabled={actionLoading} onClick={() => void updateCurrentIssue({ status: 'resolved' })}>标记已解决</button>
                <button className="secondary-action" disabled={actionLoading} onClick={() => void updateCurrentIssue({ status: 'open' })}>重新打开</button>
                <button className="secondary-action secondary-action-warn" disabled={actionLoading} onClick={() => void updateCurrentIssue({ status: 'ignored' })}>忽略</button>
                <button className="issue-action-danger" disabled={actionLoading} onClick={() => void removeCurrentIssue()}>删除 issue</button>
                <button onClick={() => {
                  if (selectedDetail?.replay) {
                    navigate(`/replays?replayId=${selectedDetail.replay.id}&at=${selectedDetail.replayAnchors[0]?.timestamp ?? 0}`);
                  }
                }}>
                  打开关联回放
                </button>
              </div>
              <div className="detail-subsection">
                <div className="detail-subsection-header">
                  <strong>关联回放</strong>
                  <span>{selectedDetail.replay ? `${selectedDetail.replay.id} / ${selectedDetail.replay.duration}` : '暂无关联回放'}</span>
                </div>
              </div>
              <h4>错误样本</h4>
              <div className="table-panel table-panel-scroll">
              <table className="data-table compact-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>Session</th>
                    <th>消息</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDetail.samples.map((sample) => (
                    <tr key={sample.eventId}>
                      <td>{sample.occurredAt}</td>
                      <td>{sample.sessionId}</td>
                      <td>{sample.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              <h4>关联事件</h4>
              <div className="issue-timeline issue-scroll-region">
                {selectedDetail.relatedEvents.map((event) => (
                  <button
                    className="issue-timeline-item"
                    key={event.id}
                    onClick={() => selectedDetail.replay && navigate(`/replays?replayId=${selectedDetail.replay.id}&at=${event.timestamp}`)}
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
              <div className="timeline-anchor-list issue-scroll-region">
                {selectedDetail.replayAnchors.map((anchor, index) => (
                  <button
                    className="timeline-anchor clickable-card"
                    key={`${anchor.occurredAt}-${index}`}
                    onClick={() => selectedDetail.replay && navigate(`/replays?replayId=${selectedDetail.replay.id}&at=${anchor.timestamp}`)}
                    type="button"
                  >
                    <strong>{anchor.occurredAt}</strong>
                    <span>{anchor.type}</span>
                    <p>{anchor.label}</p>
                  </button>
                ))}
              </div>
              <h4>反解堆栈</h4>
              <pre className="code-scroll-block">{JSON.stringify(selectedDetail.mappedFrames, null, 2)}</pre>
              <h4>源码片段</h4>
              <pre className="code-scroll-block">{selectedDetail.sourceSnippet.map((line) => `${line.highlight ? '>' : ' '} ${line.lineNumber} ${line.content}`).join('\n') || '暂无源码片段'}</pre>
              <h4>原始堆栈</h4>
              <pre className="code-scroll-block">{selectedDetail.stack ?? '无堆栈'}</pre>
            </div>
          ) : null}
        </div>
      ) : null}
      </SectionCard>
    </div>
  );
}
