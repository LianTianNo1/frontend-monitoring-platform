function truncateHtml(target: Element) {
  return target.outerHTML.slice(0, 240);
}

function getResourceUrl(target: EventTarget | null) {
  if (target instanceof HTMLImageElement) {
    return target.currentSrc || target.src;
  }

  if (target instanceof HTMLScriptElement) {
    return target.src;
  }

  if (target instanceof HTMLLinkElement) {
    return target.href;
  }

  if (target instanceof HTMLSourceElement) {
    return target.src;
  }

  if (target instanceof HTMLMediaElement) {
    return target.currentSrc || target.src;
  }

  if (target instanceof HTMLIFrameElement) {
    return target.src;
  }

  if (target instanceof HTMLEmbedElement) {
    return target.src;
  }

  if (target instanceof HTMLObjectElement) {
    return target.data;
  }

  return undefined;
}

function getResourceKind(target: EventTarget | null) {
  if (target instanceof HTMLImageElement || target instanceof HTMLSourceElement) {
    return 'image';
  }

  if (target instanceof HTMLScriptElement) {
    return 'script';
  }

  if (target instanceof HTMLLinkElement) {
    const rel = target.rel.toLowerCase();
    if (rel.includes('stylesheet')) {
      return 'stylesheet';
    }

    if (rel.includes('preload')) {
      return 'preload';
    }

    if (rel.includes('icon')) {
      return 'icon';
    }

    return 'link';
  }

  if (target instanceof HTMLVideoElement) {
    return 'video';
  }

  if (target instanceof HTMLAudioElement) {
    return 'audio';
  }

  if (target instanceof HTMLMediaElement) {
    return 'media';
  }

  if (target instanceof HTMLIFrameElement) {
    return 'iframe';
  }

  if (target instanceof HTMLEmbedElement) {
    return 'embed';
  }

  if (target instanceof HTMLObjectElement) {
    return 'object';
  }

  if (target instanceof SVGElement) {
    return 'svg';
  }

  return 'unknown';
}

function classifyByUrl(resourceUrl?: string) {
  if (!resourceUrl) {
    return undefined;
  }

  try {
    const parsed = new URL(resourceUrl, window.location.href);
    if (parsed.origin !== window.location.origin) {
      return 'cross_origin';
    }

    return 'same_origin';
  } catch {
    return 'invalid_url';
  }
}

function classifyByKind(kind: string, target: EventTarget | null) {
  if (kind === 'script') {
    return target instanceof HTMLScriptElement && target.noModule ? 'script_legacy_fallback' : 'script_load_error';
  }

  if (kind === 'stylesheet') {
    return 'stylesheet_load_error';
  }

  if (kind === 'image') {
    return 'image_load_error';
  }

  if (kind === 'video' || kind === 'audio' || kind === 'media') {
    return 'media_load_error';
  }

  if (kind === 'iframe') {
    return 'iframe_load_error';
  }

  if (kind === 'icon') {
    return 'icon_load_error';
  }

  if (kind === 'preload') {
    return 'preload_load_error';
  }

  return 'resource_load_error';
}

export function getResourceErrorContext(target: EventTarget | null) {
  const resourceUrl = getResourceUrl(target);
  const resourceKind = getResourceKind(target);
  const originRelation = classifyByUrl(resourceUrl);
  const loadingHint = classifyByKind(resourceKind, target);

  return {
    source: 'resource',
    tagName: target instanceof HTMLElement || target instanceof SVGElement ? target.tagName : undefined,
    currentSrc: resourceUrl,
    resourceKind,
    originRelation,
    loadingHint,
    outerHTML: target instanceof Element ? truncateHtml(target) : undefined,
    id: target instanceof Element ? target.id || undefined : undefined,
    className:
      target instanceof Element && typeof target.className === 'string'
        ? target.className.slice(0, 120)
        : undefined,
    crossOrigin:
      target instanceof HTMLImageElement ||
      target instanceof HTMLScriptElement ||
      target instanceof HTMLLinkElement ||
      target instanceof HTMLMediaElement
        ? target.crossOrigin || undefined
        : undefined,
    referrerPolicy:
      target instanceof HTMLImageElement ||
      target instanceof HTMLScriptElement ||
      target instanceof HTMLLinkElement ||
      target instanceof HTMLIFrameElement
        ? target.referrerPolicy || undefined
        : undefined,
    fetchPriority:
      target instanceof HTMLImageElement || target instanceof HTMLLinkElement || target instanceof HTMLScriptElement
        ? String((target as HTMLImageElement & { fetchPriority?: string }).fetchPriority ?? '') || undefined
        : undefined,
  };
}
