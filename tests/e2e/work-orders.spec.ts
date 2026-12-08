import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { dayOffset, unique } from "./lib/env";

// MNT requirements from doc 07: create, assign, start, hold/resume, complete,
// verify, a required checklist item blocks completion, the overdue KPI matches
// the overdue list, and a technician sees only their own and their team's work.

test.describe("Work orders", () => {
  test("create → assign → start → complete (blocked) → complete → verify", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const options = await api.options();
    const technician = options.People.find((p: any) => p.Detail === "Technician");
    expect(technician, "a technician exists in the seed").toBeTruthy();

    const created = await api.post("/work-orders", {
      Title: unique("E2E leaking tap"),
      Description: "Reported by the night security round.",
      BuildingId: building.Id,
      Priority: "high",
      ChecklistItems: [{ Title: "Isolate the water supply", Required: true }],
    });
    expect(created.status).toBe(201);
    const id = created.body.Summary.Id;
    expect(created.body.Summary.TaskNo).toMatch(/^WO-/);

    const assigned = await api.post(`/work-orders/${id}/assign`, { AssignedTo: technician.Id });
    expect(assigned.status).toBe(200);
    expect(assigned.body.Summary.Status).toBe("assigned");
    expect(assigned.body.Summary.AssignedTo).toBe(technician.Id);

    const started = await api.post(`/work-orders/${id}/start`, {});
    expect(started.body.Summary.Status).toBe("in_progress");

    const blocked = await api.post(`/work-orders/${id}/complete`, { Note: "done" });
    expect(blocked.status, "a required checklist item blocks completion").toBe(409);
    expect(JSON.stringify(blocked.body)).toContain("required checklist");

    const detail = await api.expectOk<any>("GET", `/work-orders/${id}`);
    const item = detail.Checklist[0];
    expect(item.Required).toBe(true);
    const ticked = await api.put(`/work-orders/${id}/checklist/${item.Id}`, { Done: true });
    expect(ticked.status).toBe(200);

    const completed = await api.post(`/work-orders/${id}/complete`, { Note: "Washer replaced" });
    expect(completed.status).toBe(200);
    expect(completed.body.Summary.Status).toBe("completed");
    expect(completed.body.Summary.CompletedAt).toBeTruthy();

    const verified = await api.post(`/work-orders/${id}/verify`, { Note: "Checked with the tenant" });
    expect(verified.body.Summary.Status).toBe("verified");
  });

  test("hold and resume", async () => {
    const api = await Api.as("facilityManager");
    const building = await api.firstBuilding();
    const created = await api.post("/work-orders", {
      Title: unique("E2E hold"),
      BuildingId: building.Id,
    });
    const id = created.body.Summary.Id;

    const started = await api.post(`/work-orders/${id}/start`, {});
    expect(started.body.Summary.Status).toBe("in_progress");

    const held = await api.post(`/work-orders/${id}/hold`, { Reason: "Waiting for the spare part" });
    expect(held.status).toBe(200);
    expect(held.body.Summary.Status).toBe("on_hold");
    expect(held.body.OnHoldReason).toContain("spare part");

    const resumed = await api.post(`/work-orders/${id}/resume`, {});
    expect(resumed.status).toBe(200);
    expect(resumed.body.Summary.Status).toBe("in_progress");
  });

  test("the overdue KPI equals the overdue list, and the dashboard agrees", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();

    // A work order that is already past its due date, so the count cannot be zero.
    await api.post("/work-orders", {
      Title: unique("E2E overdue"),
      BuildingId: building.Id,
      DueDate: dayOffset(-3),
    });

    const kpis = await api.expectOk<any>("GET", "/work-orders/kpis");
    const overdue = await api.expectOk<any>("GET", "/work-orders", {
      query: { Due: "overdue", Page: 1, PageSize: 5 },
    });
    expect(kpis.Overdue, "KPI equals the filtered list").toBe(overdue.Total);

    const dashboard = await api.expectOk<any>("GET", "/dashboard/summary");
    const card = dashboard.Kpis.find((k: any) => k.Key === "overdue_tasks");
    expect(card, "the dashboard has the overdue card").toBeTruthy();
    expect(card.Value, "the dashboard card equals Maintenance").toBe(kpis.Overdue);
  });

  test("a technician only sees and can only open their own work", async () => {
    const owner = await Api.as("owner");
    const building = await owner.firstBuilding();
    const options = await owner.options();
    const technician = options.People.find((p: any) => p.Detail === "Technician");

    const mine = await owner.post("/work-orders", {
      Title: unique("E2E for the technician"),
      BuildingId: building.Id,
      AssignedTo: technician.Id,
    });
    const someoneElse = await owner.post("/work-orders", {
      Title: unique("E2E not for the technician"),
      BuildingId: building.Id,
      // Assigned to the estate manager when there is one, otherwise left unassigned.
      AssignedTo: options.People.find((p: any) => p.Id !== technician.Id)?.Id,
    });
    const mineId = mine.body.Summary.Id;
    const otherId = someoneElse.body.Summary.Id;

    const tech = await Api.as("technician");
    const list = await tech.expectOk<any>("GET", "/work-orders", {
      query: { Mine: true, Page: 1, PageSize: 100 },
    });
    const ids = list.Items.map((row: any) => row.Id);
    expect(ids).toContain(mineId);
    expect(ids).not.toContain(otherId);

    const forbidden = await tech.get(`/work-orders/${otherId}`);
    expect(forbidden.status, "out of scope answers 404, not 403").toBe(404);

    const allowed = await tech.get(`/work-orders/${mineId}`);
    expect(allowed.status).toBe(200);
  });

  test("a viewer cannot create work orders", async () => {
    const viewer = await Api.as("viewer");
    const building = await viewer.firstBuilding();
    const attempt = await viewer.post("/work-orders", {
      Title: unique("E2E viewer attempt"),
      BuildingId: building.Id,
    });
    expect(attempt.status).toBe(403);
  });

  test("a work order list exports a CSV that a spreadsheet can open", async () => {
    const api = await Api.as("owner");
    const res = await fetch(`${process.env.E2E_APP_URL ?? "http://127.0.0.1:5143"}/api/v1/work-orders/export.csv`, {
      headers: { authorization: `Bearer ${api.token}` },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    const text = await res.text();
    expect(text.split("\n")[0]).toContain(",");
  });
});
