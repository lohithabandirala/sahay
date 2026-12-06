# SAHAY

SAHAY is a small incident-evidence review demo. It turns a report into structured
facts with source excerpts, shows uncertainty and conflicts, and drafts a response
plan for an operator to review. It does not contact emergency services or send
messages. Action execution is explicitly simulated.

> **Safety:** SAHAY is not emergency services and is not production-ready. For an
> emergency in India, contact the official emergency response service directly.
> All demo actions are simulations; no message or dispatch is sent.

## Start locally

Requires Node.js 22.22.2 or newer.

```sh
npm ci
copy .env.example .env.local
```

Set `SESSION_SECRET` to at least 32 characters and `OPERATOR_PASSCODE` to at least
8 characters in `.env.local`. Keep that file private. For the deterministic demo,
leave `DEMO_MODE=fixture`. The fixture extractor is labelled as simulated in the
application. To use Gemini instead, set `DEMO_MODE` to another value and provide a
`GEMINI_API_KEY`; use synthetic data unless the account's data terms are appropriate
for the information being processed.

```sh
npm run dev
```

Open <http://localhost:3000>, sign in with the configured passcode, and create an
incident. The in-memory store is cleared when the server restarts. Uploaded media is
processed in memory and is not persisted.

## What is implemented

- Text, optional image/audio, and optional location intake with size and file-content
  validation.
- Gemini extraction behind a server-only adapter, validated against a strict schema;
  a deterministic fixture extractor is available for offline demos.
- Per-fact source and evidence, quote-grounding checks, missing-field markers, and
  preserved conflicts. Model confidence never marks a fact as verified.
- A deterministic response plan and action state machine. An operator must approve
  actions with a reason; execution is idempotent and simulated.
- Signed operator sessions, CSRF checks, rate limits, redaction, and a hash-chained
  audit history.
- Semantic forms, keyboard focus support, status announcements, and text labels for
  status badges.

See [the product definition](docs/PRODUCT.md),
[the architecture](docs/ARCHITECTURE.md),
[research and source notes](docs/research/README.md),
[the demo walkthrough](docs/DEMO.md), and
[the implementation scorecard](docs/SCORECARD.md).

## Quality gates

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run verify
```

The test command includes coverage thresholds. The CI workflow runs typecheck,
lint, tests with coverage, a production build, a high-severity dependency audit, and a
committed-secret pattern check.

## Honest limitations

- This is a prototype with one shared operator passcode and an in-memory store; it is
  not suitable for real incident data or production operations.
- Gemini output is untrusted. Code validates its shape and labels it, while evidence
  and verification states are assigned by deterministic code or an operator.
- Text quote matching confirms only that an excerpt occurs in the submitted source; it
  does not prove the claim is true.
- Browser location is self-reported. There is no geocoding, dispatch integration,
  durable database, or media storage.
- Every outbound action uses the simulated adapter. A green test suite does not imply
  an operational emergency-response capability.

## Project status

The source, docs, and CI are a demonstration build. See `docs/SCORECARD.md` for the
latest locally verified checks and open gaps; do not interpret planned targets as
measured results.
