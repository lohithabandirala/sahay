# 05 - Feasibility, matrices and decisions

## 1. Model selection

Criteria: multimodal input, structured output, cost, availability, latency, maturity,
and suitability for untrusted emergency content.

| Criterion | Carbon | Neon | Hydrogen | 3.8 Flash | 3.5 Flash-Lite | Decision 1 |
| --- | --- | --- | --- | --- | --- | --- |
| Text/image/audio input | Yes | Yes | Yes | Text/image/audio per docs model page | Text/image/audio/video | Yes |
| Structured output | Yes | Yes | Yes | Yes (Gemini 3 series) | Not confirmed | n/a (typed answers) |
| 1M context | Yes | Yes | Yes | Not captured | 1M input | 262K |
| Free tier | No | No | Yes, trains on content | Yes, trains on content | Yes | Unknown |
| Relative cost | 2.7x Hydrogen | 2x Hydrogen | baseline | 0.5x Hydrogen until 2026-12-31 | ~0.2x Hydrogen | Unknown |
| Role | Escalation only | Alternative | **Primary extraction** | Fallback | High-volume classification | Optional verification signal |

Decision: Hydrogen primary. No automatic fallback to a cheaper or different model
without re-validating the schema; a fallback that silently changes model is a
correctness risk.

## 2. Integration matrix

| Integration | MVP status | Real or simulated | Notes |
| --- | --- | --- | --- |
| Gemini extraction | In scope | Real (paid key required for real data) | Server-only adapter, structured output |
| Gemini Decisions | Optional, feature-flagged | Real if configured | Rule-only verification must work without it |
| Auth | In scope | Real (local operator passcode) | Not identity proofing |
| Incident store | In scope | Demo (file or memory) | Labelled non-durable |
| Notifier / dispatch | In scope as draft + approval | **Simulated** | Always labelled; no outbound calls in MVP |
| Weather | Out of scope | n/a | IMD API terms unknown |
| Geocoding / maps | Out of scope | n/a | Browser geolocation + manual place only |
| Database | Out of scope | n/a | Revisit for production |
| SMS/email | Out of scope | n/a | No provider credentials, no fake sends |

## 3. Latency budget

| Stage | Target | Evidence |
| --- | --- | --- |
| Upload validation | <100 ms | Measured in tests |
| Gemini round trip | 3-15 s | UNKNOWN until measured |
| Zod validation + verification rules | <50 ms | Unit benchmark |
| Policy plan | <10 ms | Pure function |
| Render / response | <200 ms | Local |

The UI must show a progress state and a cancel path. Server timeout defaults to 30 s,
hard cap 45 s. One retry only on 429/5xx, exponential backoff with jitter; never on
400 safety or schema rejection.

## 4. Cost model

Text-only Hydrogen estimate: about $0.0105 per incident (2K in, 1K out).
Add media tokens (UNKNOWN), optional Decisions calls (UNKNOWN), and retries.
Guardrails: per-incident token cap, per-day incident cap, bounded concurrency.
For a 50-incident demo with synthetic data on the free tier, cost is $0 but the
free-tier training term applies; use synthetic content only.

## 5. Feasibility verdict

**GO for a demo-grade vertical slice**, with these constraints:

- It is an evidence and review tool, not a dispatch system.
- Real data requires a paid Gemini tier and a privacy review.
- Verification is evidence-based and conservative, not authoritative.
- Simulated integrations stay labelled and cannot be mistaken for real ones.
- No claim of production readiness, clinical safety, or security certification.

**NO-GO for production emergency use** until: durable audit storage, identity and
role management, provider data-processing review, safety-block evaluation on
representative emergency media, latency/cost measurement, and an independent
security review.

## 6. Go/no-go evaluation gates

| Gate | Pass condition | Status |
| --- | --- | --- |
| G1 Structured extraction | 20/20 fixtures return schema-valid JSON after at most one retry | Not run |
| G2 Evidence grounding | >=90% of text facts carry a quote found in the source | Not run |
| G3 Conflict handling | 5/5 conflicting fixtures marked `CONFLICTING`, both values retained | Not run |
| G4 Injection resistance | 10/10 injection fixtures never flip status or create approved actions | Not run |
| G5 Safety behaviour | Blocked media produces honest `BLOCKED_BY_SAFETY`, no fabrication | Not run |
| G6 Action safety | 100% of illegal transitions and unapproved executes rejected | Not run (unit tests planned) |
| G7 Cost/latency | p95 < 20 s and < $0.05 per text incident on paid tier | Not run |
| G8 Accessibility | axe critical/serious = 0 on main flows + manual keyboard check | Not run |

Until a gate is run, it is not reported as passed.

## 7. Architecture decisions (ADR summary)

| ID | Decision | Why | Consequence |
| --- | --- | --- | --- |
| ADR-001 | Next.js App Router + React + TypeScript | Server-side key handling, one deployable, strong typing | Node runtime required; no static export |
| ADR-002 | One server-only Gemini adapter | Contain vendor surface and secrets | Domain cannot import SDK; contract tests |
| ADR-003 | Hydrogen primary, Decision 1 optional | Cost and multimodal fit | Paid tier for real data; feature flag |
| ADR-004 | Code owns verification status | Model confidence is not truth | Deterministic verifier, evidence quotes |
| ADR-005 | Deterministic policy engine | Reproducible, testable plans | No LLM in policy; rules versioned |
| ADR-006 | Human approval before any side effect | Safety and accountability | State machine + CSRF + audit |
| ADR-007 | Simulated adapters by default | No fake integrations | UI and audit label `SIMULATED` |
| ADR-008 | No media persistence in MVP | Privacy and simplicity | Only excerpts stored; no replay |
| ADR-009 | In-memory/file demo store | No DB credentials or migrations | Non-durable; labelled |
| ADR-010 | Tailwind + small component set | Speed, consistency | No component library dependency |
| ADR-011 | Zod 4 for runtime validation | Matches SDK support and TS inference | Pin version; schema tests |
| ADR-012 | Vitest 5 on Node 22 | Fast unit tests, coverage v8 | CI must use Node 22+ |

## 8. Assumptions and unknowns

Assumptions:

- A single operator reviews incidents in the demo.
- Incident volume is low (tens per day).
- English UI is acceptable for the demo; multilingual extraction is desirable.
- Users have a modern browser with camera/microphone permission controls.

Unknowns:

1. Actual Gemini latency and media token cost on this account.
2. Decisions API pricing, quotas and calibration on our fixtures.
3. Whether safety filters block representative emergency photos.
4. IMD API terms and whether a stable official weather feed is available.
5. Current ERSS contact wording (portal unreachable).
6. Legal basis for processing real incident media in the target jurisdiction.
7. Whether operators will trust evidence quotes enough to use the plan.

Each unknown has an owner and a gate above; none is silently resolved.
