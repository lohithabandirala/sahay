# SAHAY - architecture

Status: Phase 3 design, 2026-12-06. Implementation must follow this document; changes
require an ADR update.

## 1. Stack

| Layer | Choice | Version basis |
| --- | --- | --- |
| Framework | Next.js App Router, Node runtime | 16.5.0 (npm, 2026-12-06) |
| UI | React 19, Tailwind CSS 4 | 19.3.1 / 4.3.5 |
| Language | TypeScript strict | 5.9.3 (pinned in package.json) |
| Validation | Zod 4 | 4.6.7 |
| AI | `@google/genai` | 3.7.0, Node >=22 |
| Tests | Vitest + coverage v8 | 5.1.2 |
| Runtime | Node 22 LTS+ | SDK and jsdom engines |

No state library, no component library, no ORM, no database in the MVP.

## 2. Dependency rule

```
app/ (routes, pages, server actions)
        |
        v
services/ (use cases, adapters wiring)
        |
        v
domain/ (pure types, verification, policy, action state machine)
        ^
        |
security/ (auth, CSRF, rate limit, redaction)   infrastructure/ (Gemini, store, adapter)

components/ depends only on domain types and plain props. It never imports services,
security or infrastructure.
```

- `domain` imports nothing outside `domain` and `zod`.
- `services` may import domain, security, infrastructure.
- `app` imports services and components; never the Gemini SDK.
- `infrastructure` implements interfaces declared in domain or services.
- `security` is server-only except pure helpers explicitly marked universal.

## 3. Module map

```
src/
  app/
    layout.tsx, page.tsx, globals.css
    login/page.tsx
    incidents/page.tsx
    incidents/new/page.tsx
    incidents/[id]/page.tsx
    api/incidents/route.ts
    api/incidents/[id]/route.ts
    api/incidents/[id]/facts/[factId]/confirm/route.ts
    api/actions/[id]/approve/route.ts
    api/actions/[id]/execute/route.ts
    api/actions/[id]/cancel/route.ts
    api/login/route.ts
    api/logout/route.ts
  components/
    Notice.tsx, StatusBadge.tsx, FactRow.tsx, Evidence.tsx,
    PlanList.tsx, ActionCard.tsx, AuditList.tsx, Field.tsx,
    LocationPicker.tsx (client, optional geolocation)
  features/
    intake/ (form parsing, upload validation)
    review/ (view models, grouping)
  services/
    incidents/create-incident.ts
    incidents/get-incident.ts
    incidents/confirm-fact.ts
    actions/approve-action.ts
    actions/execute-action.ts
    actions/cancel-action.ts
    auth/login.ts
  domain/
    incident/schema.ts, types.ts, build.ts
    verification/verify.ts, evidence.ts, conflicts.ts
    policy/engine.ts, rules.ts
    action/machine.ts, types.ts
    audit/chain.ts
    contacts/schema.ts
  security/
    session.ts, csrf.ts, rate-limit.ts, redact.ts, passwords.ts
  infrastructure/
    gemini/client.ts, extractor.ts, schema.ts, errors.ts
    store/memory.ts, repository.ts
    adapters/notifier.ts (simulated)
    config/env.ts
  hooks/ (only if a client interaction needs it; otherwise absent)
  utils/ (small pure helpers: normalize, ids, dates)
tests/
  unit/, integration/, security/, accessibility/, e2e/, fixtures/
docs/
  research/, PRODUCT.md, ARCHITECTURE.md, DEMO.md, SCORECARD.md
```

## 4. Domain model

```ts
type VerificationStatus =
  | "UNVERIFIED" | "PARTIALLY_VERIFIED" | "VERIFIED"
  | "CONFLICTING" | "NOT_SELECTED" | "UNKNOWN";

type Modality = "TEXT" | "IMAGE" | "AUDIO" | "LOCATION";

interface Fact {
  id: string;
  field: FactField;              // hazard | location | people_at_risk | casualties |
                                 // time | access | hazards_detail | contact
  value: string;                 // max 500, trimmed
  sourceId: string;
  modality: Modality;
  evidenceExcerpt: string;       // quote for text; description for image/audio
  evidenceTimestampSec?: number; // audio only
  status: VerificationStatus;
  verificationSource?: string;   // "evidence-quote" | "operator:<id>"
  uncertainty: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  note?: string;
}

interface Source {
  id: string;                    // report-text | image-1 | audio-1 | device-location
  modality: Modality;
  label: string;
  text?: string;                 // report text or transcript, never media bytes
  capturedAt?: string;
}

interface Incident {
  id: string;
  createdAt: string;
  status: "RECEIVED" | "EXTRACTING" | "EXTRACTED" | "EXTRACTION_FAILED"
        | "BLOCKED_BY_SAFETY" | "MANUAL" | "PLAN_READY";
  hazardType: HazardType;
  severity: Severity;
  summary: string;               // model-generated, labelled in UI
  sources: Source[];
  facts: Fact[];
  plan?: ResponsePlan;
  actions: Action[];
  modelMeta: ModelMeta;          // model id, latency, tokens, retried, simulated flag
  failure?: { code: string; message: string };
}
```

Plan and action types are in `domain/policy` and `domain/action`. Audit events are
append-only and hash-chained:

```
hash = sha256(prevHash + canonicalJson(eventWithoutHash))
```

## 5. Request flow

1. `POST /api/incidents` (multipart/form-data).
2. Session and origin checks, content-length cap, and rate limit run before multipart
   parsing. After parsing the bounded form, the hidden CSRF token is checked.
3. `features/intake` validates fields and per-file size/MIME/magic bytes, then builds
   sources.
4. `services/incidents/create-incident` calls `IncidentExtractor`.
5. Gemini adapter sends system instruction + wrapped input + JSON Schema; timeout 30 s;
   one retry on 429/5xx; no retry on 400.
6. Raw text response is parsed as JSON, then validated by Zod. Failure -> one retry,
   then `EXTRACTION_FAILED`.
7. Domain `buildIncident` maps validated output to facts, assigns `UNVERIFIED` and
   runs verification: quote grounding, conflict detection, missing fields.
8. Policy engine generates plan; action drafts are created and validated.
9. Incident is saved; redirect to `/incidents/{id}`.

No model call happens on GET. No side effect happens during creation.

## 6. Verification design

| Check | Rule | Result |
| --- | --- | --- |
| Quote grounding (text) | Normalize whitespace/quotes; evidence excerpt length 8-300; must be substring of cited source text | Found -> PARTIALLY_VERIFIED, else UNVERIFIED |
| Media evidence | Cannot be mechanically checked in MVP | UNVERIFIED, with description retained |
| Device location | Self-reported by browser | PARTIALLY_VERIFIED only if lat/lng valid and place text matches? No: UNVERIFIED, source retained |
| Conflict | Two or more distinct normalized values for the same field | All become CONFLICTING; operator selects a value with a reason, while other source values remain as NOT_SELECTED |
| Missing required field | hazard/location absent after extraction | Add `UNKNOWN` fact, plan flags it |
| Operator confirmation | Authenticated operator + non-empty reason | VERIFIED, source `operator:<id>`, audited |
| Model confidence | Never used to raise status | Stored separately, max `PARTIALLY_VERIFIED` |

`VERIFIED` is deliberately hard to reach: only a human can set it in the MVP.

## 7. Policy engine

Pure function: `buildPlan(incident): ResponsePlan`. No I/O, no randomness, no clock
injection beyond a passed timestamp. Rules are an ordered table keyed by hazard and
conditions; the first matching rule adds a step. Every step carries a rationale and
`policyVersion`.

Hard rules:

- Location `UNVERIFIED` or `UNKNOWN` -> no dispatch-type action; add "confirm
  location" as the first step.
- Severity `CRITICAL` -> escalation draft requires approval.
- Any `CONFLICTING` fact -> add reconciliation step and block external communication
  actions until resolved.
- Medical hazard -> never emit diagnosis, dosage or treatment; only "request
  emergency medical services".
- Action drafts are created only from steps with `actionType` in
  `ESCALATE | NOTIFY`; advisory and gather steps stay plan-only.

## 8. Action state machine

```
DRAFT --validate--> VALIDATED --submit--> PENDING_APPROVAL
  |                    |                       |
  +--------------------+-----------------------+--> CANCELLED
                                               |
PENDING_APPROVAL --approve(operator,reason)--> APPROVED
APPROVED --execute(idempotencyKey)--> EXECUTING --> COMPLETED | FAILED
```

- Every transition checks the current state, actor authorization and reason where
  required; invalid transitions return a typed error and append a denial audit event.
- `execute` looks up `idempotencyKey`; an existing result is returned unchanged.
- The simulated adapter returns `{ simulated: true, message: "No real message sent" }`
  and never performs network I/O.

## 9. Gemini adapter contract

```ts
interface IncidentExtractor {
  extract(input: ExtractionInput): Promise<ExtractionResult>;
}
```

- `ExtractionInput` contains text, optional image bytes + MIME, optional audio bytes +
  MIME, optional location, and a request id.
- The adapter is the only module importing `@google/genai`.
- Env: `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-4-hydrogen`),
  `GEMINI_TIMEOUT_MS`, `GEMINI_MAX_RETRIES`, `GEMINI_DECISIONS_ENABLED`.
- Usage metadata is returned and persisted; prompts and bytes are not logged.
- Missing key: fail closed with a configuration error unless
  `DEMO_MODE=fixture`, which uses a clearly labelled `SIMULATED` fixture extractor.
- Safety block: map provider error code to `BLOCKED_BY_SAFETY`; do not retry.

## 10. Persistence

`IncidentRepository` interface in `domain` or `services`; `MemoryIncidentRepository`
implementation using a module-level `globalThis` map for the demo. Tests inject a
fresh repository. No media is stored. The UI shows a persistent "Demo storage: data
is lost on restart" notice. A durable repository is out of scope.

## 11. Security wiring

- Session: HMAC-SHA256 signed cookie `{sub, csrf, exp}`; HttpOnly, SameSite=Strict,
  Secure in production; 8-hour expiry.
- Login: `POST /api/login` compares the passcode with `timingSafeEqual`; rate-limited;
  generic failure message.
- CSRF: hidden field must equal the `csrf` claim in the session; checked on every
  mutating route. Origin/Host is checked too; opaque (`null`) origins rely on the
  session-bound CSRF token.
- Rate limit: fixed-window per IP + route in memory.
- Upload: max image 8 MB, audio 20 MB, and multipart body about 28 MB plus bounded
  form overhead; reject missing/invalid/oversized `Content-Length` before parsing.
  Per-file allowed MIME and magic-byte checks still apply after parsing; reject
  SVG/HTML/archives; no filename trust.
- Headers: CSP (`default-src 'self'`, no `unsafe-eval` in production, no
  third-party scripts), HSTS, nosniff, frame-ancestors none, referrer-policy,
  permissions-policy.
- Output: React text nodes only; no `dangerouslySetInnerHTML` anywhere.
- Logs: incident id, outcome code, latency, tokens. No content, location or contact.

## 12. Accessibility plan

- Semantic landmarks, one `h1` per page, labelled form controls, fieldset/legend for
  grouped intake.
- Visible focus, skip link, 44px minimum target where practical.
- Status changes announced via `role="status"` / `aria-live="polite"`.
- Status badges include text, not only colour; contrast checked in tokens.
- Tables have captions/headers; long evidence text wraps.
- Automated axe checks on rendered pages plus a manual keyboard checklist.

## 13. Testing and CI

- Unit: schema, evidence normalization, conflicts, policy rules, action machine,
  audit chain, session/CSRF, redaction.
- Integration: create-incident service with a fake extractor (success, invalid JSON,
  safety block, timeout); approve/execute/cancel; idempotency.
- Security: 10 injection fixtures, unauthenticated access, CSRF mismatch, upload abuse,
  illegal transitions, XSS escape on rendered markup.
- Accessibility: render pages to static markup with `react-dom/server`, assert
  landmarks/labels/status roles and escaped content, and run axe checks for serious
  and critical violations.
- E2E: optional Playwright smoke; not required to claim MVP if not run.
- CI: Node 22, `npm ci`, typecheck, lint, test with coverage gates, build, `npm audit
  --audit-level=high`, secret scan. No deploy step in MVP.

## 14. Open questions

1. Tailwind 4 PostCSS setup under Next 16; verify in build.
2. Whether Next route handlers accept the multipart sizes we need within the platform
   body limit; fallback is a signed upload endpoint or smaller caps.
3. Real Gemini latency and safety-block behaviour on synthetic fixtures.
4. Whether to persist audit to a file for the demo; depends on deployment target.
