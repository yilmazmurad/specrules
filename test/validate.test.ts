import { describe, expect, it } from 'vitest';
import { assertValidRuleSet, SpeculationRulesError, validateRuleSet } from '../src/index.js';

const issues = (v: unknown) => {
  const r = validateRuleSet(v);
  return r.valid ? [] : r.issues.map((i) => `${i.path}: ${i.message}`);
};

describe('validateRuleSet', () => {
  it('accepts a full, valid rule set', () => {
    const set = {
      tag: 'my-tag',
      prefetch: [
        { urls: ['/a'], requires: ['anonymous-client-ip-when-cross-origin'], referrer_policy: 'no-referrer', relative_to: 'ruleset' },
        { where: { and: [{ href_matches: '/*', relative_to: 'document' }, { not: { selector_matches: '.x' } }] }, eagerness: 'conservative' },
        { source: 'document' },
        { where: { href_matches: [{ pathname: '/p/*', search: '' }, '/q'] }, expects_no_vary_search: 'params=("utm")' },
      ],
      prerender: [{ source: 'list', urls: ['/b'], target_hint: '_self', tag: 'pr' }, { where: { or: [{ selector_matches: ['a', 'b'] }] } }],
    };
    const r = validateRuleSet(set);
    expect(r.valid).toBe(true);
    if (r.valid) expect(r.value).toBe(set);
  });

  it('rejects non-objects', () => {
    expect(issues(null)).toEqual([': Rule set must be a JSON object']);
    expect(issues([])).toHaveLength(1);
  });

  it('reports unknown top-level keys, bad tag and non-array actions', () => {
    expect(issues({ foo: 1, tag: 5, prefetch: {} })).toEqual([
      'foo: Unknown top-level key "foo"',
      'tag: tag must be a string of printable ASCII',
      'prefetch: prefetch must be an array of rules',
    ]);
  });

  it('rejects invalid rule shapes', () => {
    expect(issues({ prefetch: [1] })).toEqual(['prefetch[0]: Rule must be an object']);
    expect(issues({ prefetch: [{ urls: [], where: {} }] })).toEqual(['prefetch[0]: Rule cannot have both "urls" and "where"']);
    expect(issues({ prefetch: [{ eagerness: 'eager' }] })[0]).toMatch(/needs "urls"/);
    expect(issues({ prefetch: [{ source: 'other' }] })).toEqual(['prefetch[0].source: source must be "list" or "document"']);
    expect(issues({ prefetch: [{ urls: ['/'], bogus: 1 }] })).toEqual(['prefetch[0].bogus: Unknown rule key "bogus"']);
  });

  it('checks list rules', () => {
    expect(issues({ prefetch: [{ source: 'list', urls: [1], where: {}, relative_to: 'x' }] })).toEqual([
      'prefetch[0].where: List rules cannot have "where"',
      'prefetch[0].urls: urls must be an array of strings',
      'prefetch[0].relative_to: relative_to must be "ruleset" or "document"',
    ]);
  });

  it('checks document rules', () => {
    expect(issues({ prefetch: [{ source: 'document', urls: [], relative_to: 'document' }] })).toEqual([
      'prefetch[0].urls: Document rules cannot have "urls"',
      'prefetch[0].relative_to: Document rules take relative_to inside href_matches',
    ]);
  });

  it('checks common fields', () => {
    expect(
      issues({ prefetch: [{ urls: ['/'], eagerness: 'now', referrer_policy: 'nope', tag: 'é', expects_no_vary_search: 1, requires: ['x'], target_hint: '_self' }] }),
    ).toEqual([
      'prefetch[0].eagerness: eagerness must be one of immediate, eager, moderate, conservative',
      'prefetch[0].referrer_policy: referrer_policy is not a valid referrer policy',
      'prefetch[0].tag: tag must be a string of printable ASCII',
      'prefetch[0].expects_no_vary_search: expects_no_vary_search must be a string (No-Vary-Search header value)',
      'prefetch[0].requires: requires must be an array of known requirements',
      'prefetch[0].target_hint: target_hint is only valid for prerender rules',
    ]);
    expect(issues({ prerender: [{ urls: ['/'], target_hint: '_top' }] })).toEqual(['prerender[0].target_hint: target_hint must be "_self" or "_blank"']);
    expect(issues({ prerender: [{ urls: ['/'], requires: 'x' }] })).toHaveLength(1);
  });

  it('checks where predicates', () => {
    const w = (where: unknown) => issues({ prefetch: [{ where }] });
    expect(w(1)).toEqual(['prefetch[0].where: where must be an object']);
    expect(w({})).toHaveLength(1);
    expect(w({ and: [], or: [] })[0]).toMatch(/exactly one/);
    expect(w({ foo: 1 })).toEqual(['prefetch[0].where.foo: Unknown predicate "foo"']);
    expect(w({ and: 1 })).toEqual(['prefetch[0].where.and: and must be an array of predicates']);
    expect(w({ or: [{ not: { selector_matches: '' } }] })).toEqual([
      'prefetch[0].where.or[0].not.selector_matches: selector_matches must be a selector string or array of strings',
    ]);
    expect(w({ selector_matches: '[[bad' })).toEqual(['prefetch[0].where.selector_matches: Invalid CSS selector "[[bad"']);
    expect(w({ href_matches: '/', relative_to: 'x', extra: 1 })).toEqual([
      'prefetch[0].where: Unexpected keys next to href_matches: extra',
      'prefetch[0].where.relative_to: relative_to must be "ruleset" or "document"',
    ]);
    expect(w({ href_matches: [1, { pathname: 2, nope: 'x' }] })).toEqual([
      'prefetch[0].where.href_matches[0]: href pattern must be a string or URL pattern object',
      'prefetch[0].where.href_matches[1].pathname: URL pattern components must be strings',
      'prefetch[0].where.href_matches[1].nope: Unknown URL pattern key "nope"',
    ]);
    expect(w({ href_matches: null })).toEqual(['prefetch[0].where.href_matches: href pattern must be a string or URL pattern object']);
  });

  it('assertValidRuleSet throws a descriptive error', () => {
    expect(() => assertValidRuleSet({ prefetch: [{ urls: ['/'] }] })).not.toThrow();
    try {
      assertValidRuleSet(5);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(SpeculationRulesError);
      expect((e as SpeculationRulesError).issues).toHaveLength(1);
      expect((e as Error).message).toContain('(root): Rule set must be a JSON object');
    }
  });
});
