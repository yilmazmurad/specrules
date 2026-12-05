/** How eagerly the browser should act on a speculation candidate. */
export type Eagerness = 'immediate' | 'eager' | 'moderate' | 'conservative';

/** Requirements a speculation must satisfy. */
export type Requirement = 'anonymous-client-ip-when-cross-origin';

/** Where relative URLs in a rule are resolved against. */
export type RelativeTo = 'ruleset' | 'document';

/** Referrer policies accepted by `referrer_policy`. */
export type ReferrerPolicyValue =
  | 'no-referrer'
  | 'no-referrer-when-downgrade'
  | 'origin'
  | 'origin-when-cross-origin'
  | 'same-origin'
  | 'strict-origin'
  | 'strict-origin-when-cross-origin'
  | 'unsafe-url';

/** Navigable target hint (prerender only). */
export type TargetHint = '_self' | '_blank';

/** A URL Pattern-like dictionary accepted by `href_matches`. */
export interface URLPatternDict {
  protocol?: string;
  username?: string;
  password?: string;
  hostname?: string;
  port?: string;
  pathname?: string;
  search?: string;
  hash?: string;
  baseURL?: string;
}

export type HrefPattern = string | URLPatternDict;

export interface HrefMatchesPredicate {
  href_matches: HrefPattern | HrefPattern[];
  relative_to?: RelativeTo;
}
export interface SelectorMatchesPredicate {
  selector_matches: string | string[];
}
export interface AndPredicate {
  and: WherePredicate[];
}
export interface OrPredicate {
  or: WherePredicate[];
}
export interface NotPredicate {
  not: WherePredicate;
}

/** Document rule `where` condition. */
export type WherePredicate =
  | HrefMatchesPredicate
  | SelectorMatchesPredicate
  | AndPredicate
  | OrPredicate
  | NotPredicate;

interface BaseRule {
  eagerness?: Eagerness;
  referrer_policy?: ReferrerPolicyValue;
  tag?: string;
  expects_no_vary_search?: string;
  requires?: Requirement[];
  target_hint?: TargetHint;
}

/** Rule with an explicit list of URLs. */
export interface ListRule extends BaseRule {
  source?: 'list';
  urls: string[];
  relative_to?: RelativeTo;
}

/** Rule matching links found in the document. */
export interface DocumentRule extends BaseRule {
  source?: 'document';
  where?: WherePredicate;
}

export type SpeculationRule = ListRule | DocumentRule;

/** A complete speculation rule set (the JSON inside `<script type="speculationrules">`). */
export interface SpeculationRuleSet {
  prefetch?: SpeculationRule[];
  prerender?: SpeculationRule[];
  tag?: string;
}

export type SpeculationAction = 'prefetch' | 'prerender';
