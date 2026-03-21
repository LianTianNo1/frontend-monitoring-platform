import type { MonitorClient } from '../core/client';

export function registerHttpCollector(client: MonitorClient) {
  if (typeof window.fetch !== 'function') {
    return;
  }

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const startedAt = Date.now();

    try {
      const response = await originalFetch(...args);
      client.pushEvent({
        type: 'http',
        level: response.ok ? 'info' : 'warning',
        payload: {
          url: String(args[0]),
          status: response.status,
          duration: Date.now() - startedAt,
          ok: response.ok,
        },
      });
      return response;
    } catch (error) {
      client.captureException(error, {
        source: 'fetch',
        url: String(args[0]),
        duration: Date.now() - startedAt,
      });
      throw error;
    }
  };
}
