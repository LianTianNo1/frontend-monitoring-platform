import type { MonitorClient } from '../core/client';
import { getResourceErrorContext } from '../utils/resource';

export function registerErrorCollector(client: MonitorClient) {
  window.addEventListener('error', (event) => {
    if (event.error instanceof Error) {
      client.captureException(event.error, {
        source: 'window.onerror',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
      return;
    }

    const target = event.target;

    client.pushEvent({
      type: 'resource_error',
      level: 'warning',
      payload: getResourceErrorContext(target),
    });
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    client.captureException(event.reason, { source: 'unhandledrejection' });
  });
}
