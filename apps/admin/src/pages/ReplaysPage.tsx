import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReplayDetail, fetchReplays } from '../lib/api';

export function ReplaysPage() {
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('replayId'));
  const targetTimestamp = Number(searchParams.get('at') ?? 0);
  const { data: replays, loading, error } = usePollingApiQuery(fetchReplays);
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchReplayDetail(selectedId) : Promise.resolve(null)),
    3000,
    [selectedId],
  );
  const [cursor, setCursor] = useState(0);
  const currentEvent = useMemo(() => detail.data?.events[cursor] ?? null, [detail.data, cursor]);

  useEffect(() => {
    if (!detail.data?.events.length || !targetTimestamp) {
      return;
    }

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    detail.data.events.forEach((event, index) => {
      const distance = Math.abs(event.timestamp - targetTimestamp);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });

    setCursor(bestIndex);
  }, [detail.data, targetTimestamp]);

  return (
    <SectionCard
      title="Session Replay"
      subtitle="会话录制、错误锚点与行为时间线"
      accent="linear-gradient(135deg, #40245d, #7f49a8)"
    >
      <div className="replay-layout">
        <div className="replay-screen">
          {detail.data ? (
            <div className="player-shell">
              <strong>{detail.data.page}</strong>
              <p>{currentEvent ? `${new Date(currentEvent.timestamp).toLocaleTimeString()} / ${currentEvent.type}` : '暂无事件'}</p>
              <div className="player-event">
                <div className="player-event-title">{currentEvent?.label ?? '请选择回放'}</div>
                <pre>{currentEvent ? JSON.stringify(currentEvent.payload, null, 2) : '暂无事件 payload'}</pre>
              </div>
              <input
                max={Math.max(0, (detail.data.events.length ?? 1) - 1)}
                min={0}
                onChange={(event) => setCursor(Number(event.target.value))}
                type="range"
                value={cursor}
              />
            </div>
          ) : (
            <span>回放画布预留区</span>
          )}
        </div>
        <div className="timeline">
          {error ? <p className="status-message error">加载失败: {error}</p> : null}
          {loading && !replays ? <p className="status-message">Replay 数据加载中...</p> : null}
          {(replays ?? []).map((replay) => (
            <div className="clickable-card" key={replay.id} onClick={() => setSelectedId(replay.id)}>
              <strong>{replay.occurredAt}</strong>
              <p>
                {replay.userLabel} / {replay.page} / 时长 {replay.duration}
              </p>
              <p>{replay.highlight}</p>
            </div>
          ))}
          {!loading && !error && !replays?.length ? <p className="status-message">暂无 Replay 数据。</p> : null}
          {detail.data?.events?.length ? (
            <div className="event-stream-list">
              {detail.data.events.map((event, index) => (
                <button
                  className={index === cursor ? 'event-stream-item event-stream-item-active' : 'event-stream-item'}
                  key={`${event.timestamp}-${index}`}
                  onClick={() => setCursor(index)}
                  type="button"
                >
                  <strong>{new Date(event.timestamp).toLocaleTimeString()}</strong>
                  <span>{event.type}</span>
                  <p>{event.label}</p>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </SectionCard>
  );
}
