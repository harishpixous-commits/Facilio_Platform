import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { scalar } from "./lib/db";
import { dayOffset, unique } from "./lib/env";

// Milestone F requirements: a scorecard, delete only for a vendor never used, and
// a contract that was renewed stops alerting when it expires.

test.describe("Vendors and contracts", () => {
  test("a vendor that was never used can be deleted", async () => {
    const api = await Api.as("owner");
    const created = await api.post("/vendors", { Name: unique("E2E Unused vendor"), ServiceType: "cleaning" });
    expect(created.status).toBe(201);

    const record = await api.expectOk<any>("GET", `/vendors/${created.body.Id}`);
    expect(record.Score, "the vendor has a scorecard").toBeTruthy();
    expect(Number(record.Score.WorkOrders)).toBe(0);

    const removed = await api.del(`/vendors/${created.body.Id}`);
    expect(removed.status).toBe(200);
  });

  test("a vendor with work cannot be deleted", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const vendor = await api.post("/vendors", { Name: unique("E2E Busy vendor"), ServiceType: "hvac" });

    await api.post("/work-orders", {
      Title: unique("E2E vendor job"),
      BuildingId: building.Id,
      VendorId: vendor.body.Id,
    });

    const refused = await api.del(`/vendors/${vendor.body.Id}`);
    expect(refused.status, "history must be kept").toBeGreaterThanOrEqual(400);
    expect(refused.status).toBeLessThan(500);
  });

  test("a contract alerts before it expires, and stops alerting once renewed", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const vendor = await api.post("/vendors", { Name: unique("E2E Lift AMC vendor"), ServiceType: "lifts" });

    const contract = await api.post("/contracts", {
      VendorId: vendor.body.Id,
      Title: unique("E2E Lift AMC"),
      ContractType: "amc",
      BuildingId: building.Id,
      StartDate: dayOffset(-300),
      EndDate: dayOffset(30),
      AnnualCost: 120000,
      NoticeDays: 30,
    });
    expect(contract.status, JSON.stringify(contract.body)).toBe(201);
    const contractId = contract.body.Id;

    await api.runJob("assets.expiry");
    const alertsBefore = await scalar<number>(
      "SELECT COUNT(1) FROM notifications WHERE entity_id = ?", [contractId],
    );
    expect(alertsBefore, "the expiring contract raises an alert").toBeGreaterThan(0);

    const renewed = await api.post(`/contracts/${contractId}/renew`, {
      EndDate: dayOffset(365),
      AnnualCost: 130000,
    });
    expect([200, 201]).toContain(renewed.status);

    await api.runJob("assets.expiry");
    const alertsAfter = await scalar<number>(
      "SELECT COUNT(1) FROM notifications WHERE entity_id = ?", [contractId],
    );
    expect(alertsAfter, "a renewed contract does not alert again").toBe(alertsBefore);
  });
});
