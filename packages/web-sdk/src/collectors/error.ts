import type { MonitorClient } from '../core/client';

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

    client.pushEvent({
      type: 'resource_error',
      level: 'warning',
      payload: {
        source: 'resource',
        tagName: (event.target as HTMLElement | null)?.tagName,
        currentSrc:
          event.target instanceof HTMLImageElement
            ? event.target.currentSrc || event.target.src
            : event.target instanceof HTMLScriptElement
              ? event.target.src
              : event.target instanceof HTMLLinkElement
                ? event.target.href
              : undefined,
      },
    });
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    client.captureException(event.reason, { source: 'unhandledrejection' });
  });
}
