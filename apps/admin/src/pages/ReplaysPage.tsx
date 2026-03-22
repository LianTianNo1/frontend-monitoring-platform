import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ReplayDetail } from '@monitor/shared';
import { useProjectContext } from '../context/ProjectContext';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReplayDetail, fetchReplaysWithFilters } from '../lib/api';

type SerializedNode = {
  id: number;
  type: 'document' | 'element' | 'text';
  tagName?: string;
  attributes?: Record<string, string>;
  textContent?: string;
  childNodes?: SerializedNode[];
};

type ReplayDomResult = {
  html: string;
  state: {
    scrollX: number;
    scrollY: number;
    viewport?: { width?: number; height?: number };
  };
  usedFallback: boolean;
};

type SnapshotStylesheet = {
  href: string;
  rel?: string;
  media?: string;
  crossOrigin?: string;
  referrerPolicy?: string;
};

type SnapshotDocumentStyles = {
  htmlBackgroundColor?: string;
  bodyBackgroundColor?: string;
  bodyColor?: string;
};

type SnapshotInlineStyle = {
  cssText: string;
  sourceHref?: string;
};

type SnapshotResourceHint = {
  href: string;
  as?: string;
  rel?: string;
  crossOrigin?: string;
  referrerPolicy?: string;
};

function isLikelyValidUrl(value: string) {
  if (!value) {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  return /^(https?:|data:|blob:|\/|\.\/|\.\.\/)/.test(normalized);
}

function normalizeReplayUrl(value: string, baseHref: string, snapshotHref: string) {
  if (!value) {
    return '';
  }

  try {
    return new URL(value, baseHref || snapshotHref || window.location.href).href;
  } catch {
    return value;
  }
}

function normalizeSnapshotStylesheets(stylesheets: SnapshotStylesheet[], baseHref: string, snapshotHref: string) {
  const result: SnapshotStylesheet[] = [];
  const seen = new Set<string>();

  stylesheets.forEach((stylesheet) => {
    const href = normalizeReplayUrl(stylesheet.href, baseHref, snapshotHref);
    if (!isLikelyValidUrl(href) || seen.has(href)) {
      return;
    }

    seen.add(href);
    result.push({
      ...stylesheet,
      href,
    });
  });

  return result;
}

function normalizeSnapshotResourceHints(resourceHints: SnapshotResourceHint[], baseHref: string, snapshotHref: string) {
  const result: SnapshotResourceHint[] = [];
  const seen = new Set<string>();

  resourceHints.forEach((hint) => {
    const href = normalizeReplayUrl(hint.href, baseHref, snapshotHref);
    if (!isLikelyValidUrl(href)) {
      return;
    }

    const rel = (hint.rel || 'preload').trim().toLowerCase();
    const as = (hint.as || '').trim().toLowerCase();
    const dedupeKey = `${rel}::${as}::${href}`;
    if (seen.has(dedupeKey)) {
      return;
    }

    seen.add(dedupeKey);
    result.push({
      ...hint,
      href,
      rel,
      as,
    });
  });

  return result;
}

function sanitizeInlineStyleCss(cssText: string, baseHref: string, snapshotHref: string) {
  if (!cssText.trim()) {
    return '';
  }

  return cssText.replace(/url\(([^)]+)\)/gi, (match, rawValue: string) => {
    const trimmed = rawValue.trim();
    const unquoted = trimmed.replace(/^(["'])(.*)\1$/, '$2').trim();
    if (!unquoted || /^(data:|blob:|https?:|#)/i.test(unquoted)) {
      return match;
    }

    const absoluteUrl = normalizeReplayUrl(unquoted, baseHref, snapshotHref);
    const quote = trimmed.startsWith('"') ? '"' : trimmed.startsWith("'") ? "'" : '"';
    return `url(${quote}${absoluteUrl}${quote})`;
  });
}

function normalizeInlineStyles(inlineStyles: Array<string | SnapshotInlineStyle>, baseHref: string, snapshotHref: string) {
  const normalized: SnapshotInlineStyle[] = [];
  const seen = new Set<string>();

  inlineStyles.forEach((entry) => {
    const style = typeof entry === 'string'
      ? { cssText: entry, sourceHref: baseHref || snapshotHref }
      : entry;

    if (!style || typeof style.cssText !== 'string') {
      return;
    }

    const resolvedBaseHref = style.sourceHref || baseHref || snapshotHref;
    const cssText = sanitizeInlineStyleCss(style.cssText, resolvedBaseHref, snapshotHref).trim();
    if (!cssText) {
      return;
    }

    const dedupeKey = `${resolvedBaseHref}::${cssText}`;
    if (seen.has(dedupeKey)) {
      return;
    }

    seen.add(dedupeKey);
    normalized.push({
      cssText,
      sourceHref: resolvedBaseHref,
    });
  });

  return normalized;
}

function applyElementState(element: Element, attributes: Record<string, string> = {}) {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
    const replayValue = attributes.value;
    if (typeof replayValue === 'string') {
      element.value = replayValue;
    }
  }

  if (element instanceof HTMLInputElement) {
    element.checked = attributes.checked === 'true';
  }

  if (element instanceof HTMLOptionElement) {
    element.selected = attributes.selected === 'true';
  }
}

function ensureReplayStructure(doc: Document) {
  let html = doc.documentElement;
  if (!html) {
    html = doc.appendChild(doc.createElement('html'));
  }

  let head = doc.head;
  if (!head) {
    head = doc.createElement('head');
    html.insertBefore(head, html.firstChild);
  }

  let body = doc.body;
  if (!body) {
    body = doc.createElement('body');
    html.appendChild(body);
  }

  return { html, head, body };
}

function appendStylesheetLinks(doc: Document, stylesheets: SnapshotStylesheet[]) {
  if (!stylesheets.length) {
    return;
  }

  const { head } = ensureReplayStructure(doc);
  const existingHrefs = new Set(
    Array.from(head.querySelectorAll('link[rel~="stylesheet"]'))
      .map((link) => link.getAttribute('href') || '')
      .filter(Boolean),
  );

  stylesheets.forEach((stylesheet, index) => {
    if (!stylesheet.href || existingHrefs.has(stylesheet.href)) {
      return;
    }

    const link = doc.createElement('link');
    link.setAttribute('rel', stylesheet.rel || 'stylesheet');
    link.setAttribute('href', stylesheet.href);
    link.setAttribute('data-replay-stylesheet', String(index));
    if (stylesheet.media) {
      link.setAttribute('media', stylesheet.media);
    }
    if (stylesheet.crossOrigin) {
      link.setAttribute('crossorigin', stylesheet.crossOrigin);
    }
    if (stylesheet.referrerPolicy) {
      link.setAttribute('referrerpolicy', stylesheet.referrerPolicy);
    }
    head.appendChild(link);
    existingHrefs.add(stylesheet.href);
  });
}

function appendInlineStyles(doc: Document, inlineStyles: SnapshotInlineStyle[]) {
  if (!inlineStyles.length) {
    return;
  }

  const { head } = ensureReplayStructure(doc);
  const marker = doc.createElement('meta');
  marker.setAttribute('name', 'replay-inline-styles');
  head.appendChild(marker);

  inlineStyles.forEach((styleEntry, index) => {
    if (!styleEntry.cssText.trim()) {
      return;
    }

    const style = doc.createElement('style');
    style.setAttribute('data-replay-inline-style', String(index));
    if (styleEntry.sourceHref) {
      style.setAttribute('data-replay-style-source', styleEntry.sourceHref);
    }
    style.textContent = styleEntry.cssText;
    head.appendChild(style);
  });
}

function appendResourceHints(doc: Document, resourceHints: SnapshotResourceHint[]) {
  if (!resourceHints.length) {
    return;
  }

  const { head } = ensureReplayStructure(doc);
  const existing = new Set(
    Array.from(head.querySelectorAll('link[rel][href]')).map((node) => `${node.getAttribute('rel') || ''}::${node.getAttribute('as') || ''}::${node.getAttribute('href') || ''}`),
  );

  resourceHints.forEach((hint, index) => {
    const rel = hint.rel || 'preload';
    const as = hint.as || '';
    const dedupeKey = `${rel}::${as}::${hint.href}`;
    if (!hint.href || existing.has(dedupeKey)) {
      return;
    }

    const link = doc.createElement('link');
    link.setAttribute('rel', rel);
    link.setAttribute('href', hint.href);
    link.setAttribute('data-replay-resource-hint', String(index));
    if (as) {
      link.setAttribute('as', as);
    }
    if (hint.crossOrigin) {
      link.setAttribute('crossorigin', hint.crossOrigin);
    }
    if (hint.referrerPolicy) {
      link.setAttribute('referrerpolicy', hint.referrerPolicy);
    }
    head.appendChild(link);
    existing.add(dedupeKey);
  });
}

function convertCanvasPlaceholders(doc: Document) {
  doc.querySelectorAll('canvas[data-replay-canvas-image]').forEach((node) => {
    if (!(node instanceof HTMLCanvasElement)) {
      return;
    }

    const image = node.getAttribute('data-replay-canvas-image');
    if (!image) {
      return;
    }

    const replacement = doc.createElement('img');
    replacement.setAttribute('src', image);
    replacement.setAttribute('alt', 'replay-canvas');
    replacement.setAttribute('data-replay-node-id', node.getAttribute('data-replay-node-id') || '');
    replacement.setAttribute('data-replay-canvas-fallback', 'true');

    Array.from(node.attributes).forEach((attr) => {
      if (attr.name === 'data-replay-canvas-image') {
        return;
      }

      replacement.setAttribute(attr.name, attr.value);
    });

    replacement.style.display = node.style.display || 'block';
    replacement.style.width = node.getAttribute('width') ? `${node.getAttribute('width')}px` : '100%';
    replacement.style.height = node.getAttribute('height') ? `${node.getAttribute('height')}px` : 'auto';
    node.replaceWith(replacement);
  });
}

function repairResourceAttributes(root: ParentNode, baseHref: string, snapshotHref: string) {
  const selectors = ['img[src]', 'source[src]', 'source[srcset]', 'video[poster]', 'video[src]', 'audio[src]', 'track[src]', 'link[href]', 'a[href]', 'iframe[src]'];

  root.querySelectorAll(selectors.join(',')).forEach((node) => {
    if (!(node instanceof Element)) {
      return;
    }

    ['src', 'href', 'poster'].forEach((attributeName) => {
      const value = node.getAttribute(attributeName);
      if (!value) {
        return;
      }

      node.setAttribute(attributeName, normalizeReplayUrl(value, baseHref, snapshotHref));
    });

    const srcset = node.getAttribute('srcset');
    if (srcset) {
      const normalized = srcset
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .map((candidate) => {
          const [url, descriptor] = candidate.split(/\s+/, 2);
          const absoluteUrl = normalizeReplayUrl(url, baseHref, snapshotHref);
          return descriptor ? `${absoluteUrl} ${descriptor}` : absoluteUrl;
        })
        .join(', ');
      node.setAttribute('srcset', normalized);
    }
  });
}

function createLoadingOverlayMarkup() {
  return `<div data-replay-loading-overlay="true" style="position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(248,250,252,0.92);color:#334155;font:500 14px/1.4 Inter,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;letter-spacing:.01em;">正在恢复页面样式与资源…</div>`;
}

function createReplayGuardStyleMarkup() {
  return `<style data-replay-guard-style="true">
    html, body { min-height: 100%; }
    body { visibility: visible !important; opacity: 1 !important; }
    [hidden] { display: none !important; }
    #__next, #root, #app, [data-reactroot], [data-nextjs-scroll-focus-boundary] { min-height: inherit; }
  </style>`;
}

function finalizeReplayDocument(
  doc: Document,
  snapshotHref: string,
  baseHref: string,
  inlineStyles: SnapshotInlineStyle[],
  stylesheets: SnapshotStylesheet[],
  resourceHints: SnapshotResourceHint[],
  documentStyles: SnapshotDocumentStyles,
) {
  const { head, html, body } = ensureReplayStructure(doc);

  if (baseHref || snapshotHref) {
    let baseEl = head.querySelector('base');
    if (!baseEl) {
      baseEl = doc.createElement('base');
      head.prepend(baseEl);
    }
    baseEl.setAttribute('href', baseHref || snapshotHref);
  }

  appendResourceHints(doc, resourceHints);
  appendStylesheetLinks(doc, stylesheets);
  appendInlineStyles(doc, inlineStyles);
  repairResourceAttributes(doc, baseHref, snapshotHref);
  convertCanvasPlaceholders(doc);

  const htmlBackgroundColor = documentStyles.htmlBackgroundColor?.trim();
  const bodyBackgroundColor = documentStyles.bodyBackgroundColor?.trim();
  const bodyColor = documentStyles.bodyColor?.trim();

  if (htmlBackgroundColor) {
    html.style.backgroundColor = htmlBackgroundColor;
  }

  if (bodyBackgroundColor) {
    body.style.backgroundColor = bodyBackgroundColor;
  }

  if (bodyColor) {
    body.style.color = bodyColor;
  }

  const stabilizeStyle = doc.createElement('style');
  stabilizeStyle.textContent = `
    * { animation: none !important; transition: none !important; caret-color: transparent !important; }
    html, body { overflow: hidden !important; }
    html { color-scheme: light; min-height: 100%; }
    body { margin: 0; min-height: 100vh; background: ${bodyBackgroundColor || htmlBackgroundColor || '#ffffff'}; color: ${bodyColor || 'inherit'}; }
    iframe { pointer-events: none !important; }
    img, video, canvas, svg { max-width: 100%; }
    [data-replay-loading-overlay="true"] { user-select: none; }
  `;
  head.appendChild(stabilizeStyle);

  body.insertAdjacentHTML('afterbegin', createReplayGuardStyleMarkup());
  body.insertAdjacentHTML('afterbegin', createLoadingOverlayMarkup());
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildFallbackReplayDom(detail: ReplayDetail, cursor: number): ReplayDomResult {
  const currentEvent = detail.events[cursor] ?? detail.events[detail.events.length - 1] ?? null;
  const lastHref = [...detail.events.slice(0, cursor + 1)]
    .reverse()
    .find((event) => typeof event.payload.href === 'string')?.payload.href;
  const payloadPreview = currentEvent ? escapeHtml(JSON.stringify(currentEvent.payload, null, 2)) : '暂无 payload';
  const route = escapeHtml(String(lastHref ?? detail.page ?? '/'));
  const label = escapeHtml(currentEvent?.label ?? '暂无事件');
  const type = escapeHtml(currentEvent?.type ?? 'unknown');

  return {
    html: `<!doctype html><html><head><meta charset="utf-8" /><base href="${route}" /><style>
      :root { color-scheme: light; font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 24px; background: linear-gradient(180deg, #f8fafc, #eef2ff); color: #0f172a; }
      .shell { display: grid; gap: 16px; }
      .card { background: rgba(255,255,255,0.92); border: 1px solid rgba(148,163,184,0.28); border-radius: 16px; padding: 16px 18px; box-shadow: 0 12px 32px rgba(15,23,42,0.08); }
      .eyebrow { margin: 0 0 8px; color: #6366f1; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; }
      h1 { margin: 0; font-size: 18px; }
      .meta { color: #475569; margin-top: 6px; }
      pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-size: 12px; line-height: 1.55; color: #0f172a; }
    </style></head><body><div class="shell"><section class="card"><p class="eyebrow">Replay Fallback</p><h1>${route}</h1><div class="meta">当前无可用 DOM Snapshot，已回退到事件摘要预览</div></section><section class="card"><p class="eyebrow">Current Event</p><h1>${type}</h1><div class="meta">${label}</div></section><section class="card"><p class="eyebrow">Payload</p><pre>${payloadPreview}</pre></section></div></body></html>`,
    state: {
      scrollX: 0,
      scrollY: 0,
      viewport: { width: 1280, height: 720 },
    },
    usedFallback: true,
  };
}

function findNearestSnapshotIndex(detail: ReplayDetail, cursor: number) {
  for (let index = Math.min(cursor, detail.events.length - 1); index >= 0; index -= 1) {
    if (detail.events[index]?.type === 'dom_snapshot') {
      return index;
    }
  }

  for (let index = cursor + 1; index < detail.events.length; index += 1) {
    if (detail.events[index]?.type === 'dom_snapshot') {
      return index;
    }
  }

  return -1;
}

function scoreSnapshotCandidate(detail: ReplayDetail, snapshotIndex: number, cursor: number) {
  const snapshotEvent = detail.events[snapshotIndex];
  const payload = snapshotEvent?.payload ?? {};
  const node = payload.node as SerializedNode | undefined;
  const inlineStyleCount = Array.isArray(payload.inlineStyles) ? payload.inlineStyles.length : 0;
  const stylesheetCount = Array.isArray(payload.stylesheets) ? payload.stylesheets.length : 0;
  const resourceHintCount = Array.isArray(payload.resourceHints) ? payload.resourceHints.length : 0;
  const viewport = payload.viewport as { width?: number; height?: number } | undefined;
  const href = String(payload.href ?? '');

  const htmlText = JSON.stringify(node ?? {}).toLowerCase();
  const bodyNode = rootDocumentBodyNode(node);
  const hasBodyChildren = Array.isArray(bodyNode?.childNodes) && bodyNode.childNodes.length > 0;
  const bodyChildCount = bodyNode?.childNodes?.length ?? 0;

  let score = 0;

  if (node) {
    score += 20;
    if (node.type === 'document' || (node.type === 'element' && node.tagName === 'html')) {
      score += 8;
    }
  }

  if (inlineStyleCount > 0) {
    score += Math.min(24, inlineStyleCount * 3);
  }

  if (stylesheetCount > 0) {
    score += Math.min(18, stylesheetCount * 2);
  }

  if (resourceHintCount > 0) {
    score += Math.min(8, resourceHintCount);
  }

  if (Number(viewport?.width ?? 0) > 0 && Number(viewport?.height ?? 0) > 0) {
    score += 8;
  }

  if (href) {
    score += 4;
  }

  if (hasBodyChildren) {
    score += 10;
  }

  if (bodyChildCount >= 6) {
    score += 8;
  }

  if (/(main|app|root|next|nuxt|layout|header|footer|section|article|aside)/.test(htmlText)) {
    score += 10;
  }

  if (/(display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)/.test(htmlText)) {
    score -= 10;
  }

  if (/(skeleton|placeholder|loading|spinner)/.test(htmlText)) {
    score -= 12;
  }

  score -= Math.abs(cursor - snapshotIndex) * 1.25;
  return score;
}

function rootDocumentBodyNode(node: SerializedNode | undefined): SerializedNode | null {
  if (!node) {
    return null;
  }

  if (node.type === 'element' && node.tagName === 'body') {
    return node;
  }

  for (const child of node.childNodes ?? []) {
    const found: SerializedNode | null = rootDocumentBodyNode(child);
    if (found) {
      return found;
    }
  }

  return null;
}

function findBestSnapshotBeforeCursor(detail: ReplayDetail, cursor: number) {
  let bestIndex = -1;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let index = 0; index <= Math.min(cursor, detail.events.length - 1); index += 1) {
    if (detail.events[index]?.type !== 'dom_snapshot') {
      continue;
    }

    const score = scoreSnapshotCandidate(detail, index, cursor) + 6;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestIndex;
}

function findBestSnapshotIndex(detail: ReplayDetail, cursor: number) {
  let bestIndex = -1;
  let bestScore = Number.NEGATIVE_INFINITY;

  detail.events.forEach((event, index) => {
    if (event.type !== 'dom_snapshot') {
      return;
    }

    const score = scoreSnapshotCandidate(detail, index, cursor);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });

  return bestIndex;
}

function createDomNode(serialized: SerializedNode, doc: Document, nodeMap: Map<number, Node>): Node {
  if (serialized.type === 'text') {
    const node = doc.createTextNode(serialized.textContent ?? '');
    nodeMap.set(serialized.id, node);
    return node;
  }

  if (serialized.type === 'element') {
    const tagName = (serialized.tagName ?? 'div').toLowerCase();
    const safeTagName = tagName === 'script' ? 'noscript' : tagName;
    const element = doc.createElement(safeTagName);
    element.setAttribute('data-replay-node-id', String(serialized.id));
    Object.entries(serialized.attributes ?? {}).forEach(([key, value]) => {
      element.setAttribute(key, value);
    });
    applyElementState(element, serialized.attributes);

    nodeMap.set(serialized.id, element);
    (serialized.childNodes ?? []).forEach((child) => {
      element.appendChild(createDomNode(child, doc, nodeMap));
    });
    return element;
  }

  const fragment = doc.createDocumentFragment();
  nodeMap.set(serialized.id, fragment);
  (serialized.childNodes ?? []).forEach((child) => {
    fragment.appendChild(createDomNode(child, doc, nodeMap));
  });
  return fragment;
}

function rebuildReplayDom(detail: ReplayDetail, cursor: number): ReplayDomResult {
  const doc = document.implementation.createHTMLDocument('Replay Preview');

  const nearestSnapshotIndex = findNearestSnapshotIndex(detail, cursor);
  const bestBeforeCursorIndex = findBestSnapshotBeforeCursor(detail, cursor);
  const bestSnapshotIndex = findBestSnapshotIndex(detail, cursor);
  const snapshotIndex = bestBeforeCursorIndex >= 0
    ? bestBeforeCursorIndex
    : nearestSnapshotIndex >= 0
      ? nearestSnapshotIndex
      : bestSnapshotIndex;
  if (snapshotIndex < 0) {
    return buildFallbackReplayDom(detail, cursor);
  }

  const snapshotEvent = detail.events[snapshotIndex];

  const root = snapshotEvent.payload.node as SerializedNode | undefined;
  const snapshotHref = String(snapshotEvent.payload.href ?? '');
  const baseHref = String(snapshotEvent.payload.baseHref ?? snapshotHref);
  const inlineStyles = normalizeInlineStyles(
    ((snapshotEvent.payload.inlineStyles as Array<string | SnapshotInlineStyle> | undefined) ?? []),
    baseHref,
    snapshotHref,
  );
  const stylesheets = normalizeSnapshotStylesheets(((snapshotEvent.payload.stylesheets as SnapshotStylesheet[] | undefined) ?? []).filter(
    (item): item is SnapshotStylesheet => !!item && typeof item.href === 'string' && item.href.length > 0,
  ), baseHref, snapshotHref);
  const resourceHints = normalizeSnapshotResourceHints(((snapshotEvent.payload.resourceHints as SnapshotResourceHint[] | undefined) ?? []).filter(
    (item): item is SnapshotResourceHint => !!item && typeof item.href === 'string' && item.href.length > 0,
  ), baseHref, snapshotHref);
  const documentStyles = (snapshotEvent.payload.documentStyles as SnapshotDocumentStyles | undefined) ?? {};
  if (!root) {
    return buildFallbackReplayDom(detail, cursor);
  }

  const nodeMap = new Map<number, Node>();
  const state = {
    scrollX: Number(snapshotEvent.payload.scrollX ?? 0),
    scrollY: Number(snapshotEvent.payload.scrollY ?? 0),
    viewport: snapshotEvent.payload.viewport as { width?: number; height?: number } | undefined,
  };

  const htmlNode = root.type === 'element' && root.tagName === 'html'
    ? root
    : (root.childNodes ?? []).find((child) => child.type === 'element' && child.tagName === 'html');
  if (htmlNode) {
    const built = createDomNode(htmlNode, doc, nodeMap);
    if (built instanceof HTMLHtmlElement) {
      doc.replaceChild(built, doc.documentElement);
    }
  } else {
    const { body } = ensureReplayStructure(doc);
    (root.childNodes ?? []).forEach((child) => {
      body.appendChild(createDomNode(child, doc, nodeMap));
    });
  }

  finalizeReplayDocument(doc, snapshotHref, baseHref, inlineStyles, stylesheets, resourceHints, documentStyles);

  const replayUntil = Math.max(snapshotIndex, cursor);
  detail.events.slice(snapshotIndex + 1, replayUntil + 1).forEach((event) => {
    const payload = event.payload;

    if (event.type === 'mutation') {
      const adds = (payload.adds as Array<{ parentId: number; node: SerializedNode }> | undefined) ?? [];
      const orderedAdds = (payload.adds as Array<{ parentId: number; nextId?: number | null; node: SerializedNode }> | undefined) ?? [];
      const removes = (payload.removes as Array<{ id: number }> | undefined) ?? [];
      const texts = (payload.texts as Array<{ id: number; textContent: string }> | undefined) ?? [];
      const attributes = (payload.attributes as Array<{ id: number; attributes: Record<string, string> }> | undefined) ?? [];

      removes.forEach((item) => {
        const node = nodeMap.get(item.id);
        node?.parentNode?.removeChild(node);
        nodeMap.delete(item.id);
      });

      texts.forEach((item) => {
        const node = nodeMap.get(item.id);
        if (node) {
          node.textContent = item.textContent;
        }
      });

        attributes.forEach((item) => {
          const node = nodeMap.get(item.id);
          if (node instanceof Element) {
            Array.from(node.attributes).forEach((attr) => node.removeAttribute(attr.name));
            Object.entries(item.attributes).forEach(([key, value]) => node.setAttribute(key, value));
            applyElementState(node, item.attributes);
            repairResourceAttributes(node, baseHref, snapshotHref);
          }
        });

      orderedAdds.forEach((item) => {
        const parent = nodeMap.get(item.parentId);
        if (parent) {
          const nextSibling = item.nextId ? nodeMap.get(item.nextId) : null;
          const newNode = createDomNode(item.node, doc, nodeMap);
          if (nextSibling && nextSibling.parentNode === parent) {
            parent.insertBefore(newNode, nextSibling);
          } else {
            parent.appendChild(newNode);
          }

          if (newNode instanceof Element || newNode instanceof DocumentFragment) {
            repairResourceAttributes(newNode, baseHref, snapshotHref);
          }
        }
      });
    }

    if (event.type === 'input') {
      const node = nodeMap.get(Number(payload.id ?? 0));
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement) {
        node.value = String(payload.value ?? '');
        if (node instanceof HTMLInputElement && typeof payload.checked === 'boolean') {
          node.checked = payload.checked;
        }
      }
    }

    if (event.type === 'scroll') {
      state.scrollX = Number(payload.x ?? state.scrollX);
      state.scrollY = Number(payload.y ?? state.scrollY);
    }

    if (event.type === 'viewport_resize') {
      state.viewport = { width: Number(payload.width ?? 0), height: Number(payload.height ?? 0) };
    }
  });

  return {
    html: `<!doctype html>${doc.documentElement.outerHTML}`,
    state,
    usedFallback: false,
  };
}

function deriveViewState(events: ReplayDetail['events'], cursor: number) {
  const state = {
    route: '/unknown',
    status: 'Idle',
    lastAction: '等待事件',
    network: 'No recent request',
    hasSnapshot: false,
    viewport: { width: 0, height: 0 },
    pointer: { x: 0, y: 0, target: '' },
    highlightedTarget: '',
    highlightedTargetId: null as number | null,
    networkLogs: [] as string[],
    consoleLogs: [] as string[],
    breadcrumbs: [] as string[],
  };

  for (const event of events.slice(0, cursor + 1)) {
    const payload = event.payload;
    if (typeof payload.href === 'string') {
      state.route = payload.href;
    }

    if (event.type === 'dom_snapshot') {
      state.hasSnapshot = true;
      state.viewport = {
        width: Number((payload.viewport as { width?: number } | undefined)?.width ?? 0),
        height: Number((payload.viewport as { height?: number } | undefined)?.height ?? 0),
      };
      state.status = 'Initial snapshot';
    }

    if (event.type === 'mutation') {
      state.status = 'DOM updated';
    }

    if (event.type === 'mouse_interaction') {
      state.lastAction = `Click #${String(payload.targetId ?? 'unknown')}`;
      state.status = 'User interaction';
      state.highlightedTargetId = Number(payload.targetId ?? 0) || null;
      state.pointer = {
        x: Number(payload.x ?? state.pointer.x),
        y: Number(payload.y ?? state.pointer.y),
        target: `#${String(payload.targetId ?? 'unknown')}`,
      };
    }

    if (event.type === 'mouse_move') {
      state.pointer = {
        x: Number(payload.x ?? 0),
        y: Number(payload.y ?? 0),
        target: `#${String(payload.targetId ?? 'unknown')}`,
      };
    }

    if (event.type === 'http' || event.type === 'xhr') {
      state.network = `${String(payload.method ?? 'GET')} ${String(payload.url ?? 'unknown')} (${String(payload.status ?? '-')})`;
      state.status = Number(payload.status ?? 200) >= 400 ? 'Request warning' : 'Network success';
      state.networkLogs.unshift(state.network);
      state.networkLogs = state.networkLogs.slice(0, 5);
    }

    if (event.type === 'js_error' || event.type === 'resource_error') {
      state.status = 'Error captured';
      state.lastAction = String(payload.message ?? payload.tagName ?? event.label);
    }

    if (event.type === 'console') {
      state.consoleLogs.unshift(`${String(payload.level ?? 'log')}: ${((payload.args as string[] | undefined) ?? []).join(' ')}`);
      state.consoleLogs = state.consoleLogs.slice(0, 5);
    }

    if (event.type === 'route' || event.type === 'form_field' || event.type === 'mouse_interaction' || event.type === 'http' || event.type === 'xhr') {
      state.breadcrumbs.unshift(`${event.type}: ${event.label}`);
      state.breadcrumbs = state.breadcrumbs.slice(0, 6);
    }
  }

  return state;
}

export function ReplaysPage() {
  const { currentProjectId } = useProjectContext();
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('replayId'));
  const targetTimestamp = Number(searchParams.get('at') ?? 0);
  const { data: replays, loading, error } = usePollingApiQuery(() => fetchReplaysWithFilters({ projectId: currentProjectId || undefined }), 3000, [currentProjectId]);
  const detail = usePollingApiQuery(
    () => (selectedId ? fetchReplayDetail(selectedId) : Promise.resolve(null)),
    3000,
    [selectedId],
  );
  const [cursor, setCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [targetBox, setTargetBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [pointerTrail, setPointerTrail] = useState<Array<{ x: number; y: number }>>([]);
  const [iframeScale, setIframeScale] = useState(1);
  const [previewMode, setPreviewMode] = useState<'snapshot' | 'fallback'>('snapshot');
  const replayLoadSeqRef = useRef(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const currentEvent = useMemo(() => detail.data?.events[cursor] ?? null, [detail.data, cursor]);
  const viewState = useMemo(
    () => (detail.data ? deriveViewState(detail.data.events, cursor) : null),
    [detail.data, cursor],
  );
  const viewportWidth = Math.max(320, viewState?.viewport.width || 1280);
  const viewportHeight = Math.max(240, viewState?.viewport.height || 720);
  const scaledViewportWidth = Math.max(320, Math.round(viewportWidth * iframeScale));
  const scaledViewportHeight = Math.max(240, Math.round(viewportHeight * iframeScale));
  const replayEvents = detail.data?.events ?? [];
  const nearbyEvents = useMemo(() => {
    if (!replayEvents.length || !currentEvent) {
      return [] as ReplayDetail['events'];
    }

    return replayEvents.filter((event) => Math.abs(event.timestamp - currentEvent.timestamp) <= 4000);
  }, [replayEvents, currentEvent]);
  const timelineDuration = useMemo(() => {
    if (replayEvents.length < 2) {
      return 1;
    }

    return Math.max(1, replayEvents[replayEvents.length - 1].timestamp - replayEvents[0].timestamp);
  }, [replayEvents]);
  const replaySummary = useMemo(() => {
    const networkCount = replayEvents.filter((event) => event.type === 'http' || event.type === 'xhr').length;
    const errorCount = replayEvents.filter((event) => event.type === 'js_error' || event.type === 'resource_error').length;
    const interactionCount = replayEvents.filter((event) => event.type === 'mouse_interaction' || event.type === 'input').length;

    return {
      totalSessions: replays?.length ?? 0,
      networkCount,
      errorCount,
      interactionCount,
      breadcrumbCount: replayEvents.filter((event) => ['route', 'mouse_interaction', 'mouse_move', 'input', 'scroll', 'viewport_resize'].includes(event.type)).length,
    };
  }, [replayEvents, replays]);
  const replayDom = useMemo(() => {
    if (!detail.data) {
      return null;
    }

    return rebuildReplayDom(detail.data, cursor);
  }, [detail.data, cursor]);

  useEffect(() => {
    if (!detail.data?.events.length || !targetTimestamp) {
      return;
    }

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    detail.data.events.forEach((event, index) => {
      const distance = Math.abs(event.timestamp - targetTimestamp);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });

    setCursor(bestIndex);
  }, [detail.data, targetTimestamp]);

  useEffect(() => {
    if (!isPlaying || !detail.data?.events?.length) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCursor((value) => {
        if (!detail.data?.events?.length) {
          return value;
        }

        if (value >= detail.data.events.length - 1) {
          setIsPlaying(false);
          return value;
        }

        return value + 1;
      });
    }, Math.max(120, 900 / speed));

    return () => {
      window.clearTimeout(timer);
    };
  }, [isPlaying, speed, cursor, detail.data]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !detail.data || !viewState || !replayDom) {
      setTargetBox(null);
      setPointerTrail([]);
      setPreviewMode('snapshot');
      return;
    }

    setPreviewMode(replayDom.usedFallback ? 'fallback' : 'snapshot');
    iframe.style.width = `${Math.max(320, Number(replayDom.state.viewport?.width ?? 0))}px`;
    iframe.style.height = `${Math.max(240, Number(replayDom.state.viewport?.height ?? 0))}px`;

    const trail = detail.data.events
      .slice(0, cursor + 1)
      .filter((event) => event.type === 'mouse_move' || event.type === 'mouse_interaction')
      .slice(-12)
      .map((event) => ({
        x: Number(event.payload.x ?? 0),
        y: Number(event.payload.y ?? 0),
      }));
    setPointerTrail(trail);

    replayLoadSeqRef.current += 1;
    const loadSeq = replayLoadSeqRef.current;

    iframe.onload = () => {
      if (loadSeq !== replayLoadSeqRef.current) {
        return;
      }

      const doc = iframe.contentDocument;
      if (!doc) {
        setTargetBox(null);
        return;
      }

      const settleRender = () => {
        if (loadSeq !== replayLoadSeqRef.current) {
          return;
        }

        try {
          doc.defaultView?.scrollTo(replayDom.state.scrollX, replayDom.state.scrollY);
          const overlay = doc.querySelector('[data-replay-loading-overlay="true"]');
          overlay?.parentNode?.removeChild(overlay);

          if (replayDom.usedFallback) {
            setTargetBox(null);
            return;
          }

          const el = viewState.highlightedTargetId
            ? doc.querySelector(`[data-replay-node-id="${viewState.highlightedTargetId}"]`)
            : null;
        if (!el) {
          setTargetBox(null);
          return;
        }

        const rect = el.getBoundingClientRect();
        const rootRect = doc.documentElement.getBoundingClientRect();
        const width = rootRect.width || 1;
        const height = rootRect.height || 1;

        setTargetBox({
          left: (rect.left / width) * 100,
          top: (rect.top / height) * 100,
          width: (rect.width / width) * 100,
          height: (rect.height / height) * 100,
        });
        } catch {
          setTargetBox(null);
        }
      };

      const win = doc.defaultView;
      if (!win) {
        settleRender();
        return;
      }

      win.requestAnimationFrame(() => {
        win.requestAnimationFrame(settleRender);
      });
    };

    iframe.srcdoc = replayDom.html;
  }, [viewState, currentEvent, detail.data, cursor, replayDom]);

  useEffect(() => {
    const stageViewport = stageViewportRef.current;
    if (!stageViewport || !viewState?.viewport.width || !viewState.viewport.height) {
      setIframeScale(1);
      return;
    }

    const availableWidth = stageViewport.clientWidth - 8;
    const availableHeight = 480;
    const scale = Math.min(
      1,
      availableWidth / Math.max(1, viewState.viewport.width),
      availableHeight / Math.max(1, viewState.viewport.height),
    );
    setIframeScale(scale);
  }, [viewState]);

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-replays">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Session Replay</p>
          <h3>让回放、错误锚点与行为时间线像专业监控平台一样协同工作。</h3>
          <p>左侧专注当前会话预览，右侧集中展示回放池、调试面板与事件轨道，减少信息割裂。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Replay Sessions</span>
            <strong>{replaySummary.totalSessions}</strong>
          </div>
          <div>
            <span>Network Hits</span>
            <strong>{replaySummary.networkCount}</strong>
          </div>
          <div>
            <span>Error Anchors</span>
            <strong>{replaySummary.errorCount}</strong>
          </div>
          <div>
            <span>Breadcrumbs</span>
            <strong>{replaySummary.breadcrumbCount}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="会话回放"
        subtitle="会话录制、错误锚点与行为时间线"
        accent="linear-gradient(135deg, #40245d, #7f49a8)"
      >
      <div className="filter-panel filter-panel-compact monitoring-toolbar-panel replay-toolbar-panel">
        <div className="filter-panel-heading">
          <div>
            <p className="eyebrow">Replay Focus</p>
            <h3>会话池与时间轴工作区</h3>
          </div>
          <span className="filter-panel-note">3s polling</span>
        </div>
        <div className="toolbar-meta-strip">
          <span className="table-chip table-chip-muted">session {selectedId ?? 'none'}</span>
          <span className="table-chip table-chip-muted">events {replayEvents.length}</span>
          <span className="table-chip table-chip-muted">mode {previewMode}</span>
          <span className="table-chip table-chip-muted">cursor {replayEvents.length ? `${cursor + 1}/${replayEvents.length}` : '0/0'}</span>
        </div>
      </div>
      <div className="replay-layout replay-layout-elevated">
        <div className="replay-screen">
          {detail.data ? (
            <div className="player-shell">
              <div className="replay-session-header">
                <div>
                  <p className="eyebrow">Current Session</p>
                  <strong>{detail.data.page}</strong>
                  <p>{currentEvent ? `${new Date(currentEvent.timestamp).toLocaleTimeString()} / ${currentEvent.type}` : '暂无事件'}</p>
                </div>
                <div className="replay-session-kpis">
                  <div>
                    <span>Interactions</span>
                    <strong>{replaySummary.interactionCount}</strong>
                  </div>
                  <div>
                    <span>Timeline Events</span>
                    <strong>{replayEvents.length}</strong>
                  </div>
                </div>
              </div>
              {viewState ? (
                <div className="replay-browser">
                  <div className="browser-top">
                    <span className="browser-dot" />
                    <span className="browser-dot" />
                    <span className="browser-dot" />
                    <div className="browser-url">{viewState.route}</div>
                  </div>
                  <div className="browser-body">
                    <div className="browser-panel browser-panel-primary">
                      <p className="browser-label">Session Status</p>
                      <strong>{viewState.status}</strong>
                      <p>{viewState.lastAction}</p>
                    </div>
                    <div className="browser-panel">
                      <p className="browser-label">Recent Request</p>
                      <span>{viewState.network}</span>
                    </div>
                    <div className="browser-grid">
                      <div className="browser-card">Product list</div>
                      <div className="browser-card browser-card-accent">Checkout CTA</div>
                      <div className="browser-card">Form area</div>
                    </div>
                     {viewState.hasSnapshot || replayDom?.usedFallback ? (
                       <div className="dom-preview-shell">
                         <p className="browser-label">
                           {previewMode === 'fallback' ? 'Fallback Preview' : 'DOM Snapshot'} {viewState.viewport.width > 0 ? `${viewState.viewport.width}x${viewState.viewport.height}` : ''}
                         </p>
                        <div className="dom-preview-viewport" ref={stageViewportRef}>
                          <div
                            className="dom-preview-stage"
                            ref={stageRef}
                            style={{
                              width: `${scaledViewportWidth}px`,
                              height: `${scaledViewportHeight}px`,
                            }}
                          >
                            <iframe
                              className="dom-preview-frame"
                              ref={iframeRef}
                              style={{
                                width: `${viewportWidth}px`,
                                height: `${viewportHeight}px`,
                                transform: `scale(${iframeScale})`,
                                transformOrigin: 'top left',
                              }}
                              title="Replay DOM Preview"
                            />
                            <div
                              className="dom-preview-overlay"
                              style={{
                                width: `${viewportWidth}px`,
                                height: `${viewportHeight}px`,
                                transform: `scale(${iframeScale})`,
                                transformOrigin: 'top left',
                              }}
                            >
                              {pointerTrail.map((point, index) => (
                                <div
                                  className="pointer-trail-dot"
                                  key={`${point.x}-${point.y}-${index}`}
                                  style={{
                                    left: `${Math.max(0, Math.min(viewportWidth, point.x))}px`,
                                    top: `${Math.max(0, Math.min(viewportHeight, point.y))}px`,
                                    opacity: Math.max(0.2, (index + 1) / pointerTrail.length),
                                  }}
                                />
                              ))}
                              {targetBox ? (
                                <div
                                  className={currentEvent?.type === 'mouse_interaction' ? 'target-outline target-outline-click' : 'target-outline'}
                                  style={{
                                    left: `${(targetBox.left / 100) * viewportWidth}px`,
                                    top: `${(targetBox.top / 100) * viewportHeight}px`,
                                    width: `${Math.max((targetBox.width / 100) * viewportWidth, 8)}px`,
                                    height: `${Math.max((targetBox.height / 100) * viewportHeight, 8)}px`,
                                  }}
                                />
                              ) : null}
                              <div
                                className={currentEvent?.type === 'mouse_interaction' ? 'pointer-dot pointer-dot-click' : 'pointer-dot'}
                                style={{
                                  left: `${Math.max(0, Math.min(viewportWidth, viewState.pointer.x))}px`,
                                  top: `${Math.max(0, Math.min(viewportHeight, viewState.pointer.y))}px`,
                                }}
                              />
                              {viewState.pointer.target ? <div className="target-badge">{viewState.pointer.target}</div> : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <div className="player-event">
                <div className="player-event-title">{currentEvent?.label ?? '请选择回放'}</div>
                <pre>{currentEvent ? JSON.stringify(currentEvent.payload, null, 2) : '暂无事件 payload'}</pre>
              </div>
               <div className="player-controls player-controls-elevated">
                 <button className="primary-action" onClick={() => setIsPlaying((value) => !value)} type="button">
                   {isPlaying ? '暂停' : '自动播放'}
                 </button>
                 <button className="secondary-action" onClick={() => setCursor((value) => Math.max(0, value - 1))} type="button">上一步</button>
                 <button className="secondary-action" onClick={() => setCursor((value) => Math.min((detail.data?.events.length ?? 1) - 1, value + 1))} type="button">下一步</button>
                 <select onChange={(event) => setSpeed(Number(event.target.value))} value={speed}>
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x</option>
                </select>
                <select onChange={(event) => setZoom(Number(event.target.value))} value={zoom}>
                  <option value={1}>1x 时间轴</option>
                  <option value={1.5}>1.5x 时间轴</option>
                  <option value={2}>2x 时间轴</option>
                  <option value={3}>3x 时间轴</option>
                </select>
              </div>
               <input
                 className="replay-range replay-range-elevated"
                 max={Math.max(0, (detail.data.events.length ?? 1) - 1)}
                min={0}
                onChange={(event) => setCursor(Number(event.target.value))}
                type="range"
                value={cursor}
              />
            </div>
          ) : (
            <div className="replay-empty-state">
              <div className="replay-empty-card">
                <p className="eyebrow">Session Replay</p>
                <strong>选择右侧一条回放开始预览</strong>
                <p>这里会展示页面快照、鼠标轨迹、点击高亮和事件明细。</p>
                <div className="detail-pill-list detail-pill-list-compact replay-empty-tags">
                  <span className="table-chip table-chip-muted">dom snapshot</span>
                  <span className="table-chip table-chip-muted">pointer trail</span>
                  <span className="table-chip table-chip-muted">timeline anchors</span>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="timeline">
          <div className="replay-list-panel">
            <div className="monitoring-table-headline">
              <strong>Replay Pool</strong>
              <span>{replays?.length ?? 0} sessions</span>
            </div>
          </div>
          {error ? <p className="status-message error">加载失败: {error}</p> : null}
          {loading && !replays ? <p className="status-message">Replay 数据加载中...</p> : null}
          <div className="replay-list-scroll alert-scroll-region alert-scroll-region-tall">
          {(replays ?? []).map((replay) => (
            <div className={selectedId === replay.id ? 'clickable-card replay-list-card replay-list-card-active' : 'clickable-card replay-list-card'} key={replay.id} onClick={() => setSelectedId(replay.id)}>
              <div className="replay-list-card-top">
                <strong>{replay.occurredAt}</strong>
                <span className="table-chip">{replay.duration}</span>
              </div>
              <p>
                {replay.userLabel} / {replay.page}
              </p>
              <p>{replay.highlight}</p>
              <div className="detail-pill-list detail-pill-list-compact alert-card-tags">
                <span className="table-chip table-chip-muted">{replay.id}</span>
              </div>
            </div>
          ))}
          {!loading && !error && !replays?.length ? <div className="panel-empty-state"><strong>暂无 Replay 数据</strong><span>当前项目尚未产生新的会话录制，稍后会自动轮询刷新。</span></div> : null}
          </div>
          {viewState ? (
            <div className="debug-panels">
              <div className="debug-panel">
                <strong>Network</strong>
                {(viewState.networkLogs.length ? viewState.networkLogs : ['暂无网络事件']).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
              <div className="debug-panel">
                <strong>Console</strong>
                {(viewState.consoleLogs.length ? viewState.consoleLogs : ['暂无 console 事件']).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
              <div className="debug-panel">
                <strong>Breadcrumb</strong>
                {(viewState.breadcrumbs.length ? viewState.breadcrumbs : ['暂无 breadcrumb']).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            </div>
          ) : null}
          {nearbyEvents.length ? (
            <div className="debug-panels nearby-panels">
              <div className="debug-panel">
                <strong>当前时间附近事件</strong>
                {nearbyEvents.slice(0, 8).map((event) => (
                  <p key={`${event.timestamp}-${event.type}`}>{new Date(event.timestamp).toLocaleTimeString()} {event.type}: {event.label}</p>
                ))}
              </div>
            </div>
          ) : null}
          {detail.data?.events?.length ? (
            <div className="timeline-ruler" style={{ width: `${zoom * 100}%` }}>
              {[
                { key: 'error', title: '错误轨道', match: (type: string) => type === 'js_error' || type === 'resource_error' },
                { key: 'request', title: '请求轨道', match: (type: string) => type === 'http' || type === 'xhr' },
                { key: 'console', title: 'Console 轨道', match: (type: string) => type === 'console' },
                { key: 'breadcrumb', title: 'Breadcrumb 轨道', match: (type: string) => ['route', 'mouse_interaction', 'mouse_move', 'input', 'scroll', 'viewport_resize'].includes(type) },
              ].map((track) => (
                <div className="timeline-track" key={track.key}>
                  <span className="timeline-track-title">{track.title}</span>
                  <div className="timeline-track-line">
                    {(detail.data?.events ?? []).map((event, index) =>
                      track.match(event.type) ? (
                        <button
                          className={`marker marker-${track.key} ${index === cursor ? 'marker-active' : ''}`}
                          key={`${track.key}-${event.timestamp}-${index}`}
                          onClick={() => setCursor(index)}
                          style={{ left: `${((event.timestamp - (detail.data?.events?.[0]?.timestamp ?? event.timestamp)) / timelineDuration) * 100}%` }}
                          title={`${event.type} ${new Date(event.timestamp).toLocaleTimeString()}`}
                          type="button"
                        />
                      ) : null,
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {detail.data?.events?.length ? (
            <div className="event-stream-list alert-scroll-region alert-scroll-region-soft alert-scroll-region-tall">
              {detail.data.events.map((event, index) => (
                <button
                  className={index === cursor ? 'event-stream-item event-stream-item-active' : 'event-stream-item'}
                  key={`${event.timestamp}-${index}`}
                  onClick={() => setCursor(index)}
                  type="button"
                >
                  <strong>{new Date(event.timestamp).toLocaleTimeString()}</strong>
                  <span>{event.type}</span>
                  <p>{event.label}</p>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      </SectionCard>
    </div>
  );
}
