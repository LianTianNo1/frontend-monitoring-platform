import { SectionCard } from '@monitor/ui-kit';
import { useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchEventDetail, fetchEventsWithFilters } from '../lib/api';

export function EventsPage() {
  const { currentProjectId } = useProjectContext();
  const { data: events, loading, error } = usePollingApiQuery(() => fetchEventsWithFilters({ projectId: currentProjectId || undefined }), 3000, [currentProjectId]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchEventDetail(selectedId) : Promise.resolve(null)),
    3000,
    [selectedId],
  );

  const filteredEvents = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) {
      return events ?? [];
    }

    return (events ?? []).filter((event) => {
      return [event.type, event.level, event.appId, event.env, event.url, event.payloadPreview, event.sessionId, event.release]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword));
    });
  }, [events, query]);

  const levelCounts = useMemo(() => {
    return (events ?? []).reduce(
      (acc, event) => {
        acc[event.level] = (acc[event.level] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  }, [events]);

  const selectedEvent = detail.data;
  const releaseCount = new Set((events ?? []).map((event) => event.release).filter(Boolean)).size;
  const envCount = new Set((events ?? []).map((event) => event.env).filter(Boolean)).size;

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-events">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Event Stream</p>
          <h3>把 SDK 原始上报流，整理成可快速核对与追踪的生产事件面板。</h3>
          <p>优先确认错误等级、受影响环境、触发 URL 与 payload 摘要，再进入右侧详情核对 trace、session 与原始载荷。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Total Events</span>
            <strong>{events?.length ?? 0}</strong>
          </div>
          <div>
            <span>Error Level</span>
            <strong>{(levelCounts.error ?? 0) + (levelCounts.fatal ?? 0)}</strong>
          </div>
          <div>
            <span>Live Polling</span>
            <strong>3s</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="事件总览"
        subtitle="高密度列表 + 右侧详情，减少在工程日志与后台表格之间跳转"
        accent="linear-gradient(135deg, #4a3d17, #8c6d28)"
      >
        <div className="filter-panel filter-panel-compact monitoring-toolbar-panel">
          <div className="filter-panel-heading">
            <div>
              <p className="eyebrow">Quick Inspect</p>
              <h3>检索与监控窗口</h3>
            </div>
            <span className="filter-panel-note">实时事件流</span>
          </div>
          <div className="filter-bar monitoring-toolbar-grid">
            <label className="filter-field monitoring-toolbar-search">
              <span>关键词</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索 type / level / env / url / payload"
              />
            </label>
            <div className="monitoring-kpi-strip">
              <article className="monitoring-mini-stat">
                <span>warning</span>
                <strong>{levelCounts.warning ?? 0}</strong>
              </article>
              <article className="monitoring-mini-stat monitoring-mini-stat-alert">
                <span>error</span>
                <strong>{levelCounts.error ?? 0}</strong>
              </article>
              <article className="monitoring-mini-stat monitoring-mini-stat-neutral">
                <span>info</span>
                <strong>{levelCounts.info ?? 0}</strong>
              </article>
            </div>
          </div>
          <div className="toolbar-meta-strip">
            <span className="table-chip table-chip-muted">releases {releaseCount || '--'}</span>
            <span className="table-chip table-chip-muted">envs {envCount || '--'}</span>
            <span className="table-chip table-chip-muted">selected {selectedEvent?.type ?? 'none'}</span>
          </div>
        </div>

        {error ? <p className="status-message error">加载失败: {error}</p> : null}
        {loading && !events ? <p className="status-message">事件流加载中...</p> : null}

        <div className="monitoring-split-layout">
          <div className="monitoring-table-shell monitoring-table-shell-dense">
            <div className="monitoring-table-headline">
              <strong>原始事件列表</strong>
              <span>{filteredEvents.length} 条结果 / 高频实时流</span>
            </div>
            <div className="monitoring-table-wrap monitoring-table-wrap-tall">
              <table className="data-table data-table-dense">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>事件</th>
                    <th>等级</th>
                    <th>应用 / 环境</th>
                    <th>地址</th>
                    <th>摘要</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.map((event) => (
                    <tr
                      className={selectedId === event.id ? 'clickable-row clickable-row-active' : 'clickable-row'}
                      key={event.id}
                      onClick={() => setSelectedId(event.id)}
                    >
                      <td>
                        <div className="table-time-block">
                          <strong>{event.occurredAt}</strong>
                          <span>{event.release ?? 'no release'}</span>
                        </div>
                      </td>
                      <td>
                        <div className="table-primary-cell">
                          <span className="table-chip">{event.type}</span>
                          <p>{event.sessionId}</p>
                        </div>
                      </td>
                      <td>
                        <span className={`event-level-pill event-level-${event.level.toLowerCase()}`}>{event.level}</span>
                      </td>
                      <td>
                        <div className="table-stack-cell">
                          <strong>{event.appId}</strong>
                          <span>{event.env ?? '-'}</span>
                        </div>
                      </td>
                      <td className="url-cell">{event.url}</td>
                      <td className="payload-cell">{event.payloadPreview}</td>
                    </tr>
                  ))}
                  {!filteredEvents.length ? (
                    <tr>
                      <td colSpan={6}>
                        <div className="table-empty-state">
                          <strong>{events?.length ? '没有匹配当前关键词的事件' : '暂无原始事件数据'}</strong>
                          <span>{events?.length ? '尝试放宽关键词或等待下一轮轮询。' : '当前项目尚未写入新的 SDK 事件。'}</span>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="detail-drawer detail-drawer-sticky event-detail-panel">
            <div className="detail-header">
              <div>
                <p className="eyebrow">Selected Event</p>
                <h3>事件详情</h3>
              </div>
              {selectedId ? (
                <button onClick={() => setSelectedId(null)} type="button">关闭</button>
              ) : null}
            </div>

            {!selectedId ? <div className="panel-empty-state"><strong>选择一条事件开始排查</strong><span>右侧会展示事件上下文、breadcrumb 与原始 payload。</span></div> : null}
            {detail.error ? <p className="status-message error">详情加载失败: {detail.error}</p> : null}
            {detail.loading ? <p className="status-message">详情加载中...</p> : null}

            {selectedEvent ? (
              <div className="detail-body detail-body-rich">
                <div className="detail-stat-grid">
                  <article>
                    <span>ID</span>
                    <strong>{selectedEvent.id}</strong>
                  </article>
                  <article>
                    <span>Level</span>
                    <strong>{selectedEvent.level}</strong>
                  </article>
                  <article>
                    <span>Session</span>
                    <strong>{selectedEvent.sessionId}</strong>
                  </article>
                  <article>
                    <span>Trace</span>
                    <strong>{selectedEvent.traceId}</strong>
                  </article>
                </div>

                <div className="detail-meta-list">
                  <div>
                    <span>类型</span>
                    <strong>{selectedEvent.type}</strong>
                  </div>
                  <div>
                    <span>URL</span>
                    <strong>{selectedEvent.url}</strong>
                  </div>
                  <div>
                    <span>用户</span>
                    <strong>{selectedEvent.user?.id ?? '匿名用户'}</strong>
                  </div>
                </div>

                <div className="detail-pill-list detail-pill-list-compact">
                  <span className="table-chip">{selectedEvent.level}</span>
                  <span className="table-chip table-chip-muted">{selectedEvent.appId}</span>
                  <span className="table-chip table-chip-muted">{selectedEvent.env ?? 'unknown env'}</span>
                  <span className="table-chip table-chip-muted">{selectedEvent.release ?? 'no release'}</span>
                </div>

                {selectedEvent.breadcrumbs?.length ? (
                  <div className="detail-subsection">
                    <div className="detail-subsection-header">
                      <strong>Breadcrumbs</strong>
                      <span>{selectedEvent.breadcrumbs.length} 条链路提示</span>
                    </div>
                    <div className="detail-pill-list detail-scroll-soft">
                      {selectedEvent.breadcrumbs.slice(0, 6).map((item, index) => (
                        <span className="table-chip table-chip-muted" key={`${item.type}-${item.timestamp}-${index}`}>
                          {item.type}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="detail-subsection">
                  <div className="detail-subsection-header">
                    <strong>Payload</strong>
                    <span>原始上报载荷</span>
                  </div>
                  <pre className="code-scroll-block code-scroll-block-tall">{JSON.stringify(selectedEvent.payload, null, 2)}</pre>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </SectionCard>
    </div>
  );
}
