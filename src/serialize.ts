import type { SpeculationRuleSet } from './types.js';

/** MIME type for external rule set files referenced by the Speculation-Rules header. */
export const SPECULATION_RULES_MIME = 'application/speculationrules+json';

/**
 * Serialize a rule set to JSON that is safe to embed inside an inline
 * `<script>` element (escapes `<`, `>`, `&`, U+2028 and U+2029).
 */
export function serializeRuleSet(rules: SpeculationRuleSet, space?: number): string {
  return JSON.stringify(rules, null, space)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Render a full `<script type="speculationrules">` tag for server-side HTML. */
export function renderScriptTag(rules: SpeculationRuleSet, options: { nonce?: string } = {}): string {
  const nonce = options.nonce ? ` nonce="${escapeAttr(options.nonce)}"` : '';
  return `<script type="speculationrules"${nonce}>${serializeRuleSet(rules)}</script>`;
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * Build a `Speculation-Rules` response header value (an RFC 8941 list of
 * strings) pointing at one or more external rule set URLs.
 */
export function speculationRulesHeader(urls: string | readonly string[]): string {
  const list = typeof urls === 'string' ? [urls] : urls;
  if (list.length === 0) throw new TypeError('At least one rule set URL is required');
  return list
    .map((u) => {
      if (!/^[\x20-\x7e]*$/.test(u)) throw new TypeError(`URL must be printable ASCII: ${u}`);
      return `"${u.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    })
    .join(', ');
}

/** Parse a `Speculation-Rules` header value back into URLs. */
export function parseSpeculationRulesHeader(value: string): string[] {
  const out: string[] = [];
  let i = 0;
  const skipWs = () => {
    while (value[i] === ' ' || value[i] === '\t') i++;
  };
  skipWs();
  if (i >= value.length) return out;
  for (;;) {
    if (value[i] !== '"') throw new SyntaxError(`Expected string at position ${i}`);
    i++;
    let s = '';
    for (;;) {
      const c = value[i];
      if (c === undefined) throw new SyntaxError('Unterminated string');
      i++;
      if (c === '\\') {
        const n = value[i++];
        if (n !== '"' && n !== '\\') throw new SyntaxError('Invalid escape');
        s += n;
      } else if (c === '"') break;
      else s += c;
    }
    out.push(s);
    // ignore parameters
    while (i < value.length && value[i] !== ',') i++;
    if (i >= value.length) return out;
    i++;
    skipWs();
  }
}

/** Headers for serving an external rule set file. */
export function ruleSetResponseHeaders(): Record<string, string> {
  return { 'Content-Type': SPECULATION_RULES_MIME };
}
