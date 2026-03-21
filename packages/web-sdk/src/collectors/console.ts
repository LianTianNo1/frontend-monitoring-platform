import type { MonitorClient } from '../core/client';

type ConsoleLevel = 'log' | 'info' | 'warn' | 'error';

const LEVEL_MAP: Record<ConsoleLevel, 'info' | 'warning' | 'error'> = {
  log: 'info',
  info: 'info',
  warn: 'warning',
  error: 'error',
};

export function registerConsoleCollector(client: MonitorClient) {
  const consoleRef = window.console;

  (['log', 'info', 'warn', 'error'] as ConsoleLevel[]).forEach((level) => {
    const original = consoleRef[level].bind(consoleRef);

    consoleRef[level] = (...args: unknown[]) => {
      client.addBreadcrumb({
        type: `console.${level}`,
        category: 'console',
        message: args.map((item) => String(item)).join(' '),
      });

      if (level === 'warn' || level === 'error') {
        client.pushEvent({
          type: 'custom',
          level: LEVEL_MAP[level],
          payload: {
            source: 'console',
            consoleLevel: level,
            args: args.map((item) => String(item)),
          },
        });
      }

      client.recordReplayEvent({
        type: 'console',
        level,
        args: args.map((item) => String(item)),
      });

      original(...args);
    };
  });
}
