[English](README.md) | Türkçe

# specrules

[![CI](https://github.com/yilmazmurad/specrules/actions/workflows/ci.yml/badge.svg)](https://github.com/yilmazmurad/specrules/actions/workflows/ci.yml)
![Lisans: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

**[Speculation Rules API](https://developer.mozilla.org/docs/Web/API/Speculation_Rules_API)** (bir sonraki sayfayı önceden getirme/prefetch ve önceden işleme/prerender) için bağımlılıksız, tamamen tipli bir araç seti — birinci sınıf **React 19** desteğiyle.

- **Tipli kural oluşturucu** – liste kuralları, doküman kuralları, `where` koşulları (`href_matches`, `selector_matches`, `and`, `or`, `not`), `eagerness`, `referrer_policy`, `tag`, `expects_no_vary_search`, `requires`, `target_hint`.
- **Doğrulama** – kural setlerini spesifikasyon sözdizimine göre kesin yollarla (`prefetch[0].where.and[1]…`) denetler; tarayıcı sessizce yok saymadan önce hatayı görürsünüz.
- **Özellik algılama** – `HTMLScriptElement.supports('speculationrules')`.
- **Güvenli DOM ekleme** – `<script type="speculationrules">` ekleme, güncelleme (tarayıcı bir script'i yalnızca bir kez okuduğu için yeniden ekler) ve kaldırma; CSP nonce desteği.
- **Sunucu yardımcıları** – XSS'e karşı güvenli JSON serileştirici, `<script>` etiketi üretici, `Speculation-Rules` başlığı oluşturucu/ayrıştırıcı, `application/speculationrules+json` MIME türü.
- **Prerender yaşam döngüsü** – `isPrerendering`, `wasPrerendered`, `whenActivated`, `runWhenActivated`, `onPrerenderingChange` (analitiği sayfa gerçekten gösterilene kadar erteleyin).
- **React 19** – `<SpeculationRules>`, `<SpeculationRulesScript>` (SSR/RSC), `useSpeculationRules`, `usePrerenderState`, `useWhenActivated`.
- **SSR uyumlu** – DOM yoksa tüm API'ler etkisizdir. Yalnızca ESM, strict TypeScript, `sideEffects: false`.

## Kurulum

npm'de yayınlanmamıştır — doğrudan GitHub'dan kurun (`prepare` betiği paketi derler):

```bash
npm install github:yilmazmurad/specrules
```

React isteğe bağlı bir peer bağımlılığıdır (`>=19`), yalnızca `specrules/react` için gerekir.

## Kullanım

### Kural oluşturma ve ekleme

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
  // daha sonra
  handle.update({ prefetch: [listRule('/next-page')] });
  handle.remove();
}
```

### Güvenilmeyen / elle yazılmış JSON'u doğrulama

```ts
import { validateRuleSet, assertValidRuleSet } from 'specrules';

const result = validateRuleSet(JSON.parse(text));
if (!result.valid) console.table(result.issues); // [{ path: 'prefetch[0].eagerness', message: '…' }]

assertValidRuleSet(value); // .issues içeren SpeculationRulesError fırlatır
```

### Sunucu tarafı

```ts
import { renderScriptTag, speculationRulesHeader, serializeRuleSet, SPECULATION_RULES_MIME } from 'specrules';

// HTML içine gömülü (JSON kaçışlanır, `</script>` dışarı taşamaz)
html += renderScriptTag(rules, { nonce });

// Ya da başlıkla referans verilen harici kural seti
res.setHeader('Speculation-Rules', speculationRulesHeader('/speculation-rules.json'));
// GET /speculation-rules.json
res.setHeader('Content-Type', SPECULATION_RULES_MIME);
res.end(serializeRuleSet(rules));
```

### Prerender yaşam döngüsü

```ts
import { whenActivated, wasPrerendered } from 'specrules';

await whenActivated(); // hemen ya da önceden işlenen sayfa gösterildiğinde çözülür
analytics.pageView({ prerendered: wasPrerendered() });
```

### React 19

```tsx
import { SpeculationRules, SpeculationRulesScript, usePrerenderState, useWhenActivated } from 'specrules/react';
import { documentRule, hrefMatches } from 'specrules';

const rules = { prefetch: [documentRule(hrefMatches('/products/*'), { eagerness: 'moderate' })] };

// İstemci: bağlıyken <head> içine ekler, ayrılınca kaldırır
<SpeculationRules rules={rules} enabled={!saveData} />

// Sunucu (SSR / React Server Components): kaçışlanmış satır içi script üretir
<SpeculationRulesScript rules={rules} nonce={nonce} />

function Analytics() {
  const { prerendering, activated } = usePrerenderState();
  useWhenActivated(() => track('page_view'));
  return prerendering ? null : <Banner />;
}
```

## API

| Dışa aktarım | Açıklama |
| --- | --- |
| `listRule(urls, options?)` | Liste kuralı (`source: "list"`). Seçenekler: `eagerness`, `referrer_policy`, `tag`, `expects_no_vary_search`, `requires`, `relative_to`, `target_hint`. |
| `documentRule(where?, options?)` | Doküman kuralı (`source: "document"`); `where` olmadan tüm bağlantılarla eşleşir. |
| `hrefMatches(desen \| desenler, relativeTo?)` | URL pattern dizgeleri veya nesneleriyle `href_matches`. |
| `selectorMatches(seçici \| seçiciler)` | `selector_matches`. |
| `and(...)`, `or(...)`, `not(c)` | Koşulları birleştirir. |
| `speculationRules()` | Akıcı oluşturucu: `.prefetch()`, `.prerender()`, `.tag()`, `.build()`. |
| `mergeRuleSets(...setler)` | Kural setlerini birleştirir (çakışan üst düzey tag'lerde hata verir). |
| `validateRuleSet(değer)` | `{ valid, issues }` – spesifikasyon sözdizimi doğrulaması. |
| `assertValidRuleSet(değer)` | `SpeculationRulesError` fırlatır. |
| `isSpeculationRulesSupported()` | Özellik algılama. |
| `injectSpeculationRules(rules, opts?)` | `{ element, update, remove }` döndürür. Seçenekler: `nonce`, `id`, `document`, `parent`, `validate` (varsayılan `true`), `force`. |
| `removeAllSpeculationRules(root?)` | Tüm speculation rules script'lerini kaldırır, sayısını döndürür. |
| `serializeRuleSet(rules, space?)` | Script içinde güvenli JSON. |
| `renderScriptTag(rules, { nonce? })` | SSR için HTML dizgesi. |
| `speculationRulesHeader(urls)` / `parseSpeculationRulesHeader(değer)` | `Speculation-Rules` başlığı (RFC 8941 dizge listesi). |
| `SPECULATION_RULES_MIME`, `ruleSetResponseHeaders()` | `application/speculationrules+json`. |
| `isPrerendering()`, `wasPrerendered()`, `onPrerenderingChange(cb)`, `whenActivated()`, `runWhenActivated(fn)` | Prerender yaşam döngüsü. |
| `specrules/react`: `SpeculationRules`, `SpeculationRulesScript`, `useSpeculationRules(rules, opts)`, `usePrerenderState()`, `useWhenActivated(fn)` | React 19 bağlamaları. |

## Tarayıcı desteği

- Speculation Rules, Chromium tabanlı tarayıcılarda desteklenir (`prerender`/`prefetch` liste kuralları için Chrome/Edge 109+, doküman kuralları ve `eagerness` için 121+; `tag`, `target_hint`, `expects_no_vary_search` daha yeni sürümlerde). Safari ve Firefox deneme aşamasındadır; desteklemeyen tarayıcılar kuralları yok sayar.
- `injectSpeculationRules` desteklenmeyen ortamlarda etkisizdir (yine de eklemek için `force: true`). Node/SSR'de her şey güvenlidir.
- Önceden işlenen sayfalar yan etkileri (analitik, reklam) aktivasyona kadar ertelemelidir — `whenActivated` / `useWhenActivated` kullanın.
- Kullanıcı tercihlerine saygı gösterin: `navigator.connection?.saveData` durumunda spekülasyonu kapatmayı düşünün.

## Geliştirme

```bash
npm install
npm run lint        # ESLint (typescript-eslint strict + react-hooks)
npm run typecheck   # tsc --noEmit
npm test            # Vitest (jsdom + node SSR testleri)
npm run test:coverage
npm run build       # tsc → dist/
```

## Lisans

[MIT](LICENSE) © Murat Yılmaz
