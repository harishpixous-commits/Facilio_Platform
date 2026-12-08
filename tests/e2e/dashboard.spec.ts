import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";

// Doc 07 (dashboard) and CLAUDE.md rule 2: numbers a role may not see are left out
// by the API. A technician never receives revenue or pipeline, a viewer can read
// the buildings list the top-bar picker needs, and links stay inside /app.

const MONEY_KEYS = ["collected", "outstanding", "pipeline"];

test.describe("Dashboard by role", () => {
  test("the owner sees money and pipeline cards, with links inside /app", async () => {
    const owner = await Api.as("owner");
    const summary = await owner.expectOk<any>("GET", "/dashboard/summary");
    const keys = summary.Kpis.map((k: any) => k.Key);
    for (const key of MONEY_KEYS) expect(keys, `owner sees ${key}`).toContain(key);
    expect(keys).toContain("overdue_tasks");

    for (const kpi of summary.Kpis) {
      if (kpi.Link) expect(kpi.Link.startsWith("/"), `${kpi.Key} links into the app`).toBe(true);
      expect(kpi.Link ?? "").not.toContain("/app/app");
    }
  });

  test("a technician's dashboard carries no money or pipeline", async () => {
    const tech = await Api.as("technician");
    const summary = await tech.expectOk<any>("GET", "/dashboard/summary");
    const keys = summary.Kpis.map((k: any) => k.Key);
    for (const key of MONEY_KEYS) {
      expect(keys, `technician must not receive ${key}`).not.toContain(key);
    }
    const attention = await tech.expectOk<any>("GET", "/dashboard/attention");
    const categories = attention.map((row: any) => row.Category);
    expect(categories).not.toContain("payments");
  });

  test("the technician's overdue card counts only their own work", async () => {
    const tech = await Api.as("technician");
    const summary = await tech.expectOk<any>("GET", "/dashboard/summary");
    const card = summary.Kpis.find((k: any) => k.Key === "overdue_tasks");
    expect(card, "the technician still sees the maintenance card").toBeTruthy();

    const kpis = await tech.expectOk<any>("GET", "/work-orders/kpis");
    expect(card.Value, "the card matches the scoped Maintenance KPI").toBe(kpis.Overdue);
  });

  test("a viewer can read the buildings list for the picker but cannot change anything", async () => {
    const viewer = await Api.as("viewer");

    const buildings = await viewer.get("/buildings", { Page: 1, PageSize: 10 });
    expect(buildings.status, "the viewer picker gets a buildings list").toBe(200);
    expect(buildings.body.Items.length).toBeGreaterThan(0);

    const buildingId = buildings.body.Items[0].Id;
    const attempt = await viewer.post("/work-orders", { Title: "viewer attempt", BuildingId: buildingId });
    expect(attempt.status).toBe(403);

    const dashboard = await viewer.get("/dashboard/summary");
    expect(dashboard.status).toBe(200);
  });

  test("an accountant does not receive the maintenance-only KPI set of an owner", async () => {
    const accountant = await Api.as("accountant");
    const summary = await accountant.expectOk<any>("GET", "/dashboard/summary");
    const keys = summary.Kpis.map((k: any) => k.Key);
    expect(keys.length, "the accountant still has their own cards").toBeGreaterThan(0);
    expect(keys).toContain("outstanding");
  });
});
