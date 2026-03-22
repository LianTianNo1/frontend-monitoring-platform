import type { MonitorClient } from '../core/client';
import { classifyHttpResult, classifyParseError } from '../utils/network';

function resolveRequestUrl(input: RequestInfo | URL) {
  if (typeof input === 'string') {
    return input;
  }

  if (input instanceof URL) {
    return input.toString();
  }

  return input.url;
}

function getMethod(init?: RequestInit) {
  return init?.method ?? 'GET';
}

function installFetchBodyParsers(client: MonitorClient, response: Response, requestInfo: Record<string, unknown>) {
  const originalJson = response.json.bind(response);
  response.json = async () => {
    try {
      return await originalJson();
    } catch (error) {
      const parseMeta = classifyParseError(response, error);
      client.pushEvent({
        type: 'http_parse_error',
        level: 'warning',
        payload: {
          ...requestInfo,
          status: response.status,
          responseType: response.type,
          contentType: response.headers.get('content-type') ?? undefined,
          ...parseMeta,
          message: error instanceof Error ? error.message : String(error),
        },
      });
      throw error;
    }
  };

  return response;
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
      const duration = Date.now() - startedAt;
      const resultMeta = classifyHttpResult(response.status, undefined, response.type);
      const method = getMethod(args[1]);
      const requestInfo = {
        url,
        method,
        duration,
      };
      client.addBreadcrumb({
        type: 'http.fetch',
        category: 'network',
        message: `${response.status} ${url}`,
        data: { duration, result: resultMeta.result },
      });

      client.pushEvent({
        type: 'http',
        level: response.ok ? 'info' : 'warning',
        payload: {
          ...requestInfo,
          status: response.status,
          ok: response.ok,
          responseType: response.type,
          redirected: response.redirected,
          result: resultMeta.result,
          failurePhase: resultMeta.failurePhase,
          failureReason: resultMeta.failureReason,
        },
      });
      client.recordReplayEvent({
        type: 'http',
        url,
        status: response.status,
        duration,
        result: resultMeta.result,
      });
      return installFetchBodyParsers(client, response, requestInfo);
    } catch (error) {
      const duration = Date.now() - startedAt;
      const resultMeta = classifyHttpResult(0, error);
      client.captureException(error, {
        source: 'fetch',
        url,
        method: getMethod(args[1]),
        duration,
        result: resultMeta.result,
        failurePhase: resultMeta.failurePhase,
        failureReason: resultMeta.failureReason,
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
      let transportError: 'offline' | 'network' | 'cors' | 'abort' | undefined;

      this.addEventListener('abort', () => {
        transportError = 'abort';
      });

      this.addEventListener('error', () => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          transportError = 'offline';
          return;
        }

        transportError = 'cors';
      });

      const onLoadEnd = () => {
        const requestUrl = String(Reflect.get(this, '__monitor_url__') ?? 'unknown');
        const duration = Date.now() - startedAt;
        const resultMeta =
          transportError === 'abort'
            ? classifyHttpResult(0, new DOMException('Aborted', 'AbortError'))
            : transportError === 'offline'
              ? { result: 'offline', failurePhase: 'transport', failureReason: 'offline' as const }
              : transportError === 'cors'
                ? { result: 'cors_error', failurePhase: 'transport', failureReason: 'cors' as const }
                : classifyHttpResult(this.status);
        client.pushEvent({
          type: 'xhr',
          level: this.status >= 400 ? 'warning' : 'info',
          payload: {
            url: requestUrl,
            method: String(Reflect.get(this, '__monitor_method__') ?? 'GET'),
            status: this.status,
            duration,
            result: resultMeta.result,
            failurePhase: resultMeta.failurePhase,
            failureReason: resultMeta.failureReason,
          },
        });
        client.recordReplayEvent({
          type: 'xhr',
          url: requestUrl,
          method: String(Reflect.get(this, '__monitor_method__') ?? 'GET'),
          status: this.status,
          duration,
          result: resultMeta.result,
        });

        client.addBreadcrumb({
          type: 'http.xhr',
          category: 'network',
          message: `${this.status} ${requestUrl}`,
          data: { duration, result: resultMeta.result },
        });
      };

      this.addEventListener('loadend', onLoadEnd, { once: true });
      return send.call(this, body ?? null);
    };
  }
}
