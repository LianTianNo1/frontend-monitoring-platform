import type { ReactComponentFrame, ReactComponentTreeContext } from '@monitor/shared';

function normalizeFrameName(input: string) {
  return input.replace(/^at\s+/, '').trim();
}

function parseComponentFrame(line: string): ReactComponentFrame | null {
  const trimmed = line.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = normalizeFrameName(trimmed);
  const match = normalized.match(/^(.+?)(?:\s+\((.+)\))?$/);
  if (!match) {
    return null;
  }

  const [, rawName, rawLocation] = match;
  const name = rawName.trim();
  const location = rawLocation?.trim();
  const source = location?.split(':').slice(0, -2).join(':') || location;

  return {
    raw: trimmed,
    name,
    location,
    source,
  };
}

export function normalizeReactComponentTreeContext(
  input?: string | ReactComponentTreeContext,
): ReactComponentTreeContext | undefined {
  if (!input) {
    return undefined;
  }

  const componentStack = typeof input === 'string' ? input : input.componentStack;
  const parsedFrames = componentStack
    ?.split('\n')
    .map((line) => parseComponentFrame(line))
    .filter((frame): frame is ReactComponentFrame => Boolean(frame));

  const frames = [
    ...(typeof input === 'string' ? [] : input.frames ?? []),
    ...(parsedFrames ?? []),
  ].filter((frame, index, list) => list.findIndex((item) => item.raw === frame.raw) === index);

  const componentTree = [
    ...(typeof input === 'string' ? [] : input.componentTree ?? []),
    ...frames.map((frame) => frame.name),
  ].filter((name, index, list) => Boolean(name) && list.indexOf(name) === index);

  return {
    ...(typeof input === 'string' ? {} : input),
    componentStack,
    frames,
    componentTree,
    failedComponent:
      (typeof input === 'string' ? undefined : input.failedComponent) ?? componentTree[0],
    ownerComponent:
      (typeof input === 'string' ? undefined : input.ownerComponent) ?? componentTree[1],
    rootComponent:
      (typeof input === 'string' ? undefined : input.rootComponent) ??
      (componentTree.length ? componentTree[componentTree.length - 1] : undefined),
    frameCount: (typeof input === 'string' ? undefined : input.frameCount) ?? frames.length,
  };
}
