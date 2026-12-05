import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { injectSpeculationRules, listRule, removeAllSpeculationRules, SpeculationRulesError } from '../src/index.js';
import { mockSupport } from './setup.js';

const scripts = () => document.querySelectorAll('script[type="speculationrules"]');
let restore: () => void;

beforeEach(() => {
  restore = mockSupport(true);
});
afterEach(() => {
  restore();
  removeAllSpeculationRules();
});

describe('injectSpeculationRules', () => {
  it('inserts a script in head with nonce and id', () => {
    const h = injectSpeculationRules({ prefetch: [listRule('/a')] }, { nonce: 'abc', id: 'sr' });
    expect(h.element).not.toBeNull();
    expect(h.element!.parentNode).toBe(document.head);
    expect(h.element!.type).toBe('speculationrules');
    expect(h.element!.nonce).toBe('abc');
    expect(h.element!.id).toBe('sr');
    expect(JSON.parse(h.element!.textContent)).toEqual({ prefetch: [listRule('/a')] });
  });

  it('returns a no-op handle when unsupported unless forced', () => {
    restore();
    restore = mockSupport(false);
    const h = injectSpeculationRules({ prefetch: [listRule('/a')] });
    expect(h.element).toBeNull();
    h.update({});
    h.remove();
    expect(scripts()).toHaveLength(0);
    expect(injectSpeculationRules({}, { force: true }).element).not.toBeNull();
  });

  it('validates by default and can skip validation', () => {
    expect(() => injectSpeculationRules({ prefetch: [{ urls: 'x' }] } as never)).toThrow(SpeculationRulesError);
    expect(scripts()).toHaveLength(0);
    expect(injectSpeculationRules({ prefetch: [{ urls: 'x' }] } as never, { validate: false }).element).not.toBeNull();
  });

  it('update replaces the element in place and skips identical rules', () => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const h = injectSpeculationRules({ prefetch: [listRule('/a')] }, { parent });
    const first = h.element;
    h.update({ prefetch: [listRule('/a')] });
    expect(h.element).toBe(first);
    h.update({ prefetch: [listRule('/b')] });
    expect(h.element).not.toBe(first);
    expect(first!.isConnected).toBe(false);
    expect(h.element!.parentNode).toBe(parent);
    expect(parent.querySelectorAll('script')).toHaveLength(1);
    parent.remove();
  });

  it('update after remove re-inserts; remove is idempotent', () => {
    const h = injectSpeculationRules({ prefetch: [listRule('/a')] });
    h.remove();
    h.remove();
    expect(h.element).toBeNull();
    expect(scripts()).toHaveLength(0);
    h.update({ prefetch: [listRule('/a')] });
    expect(scripts()).toHaveLength(1);
    expect(h.element!.parentNode).toBe(document.head);
  });

  it('uses a custom document', () => {
    const doc = document.implementation.createHTMLDocument('x');
    const h = injectSpeculationRules({}, { document: doc });
    expect(h.element!.ownerDocument).toBe(doc);
    expect(scripts()).toHaveLength(0);
    expect(removeAllSpeculationRules(doc)).toBe(1);
  });

  it('removeAllSpeculationRules counts removed scripts', () => {
    injectSpeculationRules({});
    injectSpeculationRules({ tag: 'x' });
    expect(removeAllSpeculationRules()).toBe(2);
    expect(removeAllSpeculationRules()).toBe(0);
  });
});
