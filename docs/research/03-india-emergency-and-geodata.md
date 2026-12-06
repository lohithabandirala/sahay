# 03 - India emergency and geodata research

Accessed 2026-12-06. This document deliberately contains almost no phone numbers.

## 1. What was verified

| Source | Finding | Label |
| --- | --- | --- |
| NDMA (ndma.gov.in) | Official national disaster management authority under the Ministry of Home Affairs | VERIFIED |
| NDMA SACHET | Official app described as providing real-time, geo-targeted alerts for floods, cyclones, landslides, earthquakes, with IMD weather updates; Play Store and App Store links published by NDMA | VERIFIED |
| NDMA hazard guidance | Public Do's and Don'ts pages for earthquakes, landslides, tsunami, cyclone, forest fire, floods, heat wave, cold wave | VERIFIED |
| NDMA alert hub | Links to SACHET active warnings and IMD forecasts | VERIFIED |
| IMD | Official India Meteorological Department site under the Ministry of Earth Sciences; publishes district/subdivision warnings, nowcast, CAP RSS, and links an API portal at `api.imd.gov.in` | VERIFIED (links and pages) |
| IMD API | Portal exists; authentication, quota, terms and response schema not established | UNKNOWN |
| IMD CAP feed | IMD page links `https://cap-sources.s3.amazonaws.com/in-imd-en/rss.xml`; feed not parsed or validated here | PARTIAL |
| ERSS / 112 | `https://112.gov.in/` failed with a transport error from this environment | BLOCKED |
| data.gov.in terms | HTTP 403 from this environment | BLOCKED |
| Nominatim public API | Max 1 request/second, identifying User-Agent or Referer, attribution, ODbL share-alike, no autocomplete, cache/proxy required, no personal data | VERIFIED |

## 2. Emergency contact policy (hard requirement)

No emergency number, hospital name, ambulance service or police contact is hardcoded
in components, prompts or policy rules.

Contacts live in one data file with provenance:

```json
{
  "id": "in-erss",
  "label": "Emergency Response Support System",
  "number": "112",
  "country": "IN",
  "sourceUrl": "https://112.gov.in/",
  "sourceExcerpt": "...",
  "verifiedAt": "2026-12-06",
  "verificationStatus": "UNVERIFIED",
  "verifier": null,
  "expiresAt": "2027-03-06"
}
```

Rules:

1. `verificationStatus` must be `VERIFIED` and `expiresAt` in the future for the
   number to render as actionable.
2. `VERIFIED` requires a human to open the official source, record the exact
   excerpt and date, and sign the entry.
3. Expired or unverified entries render as: "Official contact not verified in this
   build. Use the official emergency portal." with a link, never a guessed number.
4. The UI never auto-dials. A `tel:` link is only rendered for a verified entry.
5. The model is never asked to supply or recall emergency numbers.
6. A unit test rejects entries with a missing source, missing excerpt, invalid date,
   or a non-official host.

Current state: the ERSS portal was unreachable during research, so the entry above
is intentionally `UNVERIFIED`. The demo therefore must not display "112" as a
verified contact until a human verifies it. This is a feature, not an oversight.

## 3. Weather and alerts

Decision: do not integrate weather in the MVP.

- IMD is the authoritative source, but API access, terms, keys and quotas are
  UNKNOWN. Scraping is not acceptable.
- The SACHET app and IMD site are linked as external official resources only.
- If weather is added later: server-side adapter, cache with issue time, display
  "source: IMD, issued at ...", degrade to "no current official alert available"
  when the feed fails, and never generate an alert from model knowledge.
- A weather value without an issue timestamp is treated as stale and hidden.

## 4. Location and geocoding

MVP:

- Optional browser geolocation, requested only after an explicit user action, with a
  plain-language explanation and a manual place-name field as the fallback.
- Coordinates are shown to the operator as numbers plus a map link only if a static,
  licensed map provider is configured. No map tiles in MVP.
- No reverse geocoding, no address autocomplete.

Later:

- Self-hosted Nominatim, or a commercial provider with a contract.
- The public Nominatim API is not suitable for production traffic under its policy
  (1 req/s, no autocomplete, caching, ODbL share-alike).
- Any geocoding result must carry provider, licence and timestamp.

## 5. Data licensing

- Do not ingest data.gov.in datasets until the terms page is reachable and reviewed;
  it returned 403 during research.
- OSM data is ODbL; attribution and share-alike obligations apply.
- NDMA/IMD content is used by link and short attributed excerpt, not bulk copied.
- No hospital, shelter or road-closure dataset is included in the MVP.

## 6. Language and accessibility

- MVP UI is English. Incident text and transcripts may be any language the model
  supports; the UI labels the detected language only if the model returns it and the
  value validates against an allowlist.
- `lang` attributes must be correct on mixed-language excerpts.
- Emergency instructions must not rely on colour alone, and must be readable at
  200% zoom (WCAG 2.2 AA target; evidence only after automated and manual checks).

## 7. Open items

1. Human verification of ERSS/112 and at least one local emergency contact, with
   source excerpt and expiry.
2. Confirm IMD API access path and terms, or keep weather out.
3. Legal review of retention and consent wording for real incident media.
4. Confirm whether any state-level emergency app publishes a machine-readable feed.
