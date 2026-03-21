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
}
