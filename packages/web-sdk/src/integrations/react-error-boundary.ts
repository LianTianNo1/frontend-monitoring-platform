import { captureException } from '../index';

export function createReactErrorHandler(componentStack?: string) {
  return (error: unknown) => {
    captureException(error, {
      source: 'react-error-boundary',
      componentStack,
    });
  };
}

export function createReactErrorBoundaryProps() {
  return {
    onError(error: Error, info: { componentStack: string }) {
      captureException(error, {
        source: 'react-error-boundary',
        componentStack: info.componentStack,
      });
    },
  };
}
