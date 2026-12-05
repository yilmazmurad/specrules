import type { SpeculationRuleSet } from './types.js';
import { serializeRuleSet } from './serialize.js';
import { assertValidRuleSet } from './validate.js';
import { isSpeculationRulesSupported } from './detect.js';

export interface InjectOptions {
  /** CSP nonce for the script element. */
  nonce?: string;
  /** Target document (defaults to global `document`). */
  document?: Document;
  /** Validate the rules before inserting (default `true`). */
  validate?: boolean;
  /** Insert even if feature detection fails (default `false`). */
  force?: boolean;
  /** Parent element (defaults to `document.head`). */
  parent?: Element;
  /** Optional id for the script element. */
  id?: string;
}

export interface SpeculationRulesHandle {
  /** The inserted element, or `null` when unsupported / SSR / removed. */
  readonly element: HTMLScriptElement | null;
  /** Replace the rules. Browsers only read a script once, so a fresh element is inserted. */
  update(rules: SpeculationRuleSet): void;
  /** Remove the rules (cancels speculations that are no longer matched). */
  remove(): void;
}

const NOOP_HANDLE: SpeculationRulesHandle = { element: null, update() {}, remove() {} };

/**
 * Insert a `<script type="speculationrules">` into the document.
 * Safe to call during SSR or in unsupported browsers (returns a no-op handle).
 */
export function injectSpeculationRules(rules: SpeculationRuleSet, options: InjectOptions = {}): SpeculationRulesHandle {
  const doc = options.document ?? (typeof document === 'undefined' ? undefined : document);
  if (!doc) return NOOP_HANDLE;
  if (!options.force && !isSpeculationRulesSupported()) return NOOP_HANDLE;

  const create = (r: SpeculationRuleSet): HTMLScriptElement => {
    if (options.validate !== false) assertValidRuleSet(r);
    const el = doc.createElement('script');
    el.type = 'speculationrules';
    if (options.nonce) el.nonce = options.nonce;
    if (options.id) el.id = options.id;
    el.textContent = serializeRuleSet(r);
    return el;
  };

  let current: HTMLScriptElement | null = create(rules);
  (options.parent ?? doc.head ?? doc.documentElement).appendChild(current);
  let serialized: string | null = current.textContent;

  return {
    get element() {
      return current;
    },
    update(next) {
      const el = create(next);
      if (el.textContent === serialized && current?.isConnected) return;
      const parent: Node = current?.parentNode ?? options.parent ?? doc.head ?? doc.documentElement;
      if (current?.parentNode) current.replaceWith(el);
      else parent.appendChild(el);
      current = el;
      serialized = el.textContent;
    },
    remove() {
      current?.remove();
      current = null;
      serialized = null;
    },
  };
}

/** Remove every `<script type="speculationrules">` (optionally only inside `root`). */
export function removeAllSpeculationRules(root: ParentNode = document): number {
  const nodes = root.querySelectorAll('script[type="speculationrules"]');
  nodes.forEach((n) => n.remove());
  return nodes.length;
}
