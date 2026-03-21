import { SectionCard } from '@monitor/ui-kit';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchEvents } from '../lib/api';

export function EventsPage() {
  const { data: events, loading, error } = usePollingApiQuery(fetchEvents);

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
            <tr key={event.id}>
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
    </SectionCard>
  );
}
