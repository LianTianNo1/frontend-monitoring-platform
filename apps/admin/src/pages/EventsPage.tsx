import { SectionCard } from '@monitor/ui-kit';
import { useState } from 'react';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchEventDetail, fetchEvents } from '../lib/api';

export function EventsPage() {
  const { data: events, loading, error } = usePollingApiQuery(fetchEvents);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchEventDetail(selectedId) : Promise.resolve(null)),
    3000,
    [selectedId],
  );

  return (
    <SectionCard
      title="最近事件"
      subtitle="查看原始事件流，核对 SDK 上报是否进入后端"
      accent="linear-gradient(135deg, #4a3d17, #8c6d28)"
    >
      {error ? <p className="status-message error">加载失败: {error}</p> : null}
      {loading && !events ? <p className="status-message">事件流加载中...</p> : null}

      <table className="data-table">
        <thead>
          <tr>
            <th>时间</th>
            <th>类型</th>
            <th>等级</th>
            <th>应用</th>
            <th>环境</th>
            <th>地址</th>
            <th>摘要</th>
          </tr>
        </thead>
        <tbody>
          {(events ?? []).map((event) => (
            <tr className="clickable-row" key={event.id} onClick={() => setSelectedId(event.id)}>
              <td>{event.occurredAt}</td>
              <td>{event.type}</td>
              <td>{event.level}</td>
              <td>{event.appId}</td>
              <td>{event.env ?? '-'}</td>
              <td className="url-cell">{event.url}</td>
              <td className="payload-cell">{event.payloadPreview}</td>
            </tr>
          ))}
          {!events?.length ? (
            <tr>
              <td colSpan={7}>暂无原始事件数据</td>
            </tr>
          ) : null}
        </tbody>
      </table>

      {selectedId ? (
        <div className="detail-drawer">
          <div className="detail-header">
            <h3>事件详情</h3>
            <button onClick={() => setSelectedId(null)}>关闭</button>
          </div>
          {detail.error ? <p className="status-message error">详情加载失败: {detail.error}</p> : null}
          {detail.loading ? <p className="status-message">详情加载中...</p> : null}
          {detail.data ? (
            <div className="detail-body">
              <p><strong>ID:</strong> {detail.data.id}</p>
              <p><strong>类型:</strong> {detail.data.type}</p>
              <p><strong>等级:</strong> {detail.data.level}</p>
              <p><strong>Session:</strong> {detail.data.sessionId}</p>
              <p><strong>Trace:</strong> {detail.data.traceId}</p>
              <p><strong>URL:</strong> {detail.data.url}</p>
              <pre>{JSON.stringify(detail.data.payload, null, 2)}</pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </SectionCard>
  );
}
