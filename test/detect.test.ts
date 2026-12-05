import { afterEach, describe, expect, it, vi } from 'vitest';
import { isPrerendering, isSpeculationRulesSupported, onPrerenderingChange, runWhenActivated, wasPrerendered, whenActivated } from '../src/index.js';
import { activate, mockSupport, setPrerendering } from './setup.js';

afterEach(() => {
  setPrerendering(undefined);
  vi.restoreAllMocks();
});

describe('feature detection', () => {
  it('uses HTMLScriptElement.supports', () => {
    let restore = mockSupport(true);
    expect(isSpeculationRulesSupported()).toBe(true);
    restore();
    restore = mockSupport(false);
    expect(isSpeculationRulesSupported()).toBe(false);
    restore();
    restore = mockSupport(undefined);
    expect(isSpeculationRulesSupported()).toBe(false);
    restore();
  });

  it('returns false without HTMLScriptElement', () => {
    vi.stubGlobal('HTMLScriptElement', undefined);
    expect(isSpeculationRulesSupported()).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('prerender helpers', () => {
  it('isPrerendering reads document.prerendering', () => {
    expect(isPrerendering()).toBe(false);
    setPrerendering(true);
    expect(isPrerendering()).toBe(true);
    expect(isPrerendering(document)).toBe(true);
  });

  it('whenActivated resolves immediately when not prerendering', async () => {
    await expect(whenActivated()).resolves.toBeUndefined();
  });

  it('whenActivated waits for prerenderingchange', async () => {
    setPrerendering(true);
    let done = false;
    const p = whenActivated().then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    activate();
    await p;
    expect(done).toBe(true);
  });

  it('runWhenActivated runs now or later and can be cancelled', () => {
    const fn = vi.fn();
    runWhenActivated(fn);
    expect(fn).toHaveBeenCalledTimes(1);
    setPrerendering(true);
    const later = vi.fn();
    runWhenActivated(later);
    const cancelled = vi.fn();
    const cancel = runWhenActivated(cancelled);
    cancel();
    activate();
    expect(later).toHaveBeenCalledTimes(1);
    expect(cancelled).not.toHaveBeenCalled();
    document.dispatchEvent(new Event('prerenderingchange'));
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('onPrerenderingChange subscribes and unsubscribes', () => {
    const cb = vi.fn();
    const off = onPrerenderingChange(cb);
    document.dispatchEvent(new Event('prerenderingchange'));
    off();
    document.dispatchEvent(new Event('prerenderingchange'));
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('wasPrerendered checks activationStart', () => {
    const spy = vi.spyOn(performance, 'getEntriesByType');
    spy.mockReturnValue([{ activationStart: 12 } as unknown as PerformanceEntry]);
    expect(wasPrerendered()).toBe(true);
    spy.mockReturnValue([{ activationStart: 0 } as unknown as PerformanceEntry]);
    expect(wasPrerendered()).toBe(false);
    spy.mockReturnValue([]);
    expect(wasPrerendered()).toBe(false);
  });
});
