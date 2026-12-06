# 04 - Prior art and differentiation

This is a category scan, not a market study. Only features published on an official
page and fetched on 2026-12-06 are stated as facts. Everything else is marked as an
unverified hypothesis and must not appear in a pitch as a competitor weakness.

## 1. Official and adjacent systems

| System | Verified facts | Relevance |
| --- | --- | --- |
| NDMA SACHET | Real-time, geo-targeted alerts for floods, cyclones, landslides and earthquakes, with IMD weather updates; official Android and iOS links on ndma.gov.in | Strong distribution for official warnings. SAHAY is not a warning broadcaster and must not compete on alert authority |
| IMD Mausam | Official weather forecasts, district/subdivision warnings, nowcast, CAP feed link, API portal link | Authoritative weather. SAHAY should link or integrate later, never replace |
| ERSS / 112 | Official portal blocked from this environment; cannot verify current wording or features | Emergency dispatch authority. SAHAY must not claim to dispatch |
| OSM / Nominatim | Public geocoding capped at 1 request/second, attribution and ODbL, no autocomplete | Location plumbing only, not a differentiator |

## 2. Adjacent product categories (unverified specifics)

These categories exist; individual product claims were not verified and are not used
as evidence:

- Emergency alerting apps: broadcast official warnings, little or no citizen
  multimodal intake.
- Incident-reporting / crime-alert apps: crowdsourced reports, but verification and
  response planning are usually opaque.
- AI triage chatbots: generate advice, rarely preserve per-fact provenance or
  require human approval before side effects.
- Computer-aided dispatch: strong workflow and audit, but closed to citizen
  multimodal reports and often jurisdiction-specific.

No claim is made that any named product lacks a feature. A real competitive review
requires hands-on trials and is out of scope for the MVP.

## 3. Gap SAHAY targets

Hypothesis to validate with users:

1. A citizen can describe an incident with text, a photo and a voice note, and see
   exactly which facts were extracted and how each was verified.
2. Conflicting reports are preserved and shown, not averaged into a confident lie.
3. A deterministic policy engine turns verified facts into a short, reviewable plan.
4. No side effect happens without a named human approval and an audit trail.
5. Unavailable integrations are explicitly labelled simulated, not faked.

If user testing shows that people only want to call 112, the product should pivot to
a pre-call evidence pack rather than pretend to be dispatch.

## 4. Differentiation that is safe to claim (once built and tested)

- Per-fact provenance and verification status, with conflicts surfaced.
- Model-independent policy and action state machine.
- Honest failure states for safety blocks, timeouts and malformed output.
- Simulation labels on every non-real integration.
- Accessibility and security evidence in CI, not adjectives.

Not safe to claim without evidence: "faster than emergency services", "more accurate
than dispatchers", "saves lives", "production-ready", "certified secure", "100/100".

## 5. Ethical and product boundaries

- SAHAY is not a replacement for emergency services and must say so on every screen
  where a user might be in danger.
- No diagnosis, no medical dosing, no "you are safe" assurance.
- No autonomous dispatch, no automated calls to authorities, no auto-posting.
- No scraping of social media in the MVP; consent and platform terms are unresolved.
- Minors and bystander faces: blur or avoid storing media; MVP does not persist media.
