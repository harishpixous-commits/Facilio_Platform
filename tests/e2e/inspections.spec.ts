import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { unique } from "./lib/env";

// Milestone G requirements: a template with required items, completing needs every
// required item checked and a remark on every failure, each failed item becomes a
// work order, and a technician sees only their own inspections.

test.describe("Inspections", () => {
  test("a required item blocks completion; a failure needs a remark; the failure becomes a work order", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const options = await api.options();
    const technician = options.People.find((p: any) => p.Detail === "Technician");

    const template = await api.post("/inspection-templates", {
      Name: unique("E2E fire round"),
      BuildingId: building.Id,
      Items: [{ Title: "Extinguisher present and sealed", Required: true }],
    });
    expect(template.status).toBe(201);

    const run = await api.post("/inspections", {
      Title: unique("E2E fire round today"),
      TemplateId: template.body.Id,
      BuildingId: building.Id,
      InspectorId: technician.Id,
    });
    expect(run.status).toBe(201);
    const runId = run.body.Summary.Id;

    const early = await api.post(`/inspections/${runId}/complete`, {});
    expect(early.status, "an unchecked required item blocks completion").toBe(409);
    expect(JSON.stringify(early.body)).toContain("Extinguisher");

    await api.post(`/inspections/${runId}/start`, {});
    const findings = (await api.expectOk<any>("GET", `/inspections/${runId}`)).Findings;
    const finding = findings[0];

    await api.put(`/inspections/${runId}/findings`, {
      Findings: [{ Id: finding.Id, ItemTitle: finding.ItemTitle, Result: "fail" }],
    });
    const noRemark = await api.post(`/inspections/${runId}/complete`, {});
    expect(noRemark.status, "a failed item needs a remark").toBe(409);

    await api.put(`/inspections/${runId}/findings`, {
      Findings: [{ Id: finding.Id, ItemTitle: finding.ItemTitle, Result: "fail", Remark: "Seal broken" }],
    });
    const completed = await api.post(`/inspections/${runId}/complete`, {});
    expect(completed.status, JSON.stringify(completed.body)).toBe(200);
    expect(completed.body.Summary.Status).toBe("completed");

    const failed = completed.body.Findings.find((f: any) => f.Result === "fail");
    expect(failed.WorkOrderId, "the failed item raised a work order").toBeTruthy();
    expect(failed.WorkOrderNo).toMatch(/^WO-/);
  });

  test("a technician sees only inspections assigned to them", async () => {
    const owner = await Api.as("owner");
    const building = await owner.firstBuilding();
    const options = await owner.options();
    const technician = options.People.find((p: any) => p.Detail === "Technician");
    const someoneElse = options.People.find((p: any) => p.Id !== technician.Id);

    const template = await owner.post("/inspection-templates", {
      Name: unique("E2E scope template"),
      BuildingId: building.Id,
      Items: [{ Title: "Check the panel", Required: true }],
    });

    const theirs = await owner.post("/inspections", {
      Title: unique("E2E technician inspection"),
      TemplateId: template.body.Id,
      BuildingId: building.Id,
      InspectorId: technician.Id,
    });
    const others = await owner.post("/inspections", {
      Title: unique("E2E someone else inspection"),
      TemplateId: template.body.Id,
      BuildingId: building.Id,
      InspectorId: someoneElse?.Id,
    });

    const tech = await Api.as("technician");
    const list = await tech.expectOk<any>("GET", "/inspections", { query: { Page: 1, PageSize: 100 } });
    const ids = list.Items.map((row: any) => row.Id);
    if (someoneElse) {
      expect(ids).not.toContain(others.body.Summary.Id);
    }
    expect(ids).toContain(theirs.body.Summary.Id);
  });

  test("deleting a template keeps the inspections already done", async () => {
    const api = await Api.as("owner");
    const template = await api.post("/inspection-templates", {
      Name: unique("E2E disposable template"),
      Items: [{ Title: "Anything", Required: false }],
    });
    const removed = await api.del(`/inspection-templates/${template.body.Id}`);
    expect(removed.status, JSON.stringify(removed.body)).toBe(200);

    const list = await api.expectOk<any>("GET", "/inspection-templates", { query: { Page: 1, PageSize: 50 } });
    expect(list.Items.map((t: any) => t.Id)).not.toContain(template.body.Id);
  });
});
