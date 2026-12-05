import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StrictMode, useState } from 'react';
import { documentRule, hrefMatches, listRule } from '../src/index.js';
import { __resetPrerenderCache, SpeculationRules, SpeculationRulesScript, usePrerenderState, useSpeculationRules, useWhenActivated } from '../src/react.js';
import type { SpeculationRuleSet } from '../src/index.js';
import { activate, mockSupport, setPrerendering } from './setup.js';

const headScripts = () => document.head.querySelectorAll('script[type="speculationrules"]');
let restore: () => void;

beforeEach(() => {
  restore = mockSupport(true);
  __resetPrerenderCache();
});
afterEach(() => {
  cleanup();
  restore();
  setPrerendering(undefined);
});

describe('<SpeculationRules>', () => {
  it('injects into head while mounted and removes on unmount', () => {
    const rules = { prefetch: [documentRule(hrefMatches('/*'), { eagerness: 'moderate' })] };
    const { container, unmount } = render(
      <StrictMode>
        <SpeculationRules rules={rules} nonce="n" />
      </StrictMode>,
    );
    expect(container.innerHTML).toBe('');
    expect(headScripts()).toHaveLength(1);
    expect(JSON.parse(headScripts()[0]!.textContent)).toEqual(rules);
    expect((headScripts()[0] as HTMLScriptElement).nonce).toBe('n');
    unmount();
    expect(headScripts()).toHaveLength(0);
  });

  it('does not re-insert for equal rules, re-inserts on change, respects enabled', () => {
    let setRules!: (r: SpeculationRuleSet) => void;
    let setEnabled!: (e: boolean) => void;
    function App() {
      const [rules, s] = useState<SpeculationRuleSet>({ prefetch: [listRule('/a')] });
      const [enabled, e] = useState(true);
      setRules = s;
      setEnabled = e;
      return <SpeculationRules rules={rules} enabled={enabled} />;
    }
    render(<App />);
    const first = headScripts()[0];
    act(() => setRules({ prefetch: [listRule('/a')] }));
    expect(headScripts()[0]).toBe(first);
    act(() => setRules({ prefetch: [listRule('/b')] }));
    expect(headScripts()).toHaveLength(1);
    expect(headScripts()[0]).not.toBe(first);
    act(() => setEnabled(false));
    expect(headScripts()).toHaveLength(0);
    act(() => setEnabled(true));
    expect(headScripts()).toHaveLength(1);
  });

  it('passes validate/force/id options', () => {
    restore();
    restore = mockSupport(false);
    render(<SpeculationRules rules={{ prefetch: [{ urls: 'bad' } as never] }} validate={false} force id="x" />);
    expect(document.getElementById('x')).not.toBeNull();
  });
});

describe('useSpeculationRules', () => {
  it('accepts null rules', () => {
    function C() {
      useSpeculationRules(null);
      return null;
    }
    render(<C />);
    expect(headScripts()).toHaveLength(0);
  });
});

describe('<SpeculationRulesScript>', () => {
  it('renders an inline script element', () => {
    const { container } = render(<SpeculationRulesScript rules={{ tag: 't' }} />);
    const s = container.querySelector('script')!;
    expect(s.type).toBe('speculationrules');
    expect(s.textContent).toBe('{"tag":"t"}');
  });
});

describe('usePrerenderState / useWhenActivated', () => {
  it('tracks prerendering → activated', () => {
    setPrerendering(true);
    const states: string[] = [];
    const effect = vi.fn();
    function Probe() {
      const s = usePrerenderState();
      states.push(`${s.prerendering}/${s.activated}`);
      useWhenActivated(effect);
      return null;
    }
    render(<Probe />);
    expect(states.at(-1)).toBe('true/false');
    expect(effect).not.toHaveBeenCalled();
    act(() => activate());
    expect(states.at(-1)).toBe('false/true');
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it('reports a normal load', () => {
    const effect = vi.fn();
    let state = '';
    function Probe() {
      const s = usePrerenderState();
      state = `${s.prerendering}/${s.activated}`;
      useWhenActivated(effect);
      return null;
    }
    render(<Probe />);
    expect(state).toBe('false/false');
    expect(effect).toHaveBeenCalledTimes(1);
  });
});
