# Implementation scorecard

This scorecard separates implementation evidence from aspirational targets. Update
measured results only after running the corresponding check against the current
revision.

| Area | Evidence in this project | Status / remaining gap |
| --- | --- | --- |
| Problem alignment | Intake, per-fact evidence, verification, operator conflict reconciliation, response plan, and action lifecycle are implemented in `src/`. | Demo scope only; no real dispatch or external response integrations. |
| Code quality | Domain rules are split from services, infrastructure, security, and UI components. TypeScript strict mode and ESLint are configured. | Local verification passed; hosted CI has not run yet. |
| Security | Session signing, CSRF, route guards, rate limits, upload validation, redaction, CSP/security headers, and security-focused tests are present. | Manual review is not a certification; shared passcode and in-memory controls are not production identity or persistence. |
| Privacy | Media is processed in memory; audit entries omit report content; store is in memory. | Do not use real sensitive incident data in this demo. |
| Performance | Async model adapter has a timeout and bounded retry; upload caps and incident-store cap are configured. | No representative hosted latency/load benchmark has been run. |
| Accessibility | Semantic markup, labels, visible focus, skip link, status announcements, rendered-markup checks, and axe serious/critical checks are present. | Automated checks are not a full WCAG audit; complete a manual keyboard/screen-reader review before claiming conformance. |
| Tests | Unit, integration, security, and rendered accessibility suites are configured with coverage thresholds. | Local verification passed; hosted CI has not run yet. |

## Latest local verification

| Check | Result |
| --- | --- |
| Typecheck | Passed (`npm run typecheck`) |
| ESLint | Passed with zero warnings (`npm run lint`) |
| Tests and coverage | Passed: 114 tests; 93.81% statements, 86.44% branches, 92.85% functions, 95.74% lines |
| Production build | Passed (`npm run build`) |
| Dependency audit | Passed: 0 vulnerabilities (`npm audit --audit-level=high`) |
| Secret pattern scan | Passed: no credential-pattern matches in source, tests, or `.env.example` |

Coverage thresholds configured in `vitest.config.ts`: 85% lines/statements, 80%
functions, 75% branches overall, and 95% lines/statements for `src/domain/**` and
`src/security/**`. The local coverage run met each configured threshold.

The local `npm run verify` run passed all four gates. The Vite runner printed a
non-fatal config-loader warning; it did not affect typecheck, lint, tests, coverage,
or the production build. jsdom also prints a non-fatal canvas warning while axe runs.
No hosted CI run or manual keyboard/screen-reader audit has been completed.

## Open gaps

- No durable database, multi-operator roles, or real integration adapter.
- No formal threat-model review, external penetration test, or full WCAG audit.
- The multipart route enforces a content-length cap before parsing; deployments must
  also configure the reverse proxy/platform request-body limit at or below that cap.
- No deployment or hosted latency/load measurement.
- Gemini safety blocks and provider failures are tested through controlled fixtures;
  live provider behaviour depends on account configuration and is not a demo
  requirement.
- Hosted CI and deployment have not been run.
