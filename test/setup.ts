export function mockSupport(value: boolean | undefined): () => void {
  const S = HTMLScriptElement as unknown as { supports?: (t: string) => boolean };
  const prev = S.supports;
  if (value === undefined) delete S.supports;
  else S.supports = (t: string) => value && t === 'speculationrules';
  return () => {
    if (prev === undefined) delete S.supports;
    else S.supports = prev;
  };
}

export function setPrerendering(value: boolean | undefined, doc: Document = document): void {
  Object.defineProperty(doc, 'prerendering', { configurable: true, get: () => value });
}

export function activate(doc: Document = document): void {
  setPrerendering(false, doc);
  doc.dispatchEvent(new Event('prerenderingchange'));
}
