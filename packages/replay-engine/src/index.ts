import type { ReplaySegment } from '@monitor/shared';

export type ReplayEngineOptions = {
  sessionId: string;
  emit: (segment: ReplaySegment) => void;
};

export function createReplayEngine(options: ReplayEngineOptions) {
  let startedAt = 0;
  let events: Array<Record<string, unknown>> = [];

  return {
    start() {
      startedAt = Date.now();
      events.push({ type: 'snapshot', timestamp: startedAt, href: window.location.href });
    },
    record(event: Record<string, unknown>) {
      events.push({ ...event, timestamp: Date.now() });
    },
    flush() {
      const segment: ReplaySegment = {
        sessionId: options.sessionId,
        segmentId: `${options.sessionId}-${Date.now()}`,
        startedAt,
        endedAt: Date.now(),
        events,
      };

      options.emit(segment);
      events = [];
    },
  };
}
