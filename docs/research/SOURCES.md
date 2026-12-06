# Sources

All fetches on 2026-12-06 unless noted. A URL appearing here does not mean the whole
page was used; the specific findings are in the numbered research docs.

## Google Gemini

| URL | Result | Used for |
| --- | --- | --- |
| https://ai.google.dev/gemini-api/docs/latest-model | Loaded | Model IDs, prices, context, thinking levels, quickstart |
| https://ai.google.dev/gemini-api/docs/models | Loaded | Model catalogue and modalities |
| https://ai.google.dev/gemini-api/docs/pricing | Loaded (truncated) | Per-model prices, free-tier training term, grounding prices |
| https://ai.google.dev/gemini-api/docs/libraries | Loaded | Official SDK guidance |
| https://ai.google.dev/gemini-api/docs/structured-output | Loaded | `response_format`, JSON Schema, Zod, streaming, tools preview |
| https://ai.google.dev/gemini-api/docs/function-calling | Loaded | Tool semantics; not used in MVP |
| https://ai.google.dev/gemini-api/docs/decisions-api | Loaded | Decision 1, question types, limits, confidence |
| https://ai.google.dev/gemini-api/docs/files | Loaded | Inline/file limits, retention, supported media |
| https://ai.google.dev/gemini-api/docs/audio | Loaded | Audio input path and formats |
| https://ai.google.dev/gemini-api/docs/image-understanding | Loaded | Image input path |
| https://ai.google.dev/gemini-api/docs/safety-settings | Loaded | Categories, thresholds, blocked-request behaviour |
| https://ai.google.dev/gemini-api/docs/rate-limits | Loaded (truncated) | RPM/TPM/RPD semantics; tier values not captured |
| https://registry.npmjs.org/@google%2Fgenai/latest | JSON | SDK 3.7.0, Node >=22 |

## Security and accessibility

| URL | Result | Used for |
| --- | --- | --- |
| https://genai.owasp.org/top-10-for-llm-applications-2026/ | Loaded | OWASP LLM 2026 risk names and order |
| https://genai.owasp.org/llm-top-10/ | Loaded | 2025 list and project context |
| https://www.w3.org/WAI/WCAG22/quickref/ | Loaded | WCAG 2.2 success criteria and levels |
| https://operations.osmfoundation.org/policies/nominatim/ | Loaded | 1 req/s, UA, attribution, ODbL, no autocomplete |

## India

| URL | Result | Used for |
| --- | --- | --- |
| https://ndma.gov.in/ | Loaded | NDMA mandate, SACHET features and store links, hazard guidance index, alert hub, IMD link |
| https://mausam.imd.gov.in/ | Loaded | IMD official site, warning/nowcast pages, CAP RSS link, API portal link |
| https://112.gov.in/ | Transport error | ERSS status marked BLOCKED; no number verified |
| https://www.data.gov.in/terms-of-use | HTTP 403 | Licensing marked BLOCKED; no dataset ingested |
| https://open-meteo.com/en/license | No output | Not used; weather deferred |

## npm registry (for pinning later)

| Package | Version on 2026-12-06 |
| --- | --- |
| next | 16.5.0 |
| react / react-dom | 19.3.1 |
| @google/genai | 3.7.0 |
| zod | 4.6.7 |
| vitest | 5.1.2 |
| tailwindcss | 4.3.5 |
| typescript | 7.0.2 |
| eslint | 10.16.0 |
| eslint-config-next | 16.5.0 |
| jsdom | 31.0.1 |

TypeScript 7 and ESLint 10 are newer than the versions used in the previous project.
They must be validated in CI before being treated as stable for this codebase.
