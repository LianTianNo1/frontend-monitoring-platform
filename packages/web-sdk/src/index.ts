import type { InitOptions, MonitorUser, ReactComponentTreeContext } from '@monitor/shared';
import { createMonitorClient } from './core/client';

let currentClient = createMonitorClient({
  dsn: '',
  appId: 'uninitialized',
  env: 'dev',
});

export function init(options: InitOptions) {
  currentClient = createMonitorClient(options);
  currentClient.init();
  return currentClient;
}

export function captureException(error: unknown, extra?: Record<string, unknown>) {
  currentClient.captureException(error, extra);
}

export function captureMessage(message: string) {
  currentClient.captureMessage(message);
}

export function captureReactError(error: unknown, componentStack?: string | ReactComponentTreeContext) {
  currentClient.captureReactError(error, componentStack);
}

export function flush() {
  return currentClient.flush();
}

export function setUser(user: MonitorUser) {
  currentClient.setUser(user);
}

export function reportFormSubmit(payload: {
  formId: string;
  status: 'submit_success' | 'submit_error';
  duration?: number;
  fields?: string[];
}) {
  currentClient.reportFormSubmit(payload);
}

export function startReplay() {
  currentClient.startReplay();
}

export function stopReplay() {
  currentClient.stopReplay();
}

export { createReactErrorBoundaryProps, createReactErrorHandler } from './integrations/react-error-boundary';

export const monitor = {
  init,
  captureException,
  captureMessage,
  captureReactError,
  flush,
  setUser,
  reportFormSubmit,
  startReplay,
  stopReplay,
};
