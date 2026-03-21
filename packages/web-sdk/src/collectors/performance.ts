import type { MonitorClient } from '../core/client';

export function registerPerformanceCollector(client: MonitorClient) {
  if (typeof PerformanceObserver === 'undefined') {
    return;
  }

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      client.pushEvent({
        type: 'performance',
        level: 'info',
        payload: {
          name: entry.name,
          entryType: entry.entryType,
          startTime: entry.startTime,
          duration: entry.duration,
        },
      });
    }
  });

  observer.observe({ entryTypes: ['navigation', 'resource', 'paint'] });

  const observeMetric = (entryType: string, name: string) => {
    try {
      const metricObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          client.pushEvent({
            type: 'web_vital',
            level: 'info',
            payload: {
              name,
              entryType: entry.entryType,
              value: entry.startTime || entry.duration,
              duration: entry.duration,
            },
          });
        }
      });

      metricObserver.observe({ type: entryType, buffered: true } as PerformanceObserverInit);
    } catch {
      // ignore unsupported metric types
    }
  };

  observeMetric('largest-contentful-paint', 'LCP');
  observeMetric('layout-shift', 'CLS');
  observeMetric('first-input', 'INP');
}
