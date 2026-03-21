import { SectionCard } from '@monitor/ui-kit';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReplays } from '../lib/api';

export function ReplaysPage() {
  const { data: replays, loading, error } = usePollingApiQuery(fetchReplays);

  return (
    <SectionCard
      title="Session Replay"
      subtitle="会话录制、错误锚点与行为时间线"
      accent="linear-gradient(135deg, #40245d, #7f49a8)"
    >
      <div className="replay-layout">
        <div className="replay-screen">
          <span>回放画布预留区</span>
        </div>
        <div className="timeline">
          {error ? <p className="status-message error">加载失败: {error}</p> : null}
          {loading && !replays ? <p className="status-message">Replay 数据加载中...</p> : null}
          {(replays ?? []).map((replay) => (
            <div key={replay.id}>
              <strong>{replay.occurredAt}</strong>
              <p>
                {replay.userLabel} / {replay.page} / 时长 {replay.duration}
              </p>
              <p>{replay.highlight}</p>
            </div>
          ))}
          {!loading && !error && !replays?.length ? <p className="status-message">暂无 Replay 数据。</p> : null}
        </div>
      </div>
    </SectionCard>
  );
}
