import { expect, test } from "@playwright/test";
import { Api, call } from "./lib/api";
import { query } from "./lib/db";
import { ACCOUNTS, unique } from "./lib/env";

// Milestone K: maintenance reports. Each test works inside its own category, so the
// figures are exact no matter what other tests have created in the shared database.

async function workOrder(api: Api, buildingId: string, category: string, title: string): Promise<{ Id: string; TaskNo: string }> {
  const created = await api.post("/work-orders", { Title: unique(title), BuildingId: buildingId, Category: category, Priority: "high" });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.Summary;
}

test.describe("Maintenance reports", () => {
  test("figures for one category: raised, finished, open, time to repair, cost", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const category = unique("e2e-report").toLowerCase();

    const done = await workOrder(api, building.Id, category, "E2E report finished");
    await workOrder(api, building.Id, category, "E2E report open");
    expect((await api.post(`/work-orders/${done.Id}/start`, {})).status).toBe(200);
    const completed = await api.post(`/work-orders/${done.Id}/complete`, { Note: "Fixed" });
    expect(completed.status, JSON.stringify(completed.body)).toBe(200);

    // A known cost and a known repair time (raised 6 hours before it was finished).
    await query(
      "UPDATE maintenance_tasks SET actual_cost = 1200, labour_cost = 0, parts_cost = 0, created_at = DATE_SUB(completed_at, INTERVAL 6 HOUR) WHERE id = ?",
      [done.Id],
    );

    const report = await api.expectOk<any>("GET", "/maintenance-reports", { query: { category } });
    expect(report.AllWork).toBe(true);
    expect(report.Summary.Created).toBe(2);
    expect(report.Summary.Completed).toBe(1);
    expect(report.Summary.OpenNow).toBe(1);
    expect(Number(report.Summary.MttrHours)).toBe(6);
    expect(Number(report.Summary.TotalCost)).toBe(1200);
    expect(Number(report.Summary.OtherCost)).toBe(1200);
    expect(report.Trend.length, "30 daily points by default").toBe(30);
    expect(report.Grouping).toBe("day");
    const row = report.Categories.find((c: any) => c.Key === category);
    expect(row.WorkOrders).toBe(2);
    expect(row.Completed).toBe(1);
    expect(Number(row.Cost)).toBe(1200);
  });

  test("longer periods group by week and month; bad periods are refused", async () => {
    const api = await Api.as("owner");
    const weekly = await api.expectOk<any>("GET", "/maintenance-reports", { query: { from: "2026-01-01", to: "2026-03-31" } });
    expect(weekly.Grouping).toBe("week");
    const monthly = await api.expectOk<any>("GET", "/maintenance-reports", { query: { from: "2026-01-01", to: "2026-12-31" } });
    expect(monthly.Grouping).toBe("month");
    expect(monthly.Trend.length).toBe(12);

    const reversed = await api.get("/maintenance-reports", { from: "2026-05-10", to: "2026-05-01" });
    expect(reversed.status).toBe(400);
    const tooLong = await api.get("/maintenance-reports", { from: "2024-01-01", to: "2026-01-01" });
    expect(tooLong.status).toBe(400);
  });

  test("CSV exports: work orders list with SLA column; unknown section refused", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const category = unique("e2e-export").toLowerCase();
    const wo = await workOrder(api, building.Id, category, "E2E export");

    const csv = await call("GET", "/maintenance-reports/export", { token: api.token, query: { category, section: "work-orders" } });
    expect(csv.status).toBe(200);
    expect(csv.text).toContain("Work order,Title,Building");
    expect(csv.text).toContain(wo.TaskNo);

    for (const section of ["summary", "categories", "buildings", "assets", "vendors", "technicians", "parts"]) {
      const res = await call("GET", "/maintenance-reports/export", { token: api.token, query: { section } });
      expect(res.status, section).toBe(200);
    }
    const bad = await call("GET", "/maintenance-reports/export", { token: api.token, query: { section: "salaries" } });
    expect(bad.status).toBe(400);
  });

  test("a technician's report covers only their own work and cannot be exported", async () => {
    const owner = await Api.as("owner");
    const tech = await Api.as("technician");
    const building = await owner.firstBuilding();
    const category = unique("e2e-scope").toLowerCase();
    const mine = await workOrder(owner, building.Id, category, "E2E tech's job");
    await workOrder(owner, building.Id, category, "E2E someone else's job");
    expect((await owner.post(`/work-orders/${mine.Id}/assign`, { AssignedTo: tech.profile.Id })).status).toBe(200);

    const report = await tech.expectOk<any>("GET", "/maintenance-reports", { query: { category } });
    expect(report.AllWork).toBe(false);
    expect(report.Summary.Created, "only the job given to the technician").toBe(1);

    const exported = await tech.get("/maintenance-reports/export", { section: "work-orders" });
    expect(exported.status).toBe(403);
  });

  test("a viewer reads the whole report but cannot export", async () => {
    const viewer = await Api.as("viewer");
    const report = await viewer.expectOk<any>("GET", "/maintenance-reports");
    expect(report.AllWork).toBe(true);
    expect((await viewer.get("/maintenance-reports/export")).status).toBe(403);
  });

  test("email subscription: save, change and stop", async () => {
    const api = await Api.as("facilityManager");
    const saved = await api.put("/maintenance-reports/subscription", { Subscribed: true, Frequency: "monthly" });
    expect(saved.status).toBe(200);
    expect(saved.body.Subscribed).toBe(true);
    expect(saved.body.Frequency).toBe("monthly");

    const bad = await api.put("/maintenance-reports/subscription", { Subscribed: true, Frequency: "hourly" });
    expect(bad.status).toBe(400);

    const stopped = await api.put("/maintenance-reports/subscription", { Subscribed: false });
    expect(stopped.body.Subscribed).toBe(false);
    const rows = await query("SELECT 1 FROM maintenance_report_subscriptions WHERE user_id = ?", [api.profile.Id]);
    expect(rows.length).toBe(0);
  });

  test("the reports page shows the figures and the breakdown tabs", async ({ page }) => {
    const account = ACCOUNTS.owner;
    await page.goto("/login");
    await page.fill("input[type=email], #email", account.email);
    await page.fill("input[type=password]", account.password);
    await page.locator("form button[type=submit]").first().click();
    await page.waitForURL(/\/app(\/my-work)?$/);

    await page.goto("/app/maintenance/reports");
    await expect(page.getByRole("heading", { name: "Maintenance reports" })).toBeVisible();
    await expect(page.locator(".kpi-card").first()).toBeVisible();
    await page.getByRole("button", { name: "Technicians" }).click();
    await expect(page).toHaveURL(/tab=technicians/);
    await page.getByRole("button", { name: "Show as table" }).click();
    await expect(page.locator(".chart-card table, .chart-card .empty-state").first()).toBeVisible();
  });
});
