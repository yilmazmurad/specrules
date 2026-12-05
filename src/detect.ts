/** True when running in a browser that supports `<script type="speculationrules">`. */
export function isSpeculationRulesSupported(): boolean {
  if (typeof HTMLScriptElement === 'undefined') return false;
  const supports = (HTMLScriptElement as { supports?: (type: string) => boolean }).supports;
  return typeof supports === 'function' && supports.call(HTMLScriptElement, 'speculationrules') === true;
}

type PrerenderDocument = Document & { prerendering?: boolean };

const getDoc = (doc?: Document): PrerenderDocument | undefined =>
  (doc ?? (typeof document === 'undefined' ? undefined : document)) as PrerenderDocument | undefined;

/** True while the page is being prerendered (not yet shown to the user). */
export function isPrerendering(doc?: Document): boolean {
  return getDoc(doc)?.prerendering === true;
}

/** True when the current page was prerendered and then activated. */
export function wasPrerendered(): boolean {
  if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') return false;
  const nav = performance.getEntriesByType('navigation')[0] as (PerformanceEntry & { activationStart?: number }) | undefined;
  return (nav?.activationStart ?? 0) > 0;
}

/** Subscribe to `prerenderingchange`. Returns an unsubscribe function. */
export function onPrerenderingChange(callback: () => void, doc?: Document): () => void {
  const d = getDoc(doc);
  if (!d) return () => {};
  d.addEventListener('prerenderingchange', callback);
  return () => d.removeEventListener('prerenderingchange', callback);
}

/**
 * Resolve once the page is visible to the user: immediately when not
 * prerendering, otherwise on `prerenderingchange`. Useful to defer analytics.
 */
export function whenActivated(doc?: Document): Promise<void> {
  if (!isPrerendering(doc)) return Promise.resolve();
  return new Promise((resolve) => {
    const off = onPrerenderingChange(() => {
      off();
      resolve();
    }, doc);
  });
}

/** Run `fn` now, or after activation when prerendering. Returns a cancel function. */
export function runWhenActivated(fn: () => void, doc?: Document): () => void {
  if (!isPrerendering(doc)) {
    fn();
    return () => {};
  }
  const off = onPrerenderingChange(() => {
    off();
    fn();
  }, doc);
  return off;
}
