import type { SpeculationRuleSet } from './types.js';

export interface ValidationIssue {
  /** JSON-pointer-like path, e.g. `prefetch[0].where.and[1]`. */
  path: string;
  message: string;
}

export type ValidationResult =
  | { valid: true; issues: []; value: SpeculationRuleSet }
  | { valid: false; issues: ValidationIssue[] };

const EAGERNESS = new Set(['immediate', 'eager', 'moderate', 'conservative']);
const REQUIRES = new Set(['anonymous-client-ip-when-cross-origin']);
const RELATIVE_TO = new Set(['ruleset', 'document']);
const TARGET_HINT = new Set(['_self', '_blank']);
const REFERRER_POLICY = new Set([
  '',
  'no-referrer',
  'no-referrer-when-downgrade',
  'origin',
  'origin-when-cross-origin',
  'same-origin',
  'strict-origin',
  'strict-origin-when-cross-origin',
  'unsafe-url',
]);
const URL_PATTERN_KEYS = new Set([
  'protocol', 'username', 'password', 'hostname', 'port', 'pathname', 'search', 'hash', 'baseURL',
]);
const RULE_KEYS = new Set([
  'source', 'urls', 'where', 'relative_to', 'eagerness', 'referrer_policy', 'tag',
  'expects_no_vary_search', 'requires', 'target_hint',
]);
const ACTIONS = ['prefetch', 'prerender'] as const;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** A tag must be a non-empty string of printable ASCII (spec: valid speculation rule tag). */
function isValidTag(v: unknown): boolean {
  return typeof v === 'string' && /^[\x20-\x7e]*$/.test(v);
}

/**
 * Validate an unknown value against the Speculation Rules syntax.
 * Unknown keys are reported as issues (browsers reject such rules).
 */
export function validateRuleSet(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  if (!isObject(input)) {
    add('', 'Rule set must be a JSON object');
    return { valid: false, issues };
  }
  for (const key of Object.keys(input)) {
    if (key !== 'tag' && !(ACTIONS as readonly string[]).includes(key)) add(key, `Unknown top-level key "${key}"`);
  }
  if ('tag' in input && !isValidTag(input.tag)) add('tag', 'tag must be a string of printable ASCII');

  for (const action of ACTIONS) {
    if (!(action in input)) continue;
    const rules = input[action];
    if (!Array.isArray(rules)) {
      add(action, `${action} must be an array of rules`);
      continue;
    }
    rules.forEach((rule, i) => validateRule(rule, `${action}[${i}]`, action, add));
  }

  return issues.length ? { valid: false, issues } : { valid: true, issues: [], value: input as SpeculationRuleSet };
}

function validateRule(
  rule: unknown,
  path: string,
  action: 'prefetch' | 'prerender',
  add: (p: string, m: string) => void,
): void {
  if (!isObject(rule)) return add(path, 'Rule must be an object');
  for (const key of Object.keys(rule)) if (!RULE_KEYS.has(key)) add(`${path}.${key}`, `Unknown rule key "${key}"`);

  let source = rule.source;
  if (source === undefined) {
    if ('urls' in rule && 'where' in rule) return add(path, 'Rule cannot have both "urls" and "where"');
    source = 'urls' in rule ? 'list' : 'where' in rule ? 'document' : undefined;
    if (source === undefined) return add(path, 'Rule needs "urls" (list rule) or "where"/source "document"');
  }
  if (source === 'list') {
    if ('where' in rule) add(`${path}.where`, 'List rules cannot have "where"');
    if (!Array.isArray(rule.urls) || !rule.urls.every((u) => typeof u === 'string')) {
      add(`${path}.urls`, 'urls must be an array of strings');
    }
    if ('relative_to' in rule && !RELATIVE_TO.has(rule.relative_to as string)) {
      add(`${path}.relative_to`, 'relative_to must be "ruleset" or "document"');
    }
  } else if (source === 'document') {
    if ('urls' in rule) add(`${path}.urls`, 'Document rules cannot have "urls"');
    if ('relative_to' in rule) add(`${path}.relative_to`, 'Document rules take relative_to inside href_matches');
    if ('where' in rule) validateWhere(rule.where, `${path}.where`, add);
  } else {
    add(`${path}.source`, 'source must be "list" or "document"');
  }

  if ('eagerness' in rule && !EAGERNESS.has(rule.eagerness as string)) {
    add(`${path}.eagerness`, 'eagerness must be one of immediate, eager, moderate, conservative');
  }
  if ('referrer_policy' in rule && !REFERRER_POLICY.has(rule.referrer_policy as string)) {
    add(`${path}.referrer_policy`, 'referrer_policy is not a valid referrer policy');
  }
  if ('tag' in rule && !isValidTag(rule.tag)) add(`${path}.tag`, 'tag must be a string of printable ASCII');
  if ('expects_no_vary_search' in rule && typeof rule.expects_no_vary_search !== 'string') {
    add(`${path}.expects_no_vary_search`, 'expects_no_vary_search must be a string (No-Vary-Search header value)');
  }
  if ('requires' in rule) {
    if (!Array.isArray(rule.requires) || !rule.requires.every((r) => REQUIRES.has(r as string))) {
      add(`${path}.requires`, 'requires must be an array of known requirements');
    }
  }
  if ('target_hint' in rule) {
    if (action !== 'prerender') add(`${path}.target_hint`, 'target_hint is only valid for prerender rules');
    else if (!TARGET_HINT.has(rule.target_hint as string)) add(`${path}.target_hint`, 'target_hint must be "_self" or "_blank"');
  }
}

function validateWhere(where: unknown, path: string, add: (p: string, m: string) => void): void {
  if (!isObject(where)) return add(path, 'where must be an object');
  const keys = Object.keys(where);
  if ('href_matches' in where) {
    const extra = keys.filter((k) => k !== 'href_matches' && k !== 'relative_to');
    if (extra.length) add(path, `Unexpected keys next to href_matches: ${extra.join(', ')}`);
    if ('relative_to' in where && !RELATIVE_TO.has(where.relative_to as string)) {
      add(`${path}.relative_to`, 'relative_to must be "ruleset" or "document"');
    }
    const patterns = Array.isArray(where.href_matches) ? where.href_matches : [where.href_matches];
    patterns.forEach((p, i) => {
      const pp = Array.isArray(where.href_matches) ? `${path}.href_matches[${i}]` : `${path}.href_matches`;
      if (typeof p === 'string') return;
      if (!isObject(p)) return add(pp, 'href pattern must be a string or URL pattern object');
      for (const [k, v] of Object.entries(p)) {
        if (!URL_PATTERN_KEYS.has(k)) add(`${pp}.${k}`, `Unknown URL pattern key "${k}"`);
        else if (typeof v !== 'string') add(`${pp}.${k}`, 'URL pattern components must be strings');
      }
    });
    return;
  }
  if (keys.length !== 1) return add(path, 'where predicate must have exactly one of href_matches, selector_matches, and, or, not');
  const [key] = keys as [string];
  const value = where[key];
  switch (key) {
    case 'selector_matches': {
      const list = Array.isArray(value) ? value : [value];
      if (!list.every((s) => typeof s === 'string' && s.length > 0)) {
        add(`${path}.selector_matches`, 'selector_matches must be a selector string or array of strings');
      } else if (typeof document !== 'undefined') {
        for (const s of list as string[]) {
          try {
            document.createDocumentFragment().querySelector(s);
          } catch {
            add(`${path}.selector_matches`, `Invalid CSS selector "${s}"`);
          }
        }
      }
      return;
    }
    case 'and':
    case 'or':
      if (!Array.isArray(value)) return add(`${path}.${key}`, `${key} must be an array of predicates`);
      value.forEach((c, i) => validateWhere(c, `${path}.${key}[${i}]`, add));
      return;
    case 'not':
      return validateWhere(value, `${path}.not`, add);
    default:
      add(`${path}.${key}`, `Unknown predicate "${key}"`);
  }
}

/** Throwing variant of {@link validateRuleSet}. */
export function assertValidRuleSet(input: unknown): asserts input is SpeculationRuleSet {
  const result = validateRuleSet(input);
  if (!result.valid) {
    throw new SpeculationRulesError(result.issues);
  }
}

export class SpeculationRulesError extends TypeError {
  readonly issues: ValidationIssue[];
  constructor(issues: ValidationIssue[]) {
    super(`Invalid speculation rules:\n${issues.map((i) => `  - ${i.path || '(root)'}: ${i.message}`).join('\n')}`);
    this.name = 'SpeculationRulesError';
    this.issues = issues;
  }
}
