import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { query } from "./lib/db";
import { unique } from "./lib/env";

// Owner-question defaults: parts used on an asset (Q9), emailing a purchase order
// (Q12) and alert emails / digests (Q17, V057). The test environment has no
// outgoing mail, so the email paths are checked for their "not set up" behaviour.

test.describe("Maintenance defaults", () => {
  test("an asset lists the parts issued on its work orders, net of returns (Q9)", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const store = await api.post("/inventory/stores", { Code: unique("E2E-P").slice(-10), Name: unique("E2E parts store"), BuildingId: building.Id });
    expect(store.status).toBe(201);
    const item = await api.post("/inventory/items", {
      Name: unique("E2E V-belt"), Unit: "pcs", UnitCost: 400, OpeningStoreId: store.body.Id, OpeningQuantity: 10,
    });
    expect(item.status).toBe(201);
    const asset = await api.post("/assets", { Name: unique("E2E pump"), BuildingId: building.Id, Status: "active", Criticality: "medium" });
    expect(asset.status, asset.text.slice(0, 300)).toBe(201);
    const assetId = asset.body.Asset?.Id ?? asset.body.Id;

    const wo = await api.post("/work-orders", { Title: unique("E2E belt change"), BuildingId: building.Id, AssetId: assetId });
    const woId = wo.body.Summary.Id;
    const reserved = await api.post(`/work-orders/${woId}/parts`, { ItemId: item.body.Item.Id, StoreId: store.body.Id, Quantity: 3 });
    const part = reserved.body.Parts.at(-1);
    await api.post(`/work-orders/${woId}/parts/${part.Id}/issue`, { Quantity: 3 });
    await api.post(`/work-orders/${woId}/parts/${part.Id}/return`, { Quantity: 1 });

    const detail = await api.expectOk<any>("GET", `/assets/${assetId}`);
    const used = detail.Parts.find((p: any) => p.ItemId === item.body.Item.Id);
    expect(used, "the part is listed on the asset").toBeTruthy();
    expect(Number(used.Quantity)).toBe(2);
    expect(Number(used.Cost)).toBe(800);
    expect(used.WorkOrders).toBe(1);
  });

  test("a purchase order cannot be emailed while outgoing mail is not set up (Q12)", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const store = await api.post("/inventory/stores", { Code: unique("E2E-M").slice(-10), Name: unique("E2E mail store"), BuildingId: building.Id });
    const vendor = await api.post("/vendors", { Name: unique("E2E mail vendor"), ServiceType: "supply", Email: "orders@example.com" });
    const po = await api.post("/inventory/purchase-orders", {
      VendorId: vendor.body.Id, StoreId: store.body.Id, TaxPercent: 18,
      Lines: [{ Description: "Belt & pulley <set>", Quantity: 1, Unit: "pcs", UnitCost: 500 }],
    });
    expect(po.status, po.text.slice(0, 300)).toBe(201);
    expect(po.body.CanEmail).toBe(false);
    expect(po.body.EmailBlockedReason).toContain("Outgoing mail is not set up");

    const refused = await api.post(`/inventory/purchase-orders/${po.body.Order.Id}/send`, { Email: true });
    expect(refused.status).toBe(409);
    const stillDraft = await api.expectOk<any>("GET", `/inventory/purchase-orders/${po.body.Order.Id}`);
    expect(stillDraft.Order.Status).toBe("draft");

    const sent = await api.post(`/inventory/purchase-orders/${po.body.Order.Id}/send`);
    expect(sent.status, "marking as sent without a body still works").toBe(200);
    expect(sent.body.Order.Status).toBe("sent");
  });

  test("new alerts are queued for email and skipped when mail is not set up (Q17)", async () => {
    const owner = await Api.as("owner");
    const [user] = await query<{ id: string; org_id: string }>("SELECT id, org_id FROM users WHERE email = 'demo.tech@facilio.dev'");
    const title = unique("E2E email alert");
    await query("INSERT INTO notifications (id, org_id, user_id, category, title, created_at) VALUES (UUID(), ?, ?, 'maintenance', ?, UTC_TIMESTAMP(6))",
      [user.org_id, user.id, title]);
    const [before] = await query<{ email_state: string }>("SELECT email_state FROM notifications WHERE title = ?", [title]);
    expect(before.email_state).toBe("pending");

    await owner.runJob("notifications.email");
    const [after] = await query<{ email_state: string }>("SELECT email_state FROM notifications WHERE title = ?", [title]);
    expect(after.email_state).toBe("skipped");
  });
});
