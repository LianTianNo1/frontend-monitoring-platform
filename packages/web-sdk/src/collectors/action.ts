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
  let lastMoveAt = 0;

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
        x: event instanceof MouseEvent ? event.clientX : 0,
        y: event instanceof MouseEvent ? event.clientY : 0,
      });
    },
    true,
  );

  window.addEventListener(
    'mousemove',
    (event) => {
      const now = Date.now();
      if (now - lastMoveAt < 120) {
        return;
      }

      lastMoveAt = now;
      client.recordReplayEvent({
        type: 'pointer_move',
        x: event.clientX,
        y: event.clientY,
        target: getTargetDescriptor(event.target),
      });
    },
    true,
  );
}
