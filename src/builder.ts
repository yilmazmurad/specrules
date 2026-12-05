import type {
  AndPredicate,
  DocumentRule,
  HrefMatchesPredicate,
  HrefPattern,
  ListRule,
  NotPredicate,
  OrPredicate,
  RelativeTo,
  SelectorMatchesPredicate,
  SpeculationRule,
  SpeculationRuleSet,
  WherePredicate,
} from './types.js';

export type RuleOptions = Omit<ListRule, 'source' | 'urls'>;
export type DocumentRuleOptions = Omit<DocumentRule, 'source' | 'where'>;

/** Create a list rule for an explicit set of URLs. */
export function listRule(urls: string | readonly string[], options: RuleOptions = {}): ListRule {
  const list = typeof urls === 'string' ? [urls] : [...urls];
  return { source: 'list', urls: list, ...options };
}

/** Create a document rule; omit `where` to match every link in the document. */
export function documentRule(where?: WherePredicate, options: DocumentRuleOptions = {}): DocumentRule {
  const rule: DocumentRule = { source: 'document', ...options };
  if (where !== undefined) rule.where = where;
  return rule;
}

/** `href_matches` condition. */
export function hrefMatches(
  pattern: HrefPattern | readonly HrefPattern[],
  relativeTo?: RelativeTo,
): HrefMatchesPredicate {
  const p: HrefMatchesPredicate = {
    href_matches: Array.isArray(pattern) ? [...(pattern as HrefPattern[])] : (pattern as HrefPattern),
  };
  if (relativeTo !== undefined) p.relative_to = relativeTo;
  return p;
}

/** `selector_matches` condition. */
export function selectorMatches(selector: string | readonly string[]): SelectorMatchesPredicate {
  return { selector_matches: typeof selector === 'string' ? selector : [...selector] };
}

/** All conditions must match. */
export function and(...conditions: WherePredicate[]): AndPredicate {
  return { and: conditions };
}

/** Any condition must match. */
export function or(...conditions: WherePredicate[]): OrPredicate {
  return { or: conditions };
}

/** Negate a condition. */
export function not(condition: WherePredicate): NotPredicate {
  return { not: condition };
}

/** Fluent builder for a {@link SpeculationRuleSet}. */
export class SpeculationRulesBuilder {
  readonly #prefetch: SpeculationRule[] = [];
  readonly #prerender: SpeculationRule[] = [];
  #tag: string | undefined;

  prefetch(...rules: SpeculationRule[]): this {
    this.#prefetch.push(...rules);
    return this;
  }

  prerender(...rules: SpeculationRule[]): this {
    this.#prerender.push(...rules);
    return this;
  }

  /** Rule-set level tag applied to every rule without its own tag. */
  tag(tag: string): this {
    this.#tag = tag;
    return this;
  }

  build(): SpeculationRuleSet {
    const set: SpeculationRuleSet = {};
    if (this.#tag !== undefined) set.tag = this.#tag;
    if (this.#prefetch.length) set.prefetch = this.#prefetch.map(cloneRule);
    if (this.#prerender.length) set.prerender = this.#prerender.map(cloneRule);
    return set;
  }
}

function cloneRule(rule: SpeculationRule): SpeculationRule {
  return structuredClone(rule);
}

/** Start a fluent rule-set builder. */
export function speculationRules(): SpeculationRulesBuilder {
  return new SpeculationRulesBuilder();
}

/** Merge several rule sets into one (rule-set level tags must not conflict). */
export function mergeRuleSets(...sets: SpeculationRuleSet[]): SpeculationRuleSet {
  const out: SpeculationRuleSet = {};
  for (const set of sets) {
    if (set.tag !== undefined) {
      if (out.tag !== undefined && out.tag !== set.tag) {
        throw new TypeError(`Cannot merge rule sets with different tags: "${out.tag}" and "${set.tag}"`);
      }
      out.tag = set.tag;
    }
    if (set.prefetch?.length) (out.prefetch ??= []).push(...set.prefetch.map(cloneRule));
    if (set.prerender?.length) (out.prerender ??= []).push(...set.prerender.map(cloneRule));
  }
  return out;
}
