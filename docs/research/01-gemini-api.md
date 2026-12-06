# 01 - Gemini API research

Accessed 2026-12-06. Sources are listed in [SOURCES.md](./SOURCES.md).

## 1. SDK and API surface

| Item | Finding | Label |
| --- | --- | --- |
| Official SDK | Google GenAI SDK, generally available; `@google/genai` for JavaScript | VERIFIED |
| npm version on 2026-12-06 | 3.7.0; package declares Node `>=22.0.0` | VERIFIED (npm registry) |
| Decisions API requirement | SDK 3.2 or later | VERIFIED |
| Primary API | Interactions API: `POST https://generativelanguage.googleapis.com/v1beta/interactions` | VERIFIED |
| SDK call | `client.interactions.create({ model, input, ... })` | VERIFIED |
| REST revision header | Examples send `Api-Revision: 2026-05-20` | VERIFIED in examples; whether mandatory is UNKNOWN |
| Decisions endpoint | `POST https://generativelanguage.googleapis.com/v1beta/decisions` | VERIFIED |

Design consequence: one server-only adapter wraps the SDK. Domain code never
imports `@google/genai`. The REST revision header is centralized so a version bump
is one line.

## 2. Model matrix (text/multimodal, paid prices per 1M tokens)

| Model ID | Input $ | Output $ | Context | Default output | Thinking | Free tier | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `gemini-4-carbon` | 4.00 | 20.00 | 1M | 64K (up to 1M long decode) | low/medium/high | No | Strongest reasoning; paid only |
| `gemini-4-neon` | 3.00 | 15.00 | 1M | 64K (up to 1M) | low/medium/high/xhigh | No | Frontier, faster than Carbon |
| `gemini-4-hydrogen` | 1.50 | 7.50 | 1M | 64K (up to 1M) | low/medium/high/xhigh | Yes (content may be used to improve products) | Fast, general purpose |
| `gemini-3.8-flash` | 0.75 until 2026-12-31, then 1.50 | 3.75 until 2026-12-31, then 7.50 | not captured | not captured | not captured | Yes | Previous Flash line |
| `gemini-3.6-flash` | 0.75 until 2026-12-31, then 1.50 | 3.75 until 2026-12-31, then 7.50 | not captured | not captured | not captured | Yes | Previous generation |
| `gemini-3.5-flash-lite` | 0.30 | 2.50 | 1M input | 64K | minimal/low/medium/high | Yes | Cheapest, fastest |
| `gemini-3.5-transcribe` | 2.00 or ~$0.003/min | 12.00 or ~$0.002/min | not captured | not captured | n/a | Yes | Diarization, word timestamps |
| `gemini-decision-1` | not captured | output tokens always 0 | 262,144 | n/a | n/a | not captured | Yes/no, choice, score; v1beta |
| `gemini-4-live` | 0.75 text; audio 3.00 or $0.005/min | 4.50 text; audio 12.00 or $0.018/min | not captured | n/a | yes | Yes | Real-time audio; not needed for MVP |

Deprecated: `gemini-4-argon` stops being selectable 2026-12-15 and routes to
Carbon at Carbon prices. It will not be used.

Design consequence: default extraction model is `gemini-4-hydrogen`. It accepts
text, image, audio, video and PDF, supports structured output and the 1M context
window. Carbon is a paid escalation only if evaluation shows Hydrogen is
insufficient, because it is 2.7x the input and 2.7x the output price.

Free-tier caveat: Hydrogen's free tier is available, but the pricing page states
free-tier content is used to improve Google products. Production incident data
therefore requires the paid tier. The demo uses synthetic fixtures and is labelled.

## 3. Structured output

Exact request shape, per the JavaScript example:

```js
const interaction = await client.interactions.create({
  model: "gemini-4-hydrogen",
  input: prompt,
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: jsonSchema, // plain JSON Schema object
  },
});
```

- The SDK can convert JSON Schema to Zod with `z.fromJSONSchema(...)`; the docs then
  call `.parse(JSON.parse(interaction.output_text))`.
- `enum`, `anyOf`, arrays, objects, `required`, and recursive `$ref: "#"` appear in
  official examples.
- Streaming structured output yields partial JSON fragments; the MVP does not stream.
- Structured outputs combined with built-in tools is a preview feature for Gemini 4
  and Gemini 3 series. The MVP does not combine tools and structured output.
- Schema violations are still possible in transit or after model updates, so the
  server re-validates every response with Zod before use.

Design consequence: two schemas exist: a JSON Schema sent to Gemini (extraction
shape) and a stricter Zod schema in our domain (invariants, enums, lengths). Model
output is untrusted input.

## 4. Decisions API (verification support)

| Item | Finding | Label |
| --- | --- | --- |
| Model | `gemini-decision-1` only | VERIFIED |
| Endpoint | `/v1beta/decisions` | VERIFIED |
| Question types | `noul` (yes/no probability 0.01-0.99), `choice` (2-255 options), `score` (2-255 levels) | VERIFIED |
| Output | Answer plus `confidence`; output token usage is always 0 | VERIFIED |
| Input | text, image, audio, video, PDF content blocks; same media types as Interactions | VERIFIED |
| Limits | 1-1,000 questions; 262,144-token context; no conversation history, tools, caching, batch or Flex/Priority | VERIFIED |
| Calibration | Google describes probabilities as calibrated; thresholds should be set from labelled traffic | VENDOR CLAIM + guidance |
| Pricing and rate limits | Not captured in fetched pricing page | UNKNOWN |

Why it matters: a narrow yes/no check such as "does the report explicitly state a
location" or "does the photo show visible damage" returns a probability without
generating prose. That is cheaper and easier to threshold than parsing an LLM
sentence.

Why it is not verification: it is still a model judgement over untrusted input. It
can be wrong, and it cannot prove a claim. SAHAY uses it only as one signal.
`VERIFIED` requires evidence that our own code can check (for text: an exact quote
present in the source) plus a matching official source where applicable.

## 5. Media input and file limits

| Path | Limit | Label |
| --- | --- | --- |
| Inline base64 in a request | 100 MB per request; 50 MB for PDFs | VERIFIED |
| Public/signed HTTPS URL block | 15 MB per URL | VERIFIED |
| Files API per project | 20 GB | VERIFIED |
| Files API per file | 2 GB | VERIFIED |
| Files API retention | 48 hours, then automatic deletion | VERIFIED |
| Files API cost | No cost | VERIFIED |

Supported image MIME types: png, jpeg, webp, heic, heif, gif, bmp, tiff.
Supported audio MIME types: wav, mp3/mpeg, aiff, aac, ogg, flac, m4a, opus, webm,
l16, alaw, mulaw.
Supported document: application/pdf. Video types are listed but out of MVP scope.

Design consequence: the MVP caps uploads far below API limits (image 8 MB, audio
20 MB, 60 seconds) to control cost and abuse. Request bodies are read once into
memory, validated by magic bytes, sent inline, and never written to disk. The Files
API is unnecessary for MVP sizes and would add a 48-hour retention surface.

## 6. Safety behaviour

- Adjustable categories: harassment, hate speech, sexually explicit, dangerous
  content, jailbreak. Thresholds: off, block_only_high, block_medium_and_above,
  block_low_and_above.
- Default threshold for Gemini 2.5 and later is **Off** for categories the caller
  does not set. Some core harms (for example child safety) are always blocked and
  cannot be adjusted.
- Blocked input or output fails the request with HTTP 400. Error `code` is one of
  `safety`, `jailbreak`, `prohibited_content`, `blocklist`; the message begins with
  `Input blocked:` for input blocks.
- Google warns that severity and probability differ; content can be low-probability
  but severe.

Design consequence: SAHAY does not disable or weaken safety filters. Emergency
reports can legitimately contain injury, fire or distress, and may still be blocked.
The UI must show "the model declined or blocked this content", keep the user's
original input, and offer manual structured entry. It must not retry with
"dangerous content off", must not ask the user to rephrase to evade filters, and
must not fabricate an extraction.

## 7. Rate limits and cost

- Limits are per project, not per key, measured in RPM, input TPM and RPD. RPD
  resets at midnight Pacific time.
- The concrete tier numbers were not captured (rate-limit page content was
  truncated). UNKNOWN: check AI Studio for the project's active limits before
  setting concurrency.
- Batch API is 50% cheaper on paid tiers; not used in the interactive MVP.
- Context caching exists for paid tiers; not used in MVP because inputs are unique.

Worked text-only estimate at Hydrogen paid rates:

```
2,000 input tokens  x $1.50 / 1M = $0.0030
1,000 output tokens x $7.50 / 1M = $0.0075
                                   ------
                                   $0.0105 per incident (text only)
```

Media tokens, Decisions calls and retries are additive and UNKNOWN until measured.
The app records token usage per call and refuses to exceed a per-incident budget.

## 8. Integration risks

| Risk | Evidence | Mitigation |
| --- | --- | --- |
| Free tier trains on content | Pricing page | Paid tier for any real data; synthetic demo labelled |
| Safety blocks real emergencies | Safety settings page | Honest blocked state + manual path; never bypass |
| Model/API changes | Docs show 2026-05-20 revision and deprecations | Pin SDK, centralize adapter, contract tests with fixtures |
| Structured output not guaranteed | Docs describe adherence, not a hard guarantee | Re-validate with Zod; reject and retry once |
| Unknown image/audio token cost | Pricing page does not give per-image tokens | Meter usage; cap uploads; measure in evaluation |
| Unknown Decisions pricing | Not in fetched section | Feature-flag Decisions; rule-only fallback is complete |
| Rate-limit tier unknown | Page truncated | Configurable concurrency 1-2; exponential backoff + jitter |

## 9. Decision

Use `gemini-4-hydrogen` through the official `@google/genai` SDK for multimodal
extraction with `response_format`. Use `gemini-decision-1` only as an optional
second signal for narrow checks. Keep every model call behind one interface, with
timeout, bounded retry, usage accounting, and no raw-content logging. The policy
engine and verification statuses stay deterministic and model-independent.
