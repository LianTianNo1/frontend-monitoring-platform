import { captureException } from '../index';

export function createReactErrorHandler(componentStack?: string) {
  return (error: unknown) => {
    captureException(error, {
      source: 'react-error-boundary',
      componentStack,
    });
  };
}
