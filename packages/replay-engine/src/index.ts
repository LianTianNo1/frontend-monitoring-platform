import type { ReplaySegment } from '@monitor/shared';

type SerializedNode = {
  id: number;
  type: 'document' | 'element' | 'text';
  tagName?: string;
  attributes?: Record<string, string>;
  textContent?: string;
  childNodes?: SerializedNode[];
};

type ReplayEvent =
  | {
      type: 'full_snapshot';
      timestamp: number;
      data: {
        href: string;
        baseHref: string;
        title: string;
        scrollX: number;
        scrollY: number;
        viewport: { width: number; height: number };
        inlineStyles: string[];
        stylesheets: Array<{
          href: string;
          rel: string;
          media?: string;
          crossOrigin?: string;
          referrerPolicy?: string;
        }>;
        node: SerializedNode;
      };
    }
  | {
      type: 'incremental_snapshot';
      timestamp: number;
      data:
        | {
            source: 'mutation';
            adds: Array<{ parentId: number; nextId: number | null; node: SerializedNode }>;
            removes: Array<{ id: number }>;
            texts: Array<{ id: number; textContent: string }>;
            attributes: Array<{ id: number; attributes: Record<string, string> }>;
          }
        | { source: 'mouse_move'; x: number; y: number; targetId: number | null }
        | { source: 'mouse_interaction'; kind: 'click'; x: number; y: number; targetId: number | null }
        | { source: 'scroll'; x: number; y: number }
        | { source: 'viewport_resize'; width: number; height: number }
        | { source: 'input'; id: number | null; value: string; checked?: boolean };
    };

export type ReplayEngineOptions = {
  sessionId: string;
  emit: (segment: ReplaySegment) => void;
};

type NodeState = {
  nextId: number;
  nodeToId: WeakMap<Node, number>;
  idToNode: Map<number, Node>;
};

const RESOURCE_URL_ATTRS = new Set(['src', 'href', 'poster']);
const MAX_INLINE_STYLE_TEXT_LENGTH = 350_000;

function createNodeState(): NodeState {
  return {
    nextId: 1,
    nodeToId: new WeakMap<Node, number>(),
    idToNode: new Map<number, Node>(),
  };
}

function getNodeId(node: Node, state: NodeState) {
  const existing = state.nodeToId.get(node);
  if (existing) return existing;
  const id = state.nextId++;
  state.nodeToId.set(node, id);
  state.idToNode.set(id, node);
  return id;
}

function toAbsoluteUrl(value: string) {
  try {
    return new URL(value, window.location.href).href;
  } catch {
    return value;
  }
}

function normalizeSrcset(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((candidate) => {
      const [url, descriptor] = candidate.split(/\s+/, 2);
      const absoluteUrl = toAbsoluteUrl(url);
      return descriptor ? `${absoluteUrl} ${descriptor}` : absoluteUrl;
    })
    .join(', ');
}

function normalizeAttributeValue(name: string, value: string) {
  if (!value) {
    return value;
  }

  if (RESOURCE_URL_ATTRS.has(name)) {
    return toAbsoluteUrl(value);
  }

  if (name === 'srcset') {
    return normalizeSrcset(value);
  }

  return value;
}

function collectElementAttributes(element: Element) {
  return Array.from(element.attributes).reduce<Record<string, string>>((acc, attr) => {
    acc[attr.name] = normalizeAttributeValue(attr.name, attr.value);
    return acc;
  }, {});
}

function serializeNode(node: Node, state: NodeState): SerializedNode | null {
  if (node.nodeType === Node.DOCUMENT_NODE) {
    return {
      id: getNodeId(node, state),
      type: 'document',
      childNodes: Array.from(node.childNodes)
        .map((child) => serializeNode(child, state))
        .filter((child): child is SerializedNode => !!child),
    };
  }

  if (node.nodeType === Node.TEXT_NODE) {
    return {
      id: getNodeId(node, state),
      type: 'text',
      textContent: node.textContent ?? '',
    };
  }

  if (node.nodeType === Node.ELEMENT_NODE) {
    const element = node as Element;
    const tagName = element.tagName.toLowerCase();
    if (tagName === 'script') {
      return null;
    }
    const attributes = collectElementAttributes(element);

    if (element instanceof HTMLInputElement) {
      attributes.value = element.type === 'password' ? '***' : element.value;
      if (element.checked) {
        attributes.checked = 'true';
      }
    }

    if (element instanceof HTMLTextAreaElement) {
      attributes.value = element.value;
    }

    if (element instanceof HTMLSelectElement) {
      attributes.value = element.value;
    }

    if (element instanceof HTMLOptionElement && element.selected) {
      attributes.selected = 'true';
    }

    return {
      id: getNodeId(node, state),
      type: 'element',
      tagName,
      attributes,
      childNodes: Array.from(element.childNodes)
        .map((child) => serializeNode(child, state))
        .filter((child): child is SerializedNode => !!child),
    };
  }

  return null;
}

function createFullSnapshot(state: NodeState): ReplayEvent {
  const inlineStyles = collectInlineStyles();
  const stylesheets = collectStylesheetLinks();
  return {
    type: 'full_snapshot',
    timestamp: Date.now(),
    data: {
      href: window.location.href,
      baseHref: document.baseURI || window.location.href,
      title: document.title,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      inlineStyles,
      stylesheets,
      node: serializeNode(document, state) as SerializedNode,
    },
  };
}

function getStyleSheetCssText(sheet: CSSStyleSheet) {
  try {
    return Array.from(sheet.cssRules)
      .map((rule) => rule.cssText)
      .join('\n');
  } catch {
    return '';
  }
}

function collectInlineStyles() {
  const styleTexts = new Set<string>();
  let totalLength = 0;

  const appendCssText = (cssText: string) => {
    const normalized = cssText.trim();
    if (!normalized || styleTexts.has(normalized) || totalLength >= MAX_INLINE_STYLE_TEXT_LENGTH) {
      return;
    }

    const remaining = MAX_INLINE_STYLE_TEXT_LENGTH - totalLength;
    const limited = normalized.length > remaining ? normalized.slice(0, remaining) : normalized;
    if (!limited.trim()) {
      return;
    }

    styleTexts.add(limited);
    totalLength += limited.length;
  };

  document.querySelectorAll('style').forEach((element) => {
    appendCssText(element.textContent ?? '');
  });

  Array.from(document.styleSheets).forEach((sheet) => {
    appendCssText(getStyleSheetCssText(sheet as CSSStyleSheet));
  });

  const adoptedSheets = (document as Document & { adoptedStyleSheets?: CSSStyleSheet[] }).adoptedStyleSheets ?? [];
  adoptedSheets.forEach((sheet) => {
    appendCssText(getStyleSheetCssText(sheet));
  });

  return [...styleTexts];
}

function collectStylesheetLinks() {
  const links = new Map<string, { href: string; rel: string; media?: string; crossOrigin?: string; referrerPolicy?: string }>();

  const appendLink = (link: HTMLLinkElement) => {
    const rel = link.rel || 'stylesheet';
    if (!rel.toLowerCase().split(/\s+/).includes('stylesheet')) {
      return;
    }

    const href = toAbsoluteUrl(link.href || link.getAttribute('href') || '');
    if (!href) {
      return;
    }

    links.set(href, {
      href,
      rel,
      media: link.media || undefined,
      crossOrigin: link.crossOrigin || undefined,
      referrerPolicy: link.referrerPolicy || undefined,
    });
  };

  document.querySelectorAll('link').forEach((node) => {
    if (node instanceof HTMLLinkElement) {
      appendLink(node);
    }
  });

  Array.from(document.styleSheets).forEach((sheet) => {
    const owner = sheet.ownerNode;
    if (owner instanceof HTMLLinkElement) {
      appendLink(owner);
    }
  });

  return [...links.values()];
}

function getTargetNodeId(target: EventTarget | null, state: NodeState) {
  if (!(target instanceof Node)) {
    return null;
  }

  return getNodeId(target, state);
}

export function createReplayEngine(options: ReplayEngineOptions) {
  let startedAt = 0;
  let events: ReplayEvent[] = [];
  let observer: MutationObserver | null = null;
  let cleanupFns: Array<() => void> = [];
  let state = createNodeState();
  let deferredSnapshotTimers: number[] = [];
  let pendingMutations: MutationRecord[] = [];
  let mutationFlushTimer: number | null = null;
  let lastPointerMoveAt = 0;

  function teardown() {
    observer?.disconnect();
    observer = null;
    cleanupFns.forEach((cleanup) => cleanup());
    cleanupFns = [];
    deferredSnapshotTimers.forEach((timer) => window.clearTimeout(timer));
    deferredSnapshotTimers = [];
    pendingMutations = [];
    if (mutationFlushTimer) {
      window.clearTimeout(mutationFlushTimer);
      mutationFlushTimer = null;
    }
  }

  function recordMutation(records: MutationRecord[]) {
    const adds: Array<{ parentId: number; nextId: number | null; node: SerializedNode }> = [];
    const removes: Array<{ id: number }> = [];
    const texts: Array<{ id: number; textContent: string }> = [];
    const attributes: Array<{ id: number; attributes: Record<string, string> }> = [];

    for (const record of records) {
      const parentId = record.target ? getNodeId(record.target, state) : 0;

      record.addedNodes.forEach((node) => {
        const serialized = serializeNode(node, state);
        if (serialized) {
          adds.push({
            parentId,
            nextId: node.nextSibling ? getNodeId(node.nextSibling, state) : null,
            node: serialized,
          });
        }
      });

      record.removedNodes.forEach((node) => {
        removes.push({ id: getNodeId(node, state) });
      });

      if (record.type === 'characterData') {
        texts.push({
          id: getNodeId(record.target, state),
          textContent: record.target.textContent ?? '',
        });
      }

      if (record.type === 'attributes' && record.target instanceof Element) {
        attributes.push({
          id: getNodeId(record.target, state),
          attributes: collectElementAttributes(record.target),
        });
      }
    }

    if (!adds.length && !removes.length && !texts.length && !attributes.length) {
      return;
    }

    events.push({
      type: 'incremental_snapshot',
      timestamp: Date.now(),
      data: {
        source: 'mutation',
        adds,
        removes,
        texts,
        attributes,
      },
    });
  }

  return {
    start() {
      teardown();
      state = createNodeState();
      startedAt = Date.now();
      events = [createFullSnapshot(state)];
      deferredSnapshotTimers = [500, 1500, 3000].map((delay) =>
        window.setTimeout(() => {
          events.push(createFullSnapshot(state));
        }, delay),
      );

      Array.from(document.styleSheets).forEach((sheet, index) => {
        try {
          const owner = sheet.ownerNode;
          if (owner instanceof HTMLStyleElement || owner instanceof HTMLLinkElement) {
            const nodeId = getTargetNodeId(owner, state);
            events.push({
              type: 'incremental_snapshot',
              timestamp: Date.now(),
              data: {
                source: 'mutation',
                adds: [],
                removes: [],
                texts: [],
                attributes: nodeId
                  ? [
                      {
                        id: nodeId,
                        attributes: owner instanceof HTMLLinkElement
                          ? { rel: owner.rel, href: owner.href, 'data-style-index': String(index) }
                          : { 'data-style-index': String(index) },
                      },
                    ]
                  : [],
              },
            });
          }
        } catch {
          // ignore cross-origin stylesheet access
        }
      });

      observer = new MutationObserver((records) => {
        pendingMutations.push(...records);
        if (mutationFlushTimer) {
          return;
        }

        mutationFlushTimer = window.setTimeout(() => {
          recordMutation(pendingMutations);
          pendingMutations = [];
          mutationFlushTimer = null;
        }, 120);
      });

      observer.observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });

      const onPointerMove = (event: MouseEvent) => {
        const now = Date.now();
        if (now - lastPointerMoveAt < 80) {
          return;
        }

        lastPointerMoveAt = now;
        events.push({
          type: 'incremental_snapshot',
          timestamp: Date.now(),
          data: {
            source: 'mouse_move',
            x: event.clientX,
            y: event.clientY,
            targetId: getTargetNodeId(event.target, state),
          },
        });
      };

      const onClick = (event: MouseEvent) => {
        events.push({
          type: 'incremental_snapshot',
          timestamp: Date.now(),
          data: {
            source: 'mouse_interaction',
            kind: 'click',
            x: event.clientX,
            y: event.clientY,
            targetId: getTargetNodeId(event.target, state),
          },
        });
      };

      const onScroll = () => {
        events.push({
          type: 'incremental_snapshot',
          timestamp: Date.now(),
          data: {
            source: 'scroll',
            x: window.scrollX,
            y: window.scrollY,
          },
        });
      };

      const onResize = () => {
        events.push({
          type: 'incremental_snapshot',
          timestamp: Date.now(),
          data: {
            source: 'viewport_resize',
            width: window.innerWidth,
            height: window.innerHeight,
          },
        });
      };

      const onInput = (event: Event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) {
          return;
        }

        events.push({
          type: 'incremental_snapshot',
          timestamp: Date.now(),
          data: {
            source: 'input',
            id: getTargetNodeId(target, state),
            value: target instanceof HTMLInputElement && target.type === 'password' ? '***' : target.value,
            checked: target instanceof HTMLInputElement ? target.checked : undefined,
          },
        });
      };

      window.addEventListener('mousemove', onPointerMove, true);
      window.addEventListener('click', onClick, true);
      window.addEventListener('scroll', onScroll, true);
      window.addEventListener('resize', onResize);
      document.addEventListener('input', onInput, true);

      cleanupFns.push(() => window.removeEventListener('mousemove', onPointerMove, true));
      cleanupFns.push(() => window.removeEventListener('click', onClick, true));
      cleanupFns.push(() => window.removeEventListener('scroll', onScroll, true));
      cleanupFns.push(() => window.removeEventListener('resize', onResize));
      cleanupFns.push(() => document.removeEventListener('input', onInput, true));
    },
    record(event: Record<string, unknown>) {
      events.push(event as unknown as ReplayEvent);
    },
    flush() {
      const segment: ReplaySegment = {
        sessionId: options.sessionId,
        segmentId: `${options.sessionId}-${Date.now()}`,
        startedAt,
        endedAt: Date.now(),
        events: events as unknown as Array<Record<string, unknown>>,
      };

      options.emit(segment);
      events = [];
      teardown();
    },
  };
}
