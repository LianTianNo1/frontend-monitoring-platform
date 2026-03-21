import type { MonitorClient } from '../core/client';

export function registerRouteCollector(client: MonitorClient) {
  const notify = (type: 'pushState' | 'replaceState' | 'popstate') => {
    client.addBreadcrumb({
      type: 'navigation',
      category: 'route',
      message: `${type}: ${window.location.href}`,
    });

    client.pushEvent({
      type: 'route_change',
      level: 'info',
      payload: {
        action: type,
        url: window.location.href,
      },
    });

    client.recordReplayEvent({
      type: 'route',
      action: type,
      href: window.location.href,
    });
  };

  const wrapHistory = (method: 'pushState' | 'replaceState') => {
    const original = window.history[method];
    window.history[method] = function (...args: Parameters<History[typeof method]>) {
      const result = original.apply(window.history, args);
      notify(method);
      return result;
    } as History[typeof method];
  };

  wrapHistory('pushState');
  wrapHistory('replaceState');
  window.addEventListener('popstate', () => notify('popstate'));
}
