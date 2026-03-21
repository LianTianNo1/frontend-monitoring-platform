import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ReplayDetail } from '@monitor/shared';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReplayDetail, fetchReplays } from '../lib/api';

function deriveViewState(events: ReplayDetail['events'], cursor: number) {
  const state = {
    route: '/unknown',
    status: 'Idle',
    lastAction: '等待事件',
    network: 'No recent request',
    domHtml: '',
    viewport: { width: 0, height: 0 },
  };

  for (const event of events.slice(0, cursor + 1)) {
    const payload = event.payload;
    if (typeof payload.href === 'string') {
      state.route = payload.href;
    }

    if ((event.type === 'dom_snapshot' || event.type === 'dom_mutation') && typeof payload.html === 'string') {
      state.domHtml = payload.html;
      state.viewport = {
        width: Number((payload.viewport as { width?: number } | undefined)?.width ?? 0),
        height: Number((payload.viewport as { height?: number } | undefined)?.height ?? 0),
      };
      state.status = event.type === 'dom_snapshot' ? 'Initial snapshot' : 'DOM updated';
    }

    if (event.type === 'click') {
      state.lastAction = `Click ${String(payload.target ?? 'unknown target')}`;
      state.status = 'User interaction';
    }

    if (event.type === 'http' || event.type === 'xhr') {
      state.network = `${String(payload.method ?? 'GET')} ${String(payload.url ?? 'unknown')} (${String(payload.status ?? '-')})`;
      state.status = Number(payload.status ?? 200) >= 400 ? 'Request warning' : 'Network success';
    }

    if (event.type === 'js_error' || event.type === 'resource_error') {
      state.status = 'Error captured';
      state.lastAction = String(payload.message ?? payload.tagName ?? event.label);
    }
  }

  return state;
}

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
  const viewState = useMemo(
    () => (detail.data ? deriveViewState(detail.data.events, cursor) : null),
    [detail.data, cursor],
  );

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
              {viewState ? (
                <div className="replay-browser">
                  <div className="browser-top">
                    <span className="browser-dot" />
                    <span className="browser-dot" />
                    <span className="browser-dot" />
                    <div className="browser-url">{viewState.route}</div>
                  </div>
                  <div className="browser-body">
                    <div className="browser-panel browser-panel-primary">
                      <p className="browser-label">Session Status</p>
                      <strong>{viewState.status}</strong>
                      <p>{viewState.lastAction}</p>
                    </div>
                    <div className="browser-panel">
                      <p className="browser-label">Recent Request</p>
                      <span>{viewState.network}</span>
                    </div>
                    <div className="browser-grid">
                      <div className="browser-card">Product list</div>
                      <div className="browser-card browser-card-accent">Checkout CTA</div>
                      <div className="browser-card">Form area</div>
                    </div>
                    {viewState.domHtml ? (
                      <div className="dom-preview-shell">
                        <p className="browser-label">
                          DOM Snapshot {viewState.viewport.width > 0 ? `${viewState.viewport.width}x${viewState.viewport.height}` : ''}
                        </p>
                        <iframe className="dom-preview-frame" srcDoc={viewState.domHtml} title="Replay DOM Preview" />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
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
