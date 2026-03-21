import type { MonitorClient } from '../core/client';

function resolveRequestUrl(input: RequestInfo | URL) {
  if (typeof input === 'string') {
    return input;
  }

  if (input instanceof URL) {
    return input.toString();
  }

  return input.url;
}

function classifyHttpResult(status: number, error?: unknown) {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'aborted';
  }

  if (status === 0) {
    return 'network_error';
  }

  if (status >= 500) {
    return 'server_error';
  }

  if (status >= 400) {
    return 'client_error';
  }

  return 'success';
}

export function registerHttpCollector(client: MonitorClient) {
  if (typeof window.fetch !== 'function') {
    return;
  }

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const startedAt = Date.now();
    const url = resolveRequestUrl(args[0]);

    try {
      const response = await originalFetch(...args);
      client.addBreadcrumb({
        type: 'http.fetch',
        category: 'network',
        message: `${response.status} ${url}`,
        data: { duration: Date.now() - startedAt },
      });

      client.pushEvent({
        type: 'http',
        level: response.ok ? 'info' : 'warning',
        payload: {
          url,
          method: args[1]?.method ?? 'GET',
          status: response.status,
          duration: Date.now() - startedAt,
          ok: response.ok,
          result: classifyHttpResult(response.status),
        },
      });
      client.recordReplayEvent({
        type: 'http',
        url,
        status: response.status,
        duration: Date.now() - startedAt,
      });
      return response;
    } catch (error) {
      client.captureException(error, {
        source: 'fetch',
        url,
        duration: Date.now() - startedAt,
        result: classifyHttpResult(0, error),
      });
      throw error;
    }
  };

  const OriginalXHR = window.XMLHttpRequest;
  if (typeof OriginalXHR === 'function') {
    const open = OriginalXHR.prototype.open;
    const send = OriginalXHR.prototype.send;

    OriginalXHR.prototype.open = function (
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null,
    ) {
      Reflect.set(this, '__monitor_method__', method);
      Reflect.set(this, '__monitor_url__', String(url));
      return open.call(this, method, url, async ?? true, username ?? null, password ?? null);
    };

    OriginalXHR.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
      const startedAt = Date.now();
      const onLoadEnd = () => {
        const requestUrl = String(Reflect.get(this, '__monitor_url__') ?? 'unknown');
        client.pushEvent({
          type: 'xhr',
          level: this.status >= 400 ? 'warning' : 'info',
          payload: {
            url: requestUrl,
            method: String(Reflect.get(this, '__monitor_method__') ?? 'GET'),
            status: this.status,
            duration: Date.now() - startedAt,
            result: classifyHttpResult(this.status),
          },
        });
        client.recordReplayEvent({
          type: 'xhr',
          url: requestUrl,
          method: String(Reflect.get(this, '__monitor_method__') ?? 'GET'),
          status: this.status,
          duration: Date.now() - startedAt,
        });

        client.addBreadcrumb({
          type: 'http.xhr',
          category: 'network',
          message: `${this.status} ${requestUrl}`,
          data: { duration: Date.now() - startedAt },
        });
      };

      this.addEventListener('loadend', onLoadEnd, { once: true });
      return send.call(this, body ?? null);
    };
  }
}
