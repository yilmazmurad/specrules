import { describe, expect, it } from 'vitest';
import {
  and, documentRule, hrefMatches, listRule, mergeRuleSets, not, or, selectorMatches, speculationRules, validateRuleSet,
} from '../src/index.js';

describe('builder', () => {
  it('creates list rules', () => {
    expect(listRule('/a')).toEqual({ source: 'list', urls: ['/a'] });
    expect(listRule(['/a', '/b'], { eagerness: 'eager', tag: 't', relative_to: 'document' })).toEqual({
      source: 'list', urls: ['/a', '/b'], eagerness: 'eager', tag: 't', relative_to: 'document',
    });
  });

  it('copies url arrays', () => {
    const urls = ['/a'];
    const r = listRule(urls);
    urls.push('/b');
    expect(r.urls).toEqual(['/a']);
  });

  it('creates document rules with and without where', () => {
    expect(documentRule()).toEqual({ source: 'document' });
    expect(documentRule(hrefMatches('/*'), { eagerness: 'moderate' })).toEqual({
      source: 'document', where: { href_matches: '/*' }, eagerness: 'moderate',
    });
  });

  it('composes where predicates', () => {
    const where = and(hrefMatches(['/*', { pathname: '/x/*' }], 'document'), not(or(selectorMatches('.no'), selectorMatches(['a[rel~=nofollow]']))));
    expect(where).toEqual({
      and: [
        { href_matches: ['/*', { pathname: '/x/*' }], relative_to: 'document' },
        { not: { or: [{ selector_matches: '.no' }, { selector_matches: ['a[rel~=nofollow]'] }] } },
      ],
    });
  });

  it('fluent builder produces valid rule sets', () => {
    const set = speculationRules()
      .tag('site')
      .prefetch(documentRule(hrefMatches('/*'), { eagerness: 'moderate' }))
      .prerender(listRule(['/next'], { eagerness: 'immediate', target_hint: '_blank' }))
      .build();
    expect(set).toEqual({
      tag: 'site',
      prefetch: [{ source: 'document', where: { href_matches: '/*' }, eagerness: 'moderate' }],
      prerender: [{ source: 'list', urls: ['/next'], eagerness: 'immediate', target_hint: '_blank' }],
    });
    expect(validateRuleSet(set).valid).toBe(true);
  });

  it('empty builder yields empty set', () => {
    expect(speculationRules().build()).toEqual({});
  });

  it('build returns independent copies', () => {
    const b = speculationRules().prefetch(listRule('/a'));
    const s1 = b.build();
    (s1.prefetch![0] as { urls: string[] }).urls.push('/z');
    expect(b.build().prefetch![0]).toEqual({ source: 'list', urls: ['/a'] });
  });

  it('merges rule sets', () => {
    const merged = mergeRuleSets({ tag: 'a', prefetch: [listRule('/1')] }, { prerender: [listRule('/2')] }, { tag: 'a', prefetch: [listRule('/3')] });
    expect(merged).toEqual({ tag: 'a', prefetch: [listRule('/1'), listRule('/3')], prerender: [listRule('/2')] });
    expect(mergeRuleSets()).toEqual({});
  });

  it('refuses to merge conflicting tags', () => {
    expect(() => mergeRuleSets({ tag: 'a' }, { tag: 'b' })).toThrow(/different tags/);
  });
});
