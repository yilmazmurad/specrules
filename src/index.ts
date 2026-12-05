export type * from './types.js';
export {
  listRule,
  documentRule,
  hrefMatches,
  selectorMatches,
  and,
  or,
  not,
  speculationRules,
  mergeRuleSets,
  SpeculationRulesBuilder,
} from './builder.js';
export type { RuleOptions, DocumentRuleOptions } from './builder.js';
export { validateRuleSet, assertValidRuleSet, SpeculationRulesError } from './validate.js';
export type { ValidationIssue, ValidationResult } from './validate.js';
export {
  serializeRuleSet,
  renderScriptTag,
  speculationRulesHeader,
  parseSpeculationRulesHeader,
  ruleSetResponseHeaders,
  SPECULATION_RULES_MIME,
} from './serialize.js';
export {
  isSpeculationRulesSupported,
  isPrerendering,
  wasPrerendered,
  onPrerenderingChange,
  whenActivated,
  runWhenActivated,
} from './detect.js';
export { injectSpeculationRules, removeAllSpeculationRules } from './dom.js';
export type { InjectOptions, SpeculationRulesHandle } from './dom.js';
