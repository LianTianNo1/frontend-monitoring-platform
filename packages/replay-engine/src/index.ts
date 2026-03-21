import type { ReplaySegment } from '@monitor/shared';

export type ReplayEngineOptions = {
  sessionId: string;
  emit: (segment: ReplaySegment) => void;
};

export function createReplayEngine(options: ReplayEngineOptions) {
  let startedAt = 0;
  let events: Array<Record<string, unknown>> = [];
  let observer: MutationObserver | null = null;
  let cleanupFns: Array<() => void> = [];

  function snapshotDocument(type: 'snapshot' | 'mutation') {
    if (typeof document === 'undefined') {
      return;
    }

    events.push({
      type: type === 'snapshot' ? 'dom_snapshot' : 'dom_mutation',
      timestamp: Date.now(),
      href: window.location.href,
      title: document.title,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      html: document.documentElement.outerHTML,
    });
  }

  function teardown() {
    observer?.disconnect();
    observer = null;
    cleanupFns.forEach((cleanup) => cleanup());
    cleanupFns = [];
  }

  return {
    start() {
      teardown();
      startedAt = Date.now();
      events = [];
      snapshotDocument('snapshot');

      if (typeof document === 'undefined') {
        return;
      }

      observer = new MutationObserver(() => {
        snapshotDocument('mutation');
      });

      observer.observe(document.documentElement, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });

      const onInput = (event: Event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) {
          return;
        }

        events.push({
          type: 'input',
          timestamp: Date.now(),
          target: target.name || target.id || target.tagName.toLowerCase(),
          value: target instanceof HTMLInputElement && target.type === 'password' ? '***' : target.value,
        });
      };

      const onScroll = () => {
        events.push({
          type: 'scroll',
          timestamp: Date.now(),
          scrollX: window.scrollX,
          scrollY: window.scrollY,
        });
      };

      const onResize = () => {
        events.push({
          type: 'viewport',
          timestamp: Date.now(),
          width: window.innerWidth,
          height: window.innerHeight,
        });
      };

      document.addEventListener('input', onInput, true);
      window.addEventListener('scroll', onScroll, true);
      window.addEventListener('resize', onResize);
      cleanupFns.push(() => document.removeEventListener('input', onInput, true));
      cleanupFns.push(() => window.removeEventListener('scroll', onScroll, true));
      cleanupFns.push(() => window.removeEventListener('resize', onResize));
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
      teardown();
    },
  };
}
