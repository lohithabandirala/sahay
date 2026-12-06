# SAHAY demo walkthrough

This walkthrough uses synthetic reports only. It takes about five minutes and does
not contact responders, send a message, or store uploaded media.

## Prepare

1. Configure `.env.local` using the root README. Set `DEMO_MODE=fixture` to use the
   deterministic extractor without an API key.
2. Start `npm run dev` and sign in with the configured operator passcode.
3. Keep the banner visible: SAHAY is not emergency services, and actions are
   simulations.

## Walkthrough

1. Open **New incident** and submit a synthetic report such as: “Flood water is
   rising near the central bus stand. Around 20 people are on a roof; one older man
   cannot walk.” Use the example fixture if it is available.
2. Review the generated summary and model/simulation label. Check each fact's source,
   evidence excerpt, uncertainty, and verification status. A quoted text excerpt can
   be marked partially verified by the code; this means the quote is grounded in the
   submitted text, not that the claim is objectively true.
3. Add or select a second source with a different synthetic count. The review should
   retain both values and show a conflict; it must not average or silently discard
   either claim. Resolve it by selecting one value and entering a reason; the other
   value remains in the record as not selected.
4. Review the response plan. Confirm that unknown or unverified location prompts a
   location check and that medical reports do not produce diagnosis or treatment
   instructions.
5. Approve a draft action with a written reason, then execute it. The result must say
   `SIMULATED`; no external request is sent. Repeating execution for the same action
   must not create a second effect.
6. Open the audit history and inspect the recorded creation, approval, and simulated
   execution events.
7. Try a missing approval reason and a safety-block/manual-entry fixture. The invalid
   approval should be rejected; a blocked extraction should remain clearly labelled
   and offer manual entry without inventing a model result.

## What to point out

- Evidence is attached to individual facts, not only to a model-generated summary.
- `VERIFIED` is reserved for an operator confirmation with a reason. Model confidence
  does not set verification status.
- Conflicting values are preserved for a human to reconcile.
- The only action adapter is simulated. Approval and audit mechanics are demonstrated,
  not real-world dispatch.
- Storage is in memory; restarting the server clears the incident list.

For the exact implemented scope and non-claims, see [PRODUCT.md](PRODUCT.md). For
known gaps and verification evidence, see [SCORECARD.md](SCORECARD.md).
