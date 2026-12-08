import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { unique } from "./lib/env";

// INV requirements from doc 07: receive, transfer (too much is refused), reserve,
// issue and return stock on a work order, a purchase request above the approval
// limit, then a purchase order with a partial and a full receipt.

let storeA = "";
let storeB = "";
let itemId = "";

test.describe("Inventory and purchasing", () => {
  test("receive stock, transfer it, and refuse a transfer larger than the store holds", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();

    const a = await api.post("/inventory/stores", {
      Code: unique("E2E-A").slice(-10),
      Name: unique("E2E store A"),
      BuildingId: building.Id,
    });
    const b = await api.post("/inventory/stores", {
      Code: unique("E2E-B").slice(-10),
      Name: unique("E2E store B"),
      BuildingId: building.Id,
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    storeA = a.body.Id;
    storeB = b.body.Id;

    const item = await api.post("/inventory/items", {
      Name: unique("E2E bearing"),
      Unit: "pcs",
      UnitCost: 250,
      ReorderLevel: 2,
      ReorderQty: 10,
      OpeningStoreId: storeA,
      OpeningQuantity: 10,
    });
    expect(item.status).toBe(201);
    itemId = item.body.Item.Id;
    expect(Number(item.body.Item.OnHand)).toBe(10);

    const moved = await api.post(`/inventory/items/${itemId}/stock`, {
      Kind: "transfer",
      StoreId: storeA,
      ToStoreId: storeB,
      Quantity: 5,
    });
    expect(moved.status).toBe(200);

    const tooMany = await api.post(`/inventory/items/${itemId}/stock`, {
      Kind: "transfer",
      StoreId: storeA,
      ToStoreId: storeB,
      Quantity: 999,
    });
    expect(tooMany.status, "moving more than the store holds is refused").toBe(409);
    expect(JSON.stringify(tooMany.body)).toContain("Only");
  });

  test("reserve, issue and return a part on a work order", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();

    const wo = await api.post("/work-orders", {
      Title: unique("E2E fit a bearing"),
      BuildingId: building.Id,
    });
    const woId = wo.body.Summary.Id;

    const reserved = await api.post(`/work-orders/${woId}/parts`, {
      ItemId: itemId,
      StoreId: storeA,
      Quantity: 2,
    });
    expect(reserved.status, JSON.stringify(reserved.body)).toBe(200);
    const part = reserved.body.Parts.at(-1);
    expect(part, "the part is on the work order").toBeTruthy();

    const issued = await api.post(`/work-orders/${woId}/parts/${part.Id}/issue`, { Quantity: 2 });
    expect(issued.status).toBe(200);

    const returned = await api.post(`/work-orders/${woId}/parts/${part.Id}/return`, { Quantity: 1 });
    expect(returned.status).toBe(200);

    const detail = await api.expectOk<any>("GET", `/work-orders/${woId}`);
    const row = detail.Parts.find((p: any) => p.Id === part.Id);
    expect(Number(row.IssuedQty), "two parts were issued").toBe(2);
    expect(Number(row.ReturnedQty), "one came back").toBe(1);
    expect(Number(row.Cost), "the work order carries only the part that stayed").toBe(250);
  });

  test("a purchase request above the limit needs a second person, then becomes an order that can be received in parts", async () => {
    const requester = await Api.as("owner");
    const approver = await Api.as("admin");
    const building = await requester.firstBuilding();

    const vendor = await requester.post("/vendors", {
      Name: unique("E2E Purchasing vendor"),
      ServiceType: "supply",
    });
    expect(vendor.status).toBe(201);
    const vendorId = vendor.body.Id;

    const pr = await requester.post("/inventory/purchase-requests", {
      BuildingId: building.Id,
      StoreId: storeA,
      Reason: unique("E2E compressor rebuild"),
      Lines: [{ ItemId: itemId, Quantity: 2, UnitCost: 20000, Unit: "pcs" }],
    });
    expect(pr.status).toBe(201);
    const prId = pr.body.Request.Id;
    expect(Number(pr.body.Request.TotalEstimate), "the request is above the approval limit").toBeGreaterThan(25000);

    const submitted = await requester.post(`/inventory/purchase-requests/${prId}/submit`, {});
    expect(submitted.status).toBe(200);

    const selfApprove = await requester.post(`/inventory/purchase-requests/${prId}/decide`, { Decision: "approved" });
    expect(selfApprove.status, "the requester cannot approve their own request").toBe(403);

    const approved = await approver.post(`/inventory/purchase-requests/${prId}/decide`, { Decision: "approved" });
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);

    const po = await requester.post(`/inventory/purchase-requests/${prId}/order`, {
      VendorId: vendorId,
      StoreId: storeA,
      TaxPercent: 18,
    });
    expect([200, 201]).toContain(po.status);
    const poId = po.body.Order.Id;
    const order = await requester.expectOk<any>("GET", `/inventory/purchase-orders/${poId}`);
    const line = order.Lines[0];

    const sent = await requester.post(`/inventory/purchase-orders/${poId}/send`, {});
    expect([200, 201]).toContain(sent.status);

    const partial = await requester.post(`/inventory/purchase-orders/${poId}/receive`, {
      Lines: [{ PoLineId: line.Id, Quantity: Number(line.Quantity) / 2 }],
      Note: "Half delivered",
    });
    expect(partial.status, JSON.stringify(partial.body)).toBe(200);
    const afterPartial = await requester.expectOk<any>("GET", `/inventory/purchase-orders/${poId}`);
    expect(afterPartial.Order.Status).toContain("partial");

    const rest = Number(line.Quantity) - Number(line.Quantity) / 2;
    const full = await requester.post(`/inventory/purchase-orders/${poId}/receive`, {
      Lines: [{ PoLineId: line.Id, Quantity: rest }],
      Note: "Balance delivered",
    });
    expect(full.status, JSON.stringify(full.body)).toBe(200);
    const afterFull = await requester.expectOk<any>("GET", `/inventory/purchase-orders/${poId}`);
    expect(afterFull.Order.Status).toBe("received");
  });

  test("the reorder job runs and is safe to re-run", async () => {
    const api = await Api.as("owner");
    await api.runJob("inventory.reorder");
    await api.runJob("inventory.reorder");
  });
});
