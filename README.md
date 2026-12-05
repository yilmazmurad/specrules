English | [Türkçe](README.tr.md)

# specrules

[![CI](https://github.com/yilmazmurad/specrules/actions/workflows/ci.yml/badge.svg)](https://github.com/yilmazmurad/specrules/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

Zero-dependency, fully typed toolkit for the **[Speculation Rules API](https://developer.mozilla.org/docs/Web/API/Speculation_Rules_API)** — prefetch and prerender the next page — with first-class **React 19** bindings.

- **Typed rule builder** – list rules, document rules, `where` conditions (`href_matches`, `selector_matches`, `and`, `or`, `not`), `eagerness`, `referrer_policy`, `tag`, `expects_no_vary_search`, `requires`, `target_hint`.
- **Validation** – checks rule sets against the spec syntax with precise paths (`prefetch[0].where.and[1]…`) before the browser silently ignores them.
- **Feature detection** – `HTMLScriptElement.supports('speculationrules')`.
- **Safe DOM injection** – insert, update (re-insert, as browsers read a script only once) and remove `<script type="speculationrules">`, CSP nonce support.
- **Server helpers** – XSS-safe JSON serializer, `<script>` tag renderer, `Speculation-Rules` header builder/parser, `application/speculationrules+json` MIME.
- **Prerender lifecycle** – `isPrerendering`, `wasPrerendered`, `whenActivated`, `runWhenActivated`, `onPrerenderingChange` (defer analytics until the page is really shown).
- **React 19** – `<SpeculationRules>`, `<SpeculationRulesScript>` (SSR/RSC), `useSpeculationRules`, `usePrerenderState`, `useWhenActivated`.
- **SSR-safe** – every API is a no-op without a DOM. ESM only, strict TypeScript, `sideEffects: false`.

## Install

Not published to npm — install directly from GitHub (the `prepare` script builds it):

```bash
npm install github:yilmazmurad/specrules
```

React is an optional peer dependency (`>=19`), only needed for `specrules/react`.

## Usage

### Build and inject rules

```ts
import {
  speculationRules, documentRule, listRule, and, not, hrefMatches, selectorMatches,
  injectSpeculationRules, isSpeculationRulesSupported,
} from 'specrules';

const rules = speculationRules()
  .prefetch(
    documentRule(
      and(hrefMatches('/*'), not(hrefMatches('/logout')), not(selectorMatches('.no-prefetch'))),
      { eagerness: 'moderate' },
    ),
  )
  .prerender(listRule(['/checkout'], { eagerness: 'eager', tag: 'checkout' }))
  .build();

if (isSpeculationRulesSupported()) {
  const handle = injectSpeculationRules(rules, { nonce: window.cspNonce });
  // later
  handle.update({ prefetch: [listRule('/next-page')] });
  handle.remove();
}
```

### Validate untrusted / hand-written JSON

```ts
import { validateRuleSet, assertValidRuleSet } from 'specrules';

const result = validateRuleSet(JSON.parse(text));
if (!result.valid) console.table(result.issues); // [{ path: 'prefetch[0].eagerness', message: '…' }]

assertValidRuleSet(value); // throws SpeculationRulesError with .issues
```

### Server side

```ts
import { renderScriptTag, speculationRulesHeader, serializeRuleSet, SPECULATION_RULES_MIME } from 'specrules';

// Inline in HTML (JSON is escaped, `</script>` cannot break out)
html += renderScriptTag(rules, { nonce });

// Or as an external rule set referenced by a header
res.setHeader('Speculation-Rules', speculationRulesHeader('/speculation-rules.json'));
// GET /speculation-rules.json
res.setHeader('Content-Type', SPECULATION_RULES_MIME);
res.end(serializeRuleSet(rules));
```

### Prerender lifecycle

```ts
import { whenActivated, wasPrerendered } from 'specrules';

await whenActivated(); // resolves immediately, or when a prerendered page is shown
analytics.pageView({ prerendered: wasPrerendered() });
```

### React 19

```tsx
import { SpeculationRules, SpeculationRulesScript, usePrerenderState, useWhenActivated } from 'specrules/react';
import { documentRule, hrefMatches } from 'specrules';

const rules = { prefetch: [documentRule(hrefMatches('/products/*'), { eagerness: 'moderate' })] };

// Client: injects into <head> while mounted, removes on unmount
<SpeculationRules rules={rules} enabled={!saveData} />

// Server (SSR / React Server Components): renders an inline, escaped script
<SpeculationRulesScript rules={rules} nonce={nonce} />

function Analytics() {
  const { prerendering, activated } = usePrerenderState();
  useWhenActivated(() => track('page_view'));
  return prerendering ? null : <Banner />;
}
```

## API

| Export | Description |
| --- | --- |
| `listRule(urls, options?)` | List rule (`source: "list"`). Options: `eagerness`, `referrer_policy`, `tag`, `expects_no_vary_search`, `requires`, `relative_to`, `target_hint`. |
| `documentRule(where?, options?)` | Document rule (`source: "document"`); without `where` matches every link. |
| `hrefMatches(pattern \| patterns, relativeTo?)` | `href_matches` with URL pattern strings or objects. |
| `selectorMatches(selector \| selectors)` | `selector_matches`. |
| `and(...)`, `or(...)`, `not(c)` | Combine conditions. |
| `speculationRules()` | Fluent builder: `.prefetch()`, `.prerender()`, `.tag()`, `.build()`. |
| `mergeRuleSets(...sets)` | Merge rule sets (throws on conflicting top-level tags). |
| `validateRuleSet(value)` | `{ valid, issues }` – spec syntax validation. |
| `assertValidRuleSet(value)` | Throws `SpeculationRulesError`. |
| `isSpeculationRulesSupported()` | Feature detection. |
| `injectSpeculationRules(rules, opts?)` | Returns `{ element, update, remove }`. Options: `nonce`, `id`, `document`, `parent`, `validate` (default `true`), `force`. |
| `removeAllSpeculationRules(root?)` | Removes all speculation rule scripts, returns count. |
| `serializeRuleSet(rules, space?)` | Script-safe JSON. |
| `renderScriptTag(rules, { nonce? })` | HTML string for SSR. |
| `speculationRulesHeader(urls)` / `parseSpeculationRulesHeader(value)` | `Speculation-Rules` header (RFC 8941 list of strings). |
| `SPECULATION_RULES_MIME`, `ruleSetResponseHeaders()` | `application/speculationrules+json`. |
| `isPrerendering()`, `wasPrerendered()`, `onPrerenderingChange(cb)`, `whenActivated()`, `runWhenActivated(fn)` | Prerender lifecycle. |
| `specrules/react`: `SpeculationRules`, `SpeculationRulesScript`, `useSpeculationRules(rules, opts)`, `usePrerenderState()`, `useWhenActivated(fn)` | React 19 bindings. |

## Browser support

- Speculation Rules are supported in Chromium-based browsers (Chrome/Edge 109+ for `prerender`/`prefetch` list rules, 121+ for document rules and `eagerness`; `tag`, `target_hint`, `expects_no_vary_search` in newer releases). Safari and Firefox are experimenting; unsupported browsers simply ignore the rules.
- `injectSpeculationRules` is a no-op where unsupported (use `force: true` to insert anyway). Everything is safe in Node/SSR.
- Prerendered pages should defer side effects (analytics, ads) until activation — use `whenActivated` / `useWhenActivated`.
- Respect user preferences: consider disabling speculation for `navigator.connection?.saveData`.

## Development

```bash
npm install
npm run lint        # ESLint (typescript-eslint strict + react-hooks)
npm run typecheck   # tsc --noEmit
npm test            # Vitest (jsdom + node SSR tests)
npm run test:coverage
npm run build       # tsc → dist/
```

## License

[MIT](LICENSE) © Murat Yılmaz
