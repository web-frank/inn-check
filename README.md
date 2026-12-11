**English** · [Русский](README.ru.md)

# inn-check

[![CI](https://github.com/web-frank/inn-check/actions/workflows/ci.yml/badge.svg)](https://github.com/web-frank/inn-check/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Check Russian business identifiers offline, before they reach your forms or API.

**846 bytes min+gzip** (1,744 bytes minified ESM; Node 22, gzip level 9). Zero runtime dependencies.

```ts
import { isInn, validate } from 'inn-check';
const ok = isInn('7701234560'); // synthetic checksum-valid example
const result = validate('7701AB001', 'kpp');
```

| API | Returns | Check |
| --- | --- | --- |
| `isInn(value)` | `boolean` | 10/12 digits and INN check digits |
| `isOgrn(value)` | `boolean` | 13 digits; first 12 modulo 11, then modulo 10 |
| `isOgrnip(value)` | `boolean` | 15 digits; first 14 modulo 13, then modulo 10 |
| `isKpp(value)` | `boolean` | Four digits, two uppercase ASCII letters/digits, three digits |
| `isBik(value)` | `boolean` | Nine digits; participation prefix 0/1/2 and nonzero remaining identifier |
| `isSnils(value)` | `boolean` | 11 digits, weighted checksum; standard separators accepted |
| `isRs(account, bik)` | `boolean` | 20-digit settlement account, BIK suffix and repeating 7/1/3 weights |
| `validate(value, type, bik?)` | `ValidationResult` | `{ valid, normalized, reason }`; `bik` required for type `rs` |

## Behavior

Inputs are strings; numeric inputs are rejected to preserve leading zeros. All whitespace (including NBSP) is removed. SNILS additionally accepts `XXX-XXX-XXX XX` or `XXX-XXX-XXX-XX`; other punctuation is rejected. Empty and all-zero values are rejected. KPP is case-sensitive: lowercase and Cyrillic letters are rejected. OGRN/OGRNIP validate length/checksum, not the encoded year, region or registration category.

`validate` types: `inn`, `ogrn`, `ogrnip`, `kpp`, `bik`, `snils`, `rs`. Success has `reason: null`. Failure reasons are `empty`, `format`, `checksum`, `legacy_snils`, `bik_required`, `bik_invalid`, `unsupported_type`. Reasons are stable machine-readable codes; localize them in your UI.

Legacy SNILS serials up to and including `001-001-998` do not use the supported checksum rule: `isSnils` returns false and `validate` returns `legacy_snils`. This means not verified by this library, not proof that a historical document is invalid.

## What it doesn't do

It does not contact FNS, SFR or banks; prove identity, registration or ownership; look up bank-directory membership; validate the full chart-of-accounts semantics; or support correspondent and treasury account keying. A checksum-valid generated identifier may coincide with an assigned one. Examples have no attributed owners and must not be used as someone’s identity.

## Sources

- [FNS: INN structure and control digits](https://www.nalog.gov.ru/rn77/fl/interest/inn/).
- [FNS Order ED-7-14/559@, 26 June 2025, paragraph 2](https://storage.consultant.ru/site20/202510/09/fns_091025_559.pdf): INN/KPP structure, including the alphanumeric reason positions (official text reproduced by ConsultantPlus).
- [PFR rules, checksum algorithm and published SNILS example](https://www.consultant.ru/document/cons_doc_LAW_142584/1d9155a863a5949b14b95ecbb536aa84856a2a2e/).
- [Bank of Russia payment-system bulletin, Appendix 5](https://www.cbr.ru/queries/xsltblock/file/97324/-1/2227-2228): BIK structure. No live directory validation is claimed.
- [Bank of Russia account-key methodology No. 515, examples](https://www.consultant.ru/document/cons_doc_LAW_16053/d0104041a1379a4edca4690daf1647de2ce04adc/).

## Demo and development

Open [demo/index.html](demo/index.html) directly; it contains the library and works offline. Use the synthetic-example button for every type. No data is sent anywhere. `npm run build` refreshes the embedded demo.

```sh
npm ci
npm run build
npm test
```

Build prints the full minified ESM size and gzip level 9 size on Node 22; no tree shaking. ESM/CommonJS have separate `.d.ts`/`.d.cts` declarations. CI uses Node 22. `GITHUB.md` is an ignored local publication draft.

MIT © 2026 Daniel Raskopin.
