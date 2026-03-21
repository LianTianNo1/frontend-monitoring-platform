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

    const target = event.target;
    const resourceUrl =
      target instanceof HTMLImageElement
        ? target.currentSrc || target.src
        : target instanceof HTMLScriptElement
          ? target.src
          : target instanceof HTMLLinkElement
            ? target.href
            : target instanceof HTMLSourceElement
              ? target.src
              : target instanceof HTMLMediaElement
                ? target.currentSrc || target.src
                : undefined;

    client.pushEvent({
      type: 'resource_error',
      level: 'warning',
      payload: {
        source: 'resource',
        tagName: (target as HTMLElement | null)?.tagName,
        currentSrc: resourceUrl,
        outerHTML: target instanceof HTMLElement ? target.outerHTML.slice(0, 240) : undefined,
      },
    });
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    client.captureException(event.reason, { source: 'unhandledrejection' });
  });
}
