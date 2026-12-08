import { expect, test } from "@playwright/test";
import { Api, items } from "./lib/api";
import { query } from "./lib/db";
import { unique } from "./lib/env";

// SLA clock on hold (V056, owner question 7, default on).

test.describe("SLA clock on hold", () => {
  test.afterEach(async () => {
    await query("DELETE FROM maintenance_settings"); // back to the default (on)
  });

  test("on hold the SLA pauses; resuming moves resolve-by later by the time on hold", async () => {
    const fm = await Api.as("facilityManager");
    const building = await fm.firstBuilding();
    expect((await fm.expectOk<any>("GET", "/cmms/settings")).PauseSlaOnHold).toBe(true);

    const created = await fm.post("/work-orders", { Title: unique("E2E SLA pause"), BuildingId: building.Id, Priority: "high" });
    expect(created.status).toBe(201);
    const id = created.body.Summary.Id;
    expect(created.body.Summary.SlaDueAt).toBeTruthy();
    await fm.post(`/work-orders/${id}/start`, {});

    const held = await fm.post(`/work-orders/${id}/hold`, { Reason: "Waiting for the relay" });
    expect(held.body.Summary.SlaState).toBe("paused");
    expect(held.body.Summary.OnHoldSince).toBeTruthy();

    // 60 minutes on hold, and the resolve-by time already passed: not overdue while paused.
    await query(
      "UPDATE maintenance_tasks SET on_hold_since = on_hold_since - INTERVAL 60 MINUTE, sla_due_at = UTC_TIMESTAMP(6) - INTERVAL 5 MINUTE WHERE id = ?", [id]);
    const overdue = items(await fm.expectOk<any>("GET", "/work-orders", { query: { due: "overdue", pageSize: 50 } }));
    expect(overdue.some((w: any) => w.Id === id)).toBe(false);

    const [{ due: before }] = await query<{ due: Date }>("SELECT sla_due_at AS due FROM maintenance_tasks WHERE id = ?", [id]);
    const resumed = await fm.post(`/work-orders/${id}/resume`, {});
    expect(resumed.status).toBe(200);
    expect(resumed.body.Summary.OnHoldSince).toBeNull();
    expect(resumed.body.Summary.HeldMinutes).toBeGreaterThanOrEqual(60);
    expect(resumed.body.Summary.HeldMinutes).toBeLessThanOrEqual(62);
    const [{ due: after }] = await query<{ due: Date }>("SELECT sla_due_at AS due FROM maintenance_tasks WHERE id = ?", [id]);
    const moved = (new Date(after).getTime() - new Date(before).getTime()) / 60_000;
    expect(moved).toBeGreaterThanOrEqual(60);
    expect(moved).toBeLessThanOrEqual(62);
  });

  test("with the setting off the clock keeps running; only Owner and Admin may change it", async () => {
    const fm = await Api.as("facilityManager");
    const owner = await Api.as("owner");
    const technician = await Api.as("technician");
    expect((await technician.put("/cmms/settings", { PauseSlaOnHold: false })).status).toBe(403);
    expect((await fm.put("/cmms/settings", { PauseSlaOnHold: false })).status, "facility managers may only view it").toBe(403);

    const off = await owner.put("/cmms/settings", { PauseSlaOnHold: false });
    expect(off.status).toBe(200);
    expect(off.body.PauseSlaOnHold).toBe(false);

    const building = await fm.firstBuilding();
    const created = await fm.post("/work-orders", { Title: unique("E2E SLA running"), BuildingId: building.Id, Priority: "high" });
    const id = created.body.Summary.Id;
    await fm.post(`/work-orders/${id}/start`, {});
    const held = await fm.post(`/work-orders/${id}/hold`, { Reason: "Tenant asked to wait" });
    expect(held.body.Summary.OnHoldSince).toBeNull();
    expect(held.body.Summary.SlaState).not.toBe("paused");

    const before = held.body.Summary.SlaDueAt;
    const resumed = await fm.post(`/work-orders/${id}/resume`, {});
    expect(resumed.body.Summary.SlaDueAt).toBe(before);
    expect(resumed.body.Summary.HeldMinutes).toBe(0);
  });
});
