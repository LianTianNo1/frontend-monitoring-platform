import {
  DEFAULT_BATCH_SIZE,
  DEFAULT_FLUSH_INTERVAL,
  DEFAULT_MAX_BREADCRUMBS,
  DEFAULT_REPLAY_SAMPLE_RATE,
  DEFAULT_SAMPLE_RATE,
  type Breadcrumb,
  type InitOptions,
  type MonitorEvent,
  type MonitorUser,
  type ReactComponentTreeContext,
} from '@monitor/shared';
import { createReplayEngine } from '@monitor/replay-engine';
import { registerActionCollector } from '../collectors/action';
import { registerConsoleCollector } from '../collectors/console';
import { registerErrorCollector } from '../collectors/error';
import { registerFormCollector } from '../collectors/form';
import { registerHttpCollector } from '../collectors/http';
import { registerPerformanceCollector } from '../collectors/performance';
import { registerRouteCollector } from '../collectors/route';
import { createId } from '../utils/id';
import { normalizeReactComponentTreeContext } from '../utils/react';
import { Transport } from './transport';

type FormPayload = {
  formId: string;
  status: 'submit_success' | 'submit_error';
  duration?: number;
  fields?: string[];
};

export class MonitorClient {
  private readonly sessionId = createId('session');
  private readonly traceId = createId('trace');
  private readonly queue: MonitorEvent[] = [];
  private readonly breadcrumbs: Breadcrumb[] = [];
  private readonly transport: Transport;
  private flushTimer?: number;
  private user?: MonitorUser;
  private readonly replayEngine;
  private readonly anonymousId: string;
  private readonly formActivity = new Map<string, number>();

  constructor(private readonly options: InitOptions) {
    this.transport = new Transport({ dsn: options.dsn });
    this.anonymousId = this.getAnonymousId();
    this.user = {
      anonymousId: this.anonymousId,
      ...options.user,
    };
    this.replayEngine = createReplayEngine({
      sessionId: this.sessionId,
      emit: (segment) => {
        const nextSegment = this.options.beforeReplaySend
          ? this.options.beforeReplaySend(segment)
          : segment;

        if (nextSegment) {
          void this.transport.sendReplay({
            ...nextSegment,
            projectId: this.options.projectId,
          });
        }
      },
    });
  }

  init() {
    if (this.options.enableConsole !== false) {
      registerConsoleCollector(this);
    }

    registerErrorCollector(this);
    registerHttpCollector(this);
    registerRouteCollector(this);
    registerPerformanceCollector(this);
    registerActionCollector(this);
    registerFormCollector(this);
    this.replayEngine.start();
    this.scheduleFlush();
  }

  captureException(error: unknown, extra?: Record<string, unknown>) {
    const normalizedError = error instanceof Error ? error : new Error(String(error));

    this.pushEvent({
      type: 'js_error',
      level: 'error',
      payload: {
        message: normalizedError.message,
        stack: normalizedError.stack,
        ...extra,
      },
    });
  }

  captureMessage(message: string, level: MonitorEvent['level'] = 'info') {
    this.pushEvent({
      type: 'custom',
      level,
      payload: { message },
    });
  }

  reportFormSubmit(payload: FormPayload) {
    this.pushEvent({
      type: 'form',
      level: payload.status === 'submit_error' ? 'warning' : 'info',
      payload,
    });
  }

  reportFormLifecycle(payload: Record<string, unknown>, level: MonitorEvent['level'] = 'info') {
    this.pushEvent({
      type: 'form_field',
      level,
      payload,
    });
  }

  captureReactError(error: unknown, componentStack?: string | ReactComponentTreeContext) {
    const normalizedError = error instanceof Error ? error : new Error(String(error));
    const reactContext = normalizeReactComponentTreeContext(componentStack);
    this.pushEvent({
      type: 'react_error',
      level: 'error',
      payload: {
        message: normalizedError.message,
        stack: normalizedError.stack,
        componentStack: reactContext?.componentStack,
        componentTree: reactContext?.componentTree,
        reactFrames: reactContext?.frames,
        failedComponent: reactContext?.failedComponent,
        ownerComponent: reactContext?.ownerComponent,
        rootComponent: reactContext?.rootComponent,
        frameCount: reactContext?.frameCount,
      },
    });
  }

  addBreadcrumb(crumb: Omit<Breadcrumb, 'timestamp'>) {
    this.breadcrumbs.push({ ...crumb, timestamp: Date.now() });
    const max = this.options.maxBreadcrumbs ?? DEFAULT_MAX_BREADCRUMBS;
    if (this.breadcrumbs.length > max) {
      this.breadcrumbs.splice(0, this.breadcrumbs.length - max);
    }
  }

  setUser(user: MonitorUser) {
    this.user = {
      anonymousId: this.anonymousId,
      ...user,
    };
  }

  startReplay() {
    this.replayEngine.start();
  }

  stopReplay() {
    this.replayEngine.flush();
  }

  recordReplayEvent(event: Record<string, unknown>) {
    this.replayEngine.record(event);
  }

  pushEvent(input: Pick<MonitorEvent, 'type' | 'level' | 'payload'>) {
    const sampleRate = this.options.sampleRate ?? DEFAULT_SAMPLE_RATE;
    if (sampleRate < 1 && Math.random() > sampleRate) {
      return;
    }

    const event: MonitorEvent = {
      eventId: createId('event'),
      appId: this.options.appId,
      projectId: this.options.projectId,
      type: input.type,
      level: input.level,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      traceId: this.traceId,
      release: this.options.release,
      env: this.options.env,
      url: window.location.href,
      user: this.user,
      tags: {
        ...this.options.tags,
        browserUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        browserLanguage: typeof navigator !== 'undefined' ? navigator.language : '',
        screenResolution:
          typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : '',
        viewport:
          typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
        networkType:
          typeof navigator !== 'undefined' && 'connection' in navigator
            ? String((navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType ?? '')
            : '',
        ...(this.options.sourceMap?.release ? { sourceMapRelease: this.options.sourceMap.release } : {}),
        ...(this.options.sourceMap?.dist ? { sourceMapDist: this.options.sourceMap.dist } : {}),
      },
      breadcrumbs: [...this.breadcrumbs],
      payload: input.payload,
    };

    const nextEvent = this.options.beforeSend ? this.options.beforeSend(event) : event;
    if (!nextEvent) {
      return;
    }

    this.queue.push(nextEvent);

    const batchSize = DEFAULT_BATCH_SIZE;
    if (this.queue.length >= batchSize) {
      void this.flush();
    }
  }

  markFormStarted(formId: string) {
    this.formActivity.set(formId, Date.now());
  }

  getFormStartedAt(formId: string) {
    return this.formActivity.get(formId);
  }

  async flush() {
    if (!this.queue.length) {
      return;
    }

    const events = this.queue.splice(0, this.queue.length);
    await this.transport.sendEnvelope({
      appId: this.options.appId,
      projectId: this.options.projectId,
      sentAt: Date.now(),
      events,
    });
  }

  private scheduleFlush() {
    if (typeof window === 'undefined') {
      return;
    }

    this.flushTimer = window.setInterval(() => {
      void this.flush();
    }, DEFAULT_FLUSH_INTERVAL);

    window.addEventListener('beforeunload', () => {
      void this.flush();
      this.replayEngine.flush();
    });
  }

  private getAnonymousId() {
    if (typeof window === 'undefined') {
      return createId('anon');
    }

    const storageKey = `monitor_anonymous_id:${this.options.appId}`;
    try {
      const existing = window.localStorage.getItem(storageKey);
      if (existing) {
        return existing;
      }

      const created = createId('anon');
      window.localStorage.setItem(storageKey, created);
      return created;
    } catch {
      return createId('anon');
    }
  }
}

export function createMonitorClient(options: InitOptions) {
  return new MonitorClient({
    ...options,
    sampleRate: options.sampleRate ?? DEFAULT_SAMPLE_RATE,
    replaySampleRate: options.replaySampleRate ?? DEFAULT_REPLAY_SAMPLE_RATE,
  });
}
