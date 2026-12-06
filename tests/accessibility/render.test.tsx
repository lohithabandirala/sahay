// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import axe from "axe-core";
import { IncidentView } from "@/components/IncidentView";
import { LocationPicker } from "@/components/LocationPicker";
import { IncidentStatusBadge } from "@/components/StatusBadge";
import { verifyAuditChain } from "@/infrastructure/audit-chain";
import {
  ExtractionError,
  type ExtractionResult,
  type IncidentExtractor,
} from "@/domain/extraction";
import type { Incident } from "@/domain/types";
import { FixtureExtractor } from "@/infrastructure/fixtures/extractor";
import { listAudit } from "@/infrastructure/store";
import { resetStore } from "@/infrastructure/store";
import { createIncident } from "@/services/incidents";
import { FLOOD_TEXT } from "../fixtures/build";

const CSRF = "c".repeat(24);

async function renderIncident(
  mutate?: (incident: Incident) => void,
  extractor: IncidentExtractor = new FixtureExtractor(),
): Promise<string> {
  const incident = await createIncident({ text: FLOOD_TEXT }, { extractor });
  mutate?.(incident);
  const audit = listAudit(incident.id);
  return renderToStaticMarkup(
    <IncidentView
      incident={incident}
      audit={audit}
      csrf={CSRF}
      chainValid={verifyAuditChain(audit)}
    />,
  );
}

beforeEach(() => {
  resetStore();
});

describe("rendered incident page", () => {
  it("has one heading, a landmark, captions and labelled controls", async () => {
    const markup = await renderIncident();
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup).toContain("<article");
    expect(markup).toContain("not emergency services");
    expect(markup).toContain("Extracted facts with evidence");
    expect(markup).toContain("Partly verified");
    expect(markup).toContain("Reason for confirming");
    expect(markup).toContain("Audit chain verified");
    expect(markup).toContain("Model-generated summary");
    expect(markup).toContain("Deterministic policy");
  });

  it("escapes hostile fact values instead of rendering them", async () => {
    const markup = await renderIncident((incident) => {
      const fact = incident.facts[0];
      if (fact) fact.value = '<script>alert("xss")</script>';
    });
    expect(markup).not.toContain('<script>alert("xss")');
    expect(markup).toContain("&lt;script&gt;");
  });

  it("has no serious or critical axe violations", async () => {
    const markup = await renderIncident();
    document.documentElement.lang = "en";
    document.title = "Incident review | SAHAY";
    document.body.innerHTML = markup;
    const results = await axe.run(document);
    expect(
      results.violations.filter(
        (violation) => violation.impact === "critical" || violation.impact === "serious",
      ),
    ).toEqual([]);
  });

  it("shows the approved-action execution control only after approval", async () => {
    const pending = await renderIncident();
    expect(pending).not.toContain("Execute (simulated");

    const approved = await renderIncident((incident) => {
      const action = incident.actions[0];
      if (action) action.status = "APPROVED";
    });
    expect(approved).toContain("Execute (simulated");
    expect(approved).toContain("/execute");
  });

  it("offers manual entry and no invented summary when safety blocks content", async () => {
    const blocking: IncidentExtractor = {
      model: "stub-model",
      simulated: true,
      async extract(): Promise<ExtractionResult> {
        throw new ExtractionError("BLOCKED_BY_SAFETY", "The model blocked this content.");
      },
    };
    const markup = await renderIncident(undefined, blocking);
    expect(markup).toContain("The model blocked this content");
    expect(markup).toContain("Manual structured entry");
    expect(markup).toContain("Hazard");
    expect(markup).toContain("Why are you entering this manually?");
    expect(markup).not.toContain("Model-generated summary");
  });
});

describe("components", () => {
  it("renders status as text, not colour alone", () => {
    const markup = renderToStaticMarkup(<IncidentStatusBadge status="PLAN_READY" />);
    expect(markup).toContain("Plan ready");
  });

  it("announces geolocation status through a live region", () => {
    const markup = renderToStaticMarkup(<LocationPicker />);
    expect(markup).toContain("Use my current location");
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("Location (optional)");
  });
});
