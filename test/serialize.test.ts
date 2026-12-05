import { describe, expect, it } from 'vitest';
import {
  listRule, parseSpeculationRulesHeader, renderScriptTag, ruleSetResponseHeaders, serializeRuleSet, speculationRulesHeader, SPECULATION_RULES_MIME,
} from '../src/index.js';

describe('serialize', () => {
  it('escapes HTML-sensitive characters', () => {
    const json = serializeRuleSet({ prefetch: [listRule('/</script><b>&\u2028\u2029')] });
    expect(json).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(json)).toEqual({ prefetch: [listRule('/</script><b>&\u2028\u2029')] });
  });

  it('supports indentation', () => {
    expect(serializeRuleSet({ tag: 'a' }, 2)).toBe('{\n  "tag": "a"\n}');
  });

  it('renders a script tag', () => {
    expect(renderScriptTag({ tag: 'x' })).toBe('<script type="speculationrules">{"tag":"x"}</script>');
    expect(renderScriptTag({}, { nonce: 'a"b&<' })).toBe('<script type="speculationrules" nonce="a&quot;b&amp;&lt;">{}</script>');
  });

  it('builds Speculation-Rules header', () => {
    expect(speculationRulesHeader('/rules.json')).toBe('"/rules.json"');
    expect(speculationRulesHeader(['/a.json', '/b "q" \\.json'])).toBe('"/a.json", "/b \\"q\\" \\\\.json"');
    expect(() => speculationRulesHeader([])).toThrow(TypeError);
    expect(() => speculationRulesHeader('/é')).toThrow(TypeError);
  });

  it('parses Speculation-Rules header', () => {
    expect(parseSpeculationRulesHeader('')).toEqual([]);
    expect(parseSpeculationRulesHeader('"/a.json",  "/b \\"q\\" \\\\.json";x=1')).toEqual(['/a.json', '/b "q" \\.json']);
    const roundtrip = ['/x', '/y?z=1'];
    expect(parseSpeculationRulesHeader(speculationRulesHeader(roundtrip))).toEqual(roundtrip);
    expect(() => parseSpeculationRulesHeader('abc')).toThrow(SyntaxError);
    expect(() => parseSpeculationRulesHeader('"abc')).toThrow(/Unterminated/);
    expect(() => parseSpeculationRulesHeader('"a\\n"')).toThrow(/escape/);
  });

  it('exposes MIME helpers', () => {
    expect(SPECULATION_RULES_MIME).toBe('application/speculationrules+json');
    expect(ruleSetResponseHeaders()).toEqual({ 'Content-Type': SPECULATION_RULES_MIME });
  });
});
