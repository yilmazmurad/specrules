import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SpeculationRuleSet } from './types.js';
import { injectSpeculationRules, type InjectOptions, type SpeculationRulesHandle } from './dom.js';
import { serializeRuleSet } from './serialize.js';
import { isPrerendering, onPrerenderingChange, wasPrerendered, runWhenActivated } from './detect.js';

export type UseSpeculationRulesOptions = Omit<InjectOptions, 'document' | 'parent'> & {
  /** Set to `false` to temporarily remove the rules. */
  enabled?: boolean;
};

/**
 * Inject speculation rules while the component is mounted. The rules are
 * compared by their serialized JSON, so passing a new object with the same
 * content does not re-insert the script.
 */
export function useSpeculationRules(rules: SpeculationRuleSet | null | undefined, options: UseSpeculationRulesOptions = {}): void {
  const { enabled = true, nonce, validate, force, id } = options;
  const handle = useRef<SpeculationRulesHandle | null>(null);
  const json = rules && enabled ? serializeRuleSet(rules) : null;

  useEffect(() => {
    if (json === null) return;
    const opts: InjectOptions = {};
    if (nonce !== undefined) opts.nonce = nonce;
    if (validate !== undefined) opts.validate = validate;
    if (force !== undefined) opts.force = force;
    if (id !== undefined) opts.id = id;
    const h = injectSpeculationRules(JSON.parse(json) as SpeculationRuleSet, opts);
    handle.current = h;
    return () => {
      h.remove();
      handle.current = null;
    };
  }, [json, nonce, validate, force, id]);
}

export interface SpeculationRulesProps extends UseSpeculationRulesOptions {
  rules: SpeculationRuleSet;
}

/** Client component that injects rules into `<head>` while mounted. Renders nothing. */
export function SpeculationRules({ rules, ...options }: SpeculationRulesProps): null {
  useSpeculationRules(rules, options);
  return null;
}

export interface SpeculationRulesScriptProps {
  rules: SpeculationRuleSet;
  nonce?: string;
}

/**
 * Renders an inline `<script type="speculationrules">` for server rendering
 * (React Server Components / `renderToString`). The JSON is escaped.
 */
export function SpeculationRulesScript({ rules, nonce }: SpeculationRulesScriptProps) {
  return (
    <script
      type="speculationrules"
      nonce={nonce}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: serializeRuleSet(rules) }}
    />
  );
}

export interface PrerenderState {
  /** The page is currently being prerendered. */
  prerendering: boolean;
  /** The page was prerendered and is now activated. */
  activated: boolean;
}

const SERVER_STATE: PrerenderState = { prerendering: false, activated: false };
let cached: PrerenderState = SERVER_STATE;

function getSnapshot(): PrerenderState {
  const prerendering = isPrerendering();
  const activated = !prerendering && (wasPrerendered() || cached.prerendering || cached.activated);
  if (cached.prerendering !== prerendering || cached.activated !== activated) {
    cached = { prerendering, activated };
  }
  return cached;
}

/** Reactive prerender state (SSR-safe; server snapshot is not prerendering). */
export function usePrerenderState(): PrerenderState {
  return useSyncExternalStore(onPrerenderingChange, getSnapshot, () => SERVER_STATE);
}

/** Run an effect only once the page is activated (e.g. analytics page views). */
export function useWhenActivated(effect: () => void): void {
  const ref = useRef(effect);
  useEffect(() => {
    ref.current = effect;
  });
  useEffect(() => runWhenActivated(() => ref.current()), []);
}

/** @internal test helper */
export function __resetPrerenderCache(): void {
  cached = SERVER_STATE;
}
