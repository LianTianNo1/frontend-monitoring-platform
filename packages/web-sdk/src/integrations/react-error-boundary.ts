import type { ReactComponentTreeContext } from '@monitor/shared';
import { captureException, captureReactError } from '../index';

function createReactContext(componentStack?: string): ReactComponentTreeContext | undefined {
  if (!componentStack) {
    return undefined;
  }

  return {
    componentStack,
  };
}

export function createReactErrorHandler(componentStack?: string) {
  return (error: unknown) => {
    const reactContext = createReactContext(componentStack);
    captureReactError(error, reactContext);
    captureException(error, {
      source: 'react-error-boundary',
      ...reactContext,
    });
  };
}

export function createReactErrorBoundaryProps() {
  return {
    onError(error: Error, info: { componentStack: string }) {
      const reactContext = createReactContext(info.componentStack);
      captureReactError(error, reactContext);
      captureException(error, {
        source: 'react-error-boundary',
        ...reactContext,
      });
    },
  };
}
