// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import {
  injectSpeculationRules, isPrerendering, isSpeculationRulesSupported, listRule, onPrerenderingChange, wasPrerendered, whenActivated,
} from '../src/index.js';
import { SpeculationRules, SpeculationRulesScript, usePrerenderState } from '../src/react.js';

describe('SSR safety (no DOM)', () => {
  it('core helpers are no-ops on the server', async () => {
    expect(isSpeculationRulesSupported()).toBe(false);
    expect(isPrerendering()).toBe(false);
    expect(wasPrerendered()).toBe(typeof performance !== 'undefined' ? false : false);
    onPrerenderingChange(() => {})();
    await whenActivated();
    const h = injectSpeculationRules({ prefetch: [listRule('/')] }, { force: true });
    expect(h.element).toBeNull();
    h.update({});
    h.remove();
  });

  it('renders components to string', () => {
    const rules = { prefetch: [listRule('/a</script>')] };
    const html = renderToString(createElement('div', null, createElement(SpeculationRulesScript, { rules, nonce: 'n' }), createElement(SpeculationRules, { rules })));
    expect(html).toContain('<script type="speculationrules" nonce="n">');
    expect(html).toContain('\\u003c/script\\u003e');
    expect(html).not.toContain('/a</script>');
  });

  it('usePrerenderState uses the server snapshot', () => {
    function Probe() {
      const s = usePrerenderState();
      return createElement('span', null, JSON.stringify(s));
    }
    expect(renderToString(createElement(Probe))).toContain('{&quot;prerendering&quot;:false,&quot;activated&quot;:false}');
  });
});
