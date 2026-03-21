import type { MonitorClient } from '../core/client';

function getTargetDescriptor(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return 'unknown';
  }

  const id = target.id ? `#${target.id}` : '';
  const className = typeof target.className === 'string' && target.className.trim()
    ? `.${target.className.trim().split(/\s+/).join('.')}`
    : '';

  return `${target.tagName.toLowerCase()}${id}${className}`;
}

export function registerActionCollector(client: MonitorClient) {
  window.addEventListener(
    'click',
    (event) => {
      client.addBreadcrumb({
        type: 'ui.click',
        category: 'user_action',
        message: `click ${getTargetDescriptor(event.target)}`,
      });

      client.pushEvent({
        type: 'user_action',
        level: 'info',
        payload: {
          action: 'click',
          target: getTargetDescriptor(event.target),
        },
      });

      client.recordReplayEvent({
        type: 'click',
        target: getTargetDescriptor(event.target),
      });
    },
    true,
  );
}
