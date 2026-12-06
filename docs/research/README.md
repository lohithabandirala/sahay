# SAHAY Phase 1 research

Status: in progress, started 2026-12-06. No implementation claims appear in this folder.

SAHAY = Situational Awareness & Human Action Yield. Multimodal incident intake,
per-fact verification, deterministic response planning, human-approved action.

## Method

- Every factual claim below was read on an official page during this session and is
  linked in [SOURCES.md](./SOURCES.md) with an access date.
- A fact is only "verified" for the exact page and date fetched. Prices, model IDs,
  limits and policies can change; re-check before release.
- Where a page was unreachable or a number was not shown, the item is marked
  `UNKNOWN` or `BLOCKED`. Unknowns are not filled in from memory.
- Vendor claims (for example "calibrated probabilities") are recorded as vendor
  claims, not as independently measured properties of this system.

## Labels used

| Label | Meaning |
| --- | --- |
| VERIFIED | Directly stated on the linked official page on 2026-12-06 |
| PARTIAL | Page loaded but the specific value was truncated or not present |
| UNKNOWN | Not established; must be measured or asked |
| BLOCKED | Source unreachable or refused from this environment |
| VENDOR CLAIM | Stated by the provider, not independently validated here |

## Documents

1. [01-gemini-api.md](./01-gemini-api.md) - models, SDK, structured output,
   Decisions API, files, limits, safety, pricing.
2. [02-security-and-threat-model.md](./02-security-and-threat-model.md) - OWASP LLM
   2026 mapping, assets, abuse cases, controls, residual risk.
3. [03-india-emergency-and-geodata.md](./03-india-emergency-and-geodata.md) -
   NDMA, IMD, ERSS status, contact-verification policy, geodata licensing.
4. [04-prior-art.md](./04-prior-art.md) - official systems and adjacent products,
   with unverified claims separated out.
5. [05-feasibility-and-decisions.md](./05-feasibility-and-decisions.md) - model and
   integration matrices, cost, latency, go/no-go gates, ADRs.
6. [SOURCES.md](./SOURCES.md) - every URL fetched, with date and result.

## Hard findings that shape the design

1. Gemini 4 Hydrogen has a free tier, and on the free tier Google may use content
   to improve its products. Real incident reports, media and locations must not be
   sent on the free tier. Demo data must be synthetic and labelled.
2. Gemini safety filters can reject genuine emergency content with HTTP 400. The
   product must surface that honestly and offer a manual path; it must never fake a
   result or ask the user to bypass safety systems.
3. The model's own confidence is not verification. Verification status is assigned
   by our code from evidence, and conflicting sources are preserved.
4. Emergency phone numbers and hospital data are not hardcoded. They live in a
   provenance-tracked contact file and are hidden unless a human has verified the
   official source within the freshness window.
