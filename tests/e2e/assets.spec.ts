import { expect, test } from "@playwright/test";
import { Api, call } from "./lib/api";
import { unique } from "./lib/env";

// AST requirements from doc 07: create, hierarchy and cycle guard, meter readings
// (a reading lower than the last is refused), a threshold raises a work order,
// QR label and the public scan request.

async function createAsset(api: Api, buildingId: string, name: string, parentId?: string) {
  const res = await api.post("/assets", { Name: name, BuildingId: buildingId, ParentId: parentId });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.Asset.Id as string;
}

test.describe("Assets", () => {
  test("hierarchy: a parent may not be moved under its own child", async () => {
    const api = await Api.as("facilityManager");
    const building = await api.firstBuilding();

    const parent = await createAsset(api, building.Id, unique("E2E Chiller"));
    const child = await createAsset(api, building.Id, unique("E2E Chiller pump"), parent);

    const detail = await api.expectOk<any>("GET", `/assets/${parent}`);
    const cycle = await api.put(`/assets/${parent}`, {
      Name: detail.Asset.Name,
      BuildingId: building.Id,
      ParentId: child,
    });
    expect(cycle.status, "a cycle is refused").toBeGreaterThanOrEqual(400);
    expect(cycle.status).toBeLessThan(500);
  });

  test("a meter refuses a reading lower than the last one", async () => {
    const api = await Api.as("facilityManager");
    const building = await api.firstBuilding();
    const assetId = await createAsset(api, building.Id, unique("E2E DG set"));

    await api.post(`/assets/${assetId}/meters`, { Name: "Run hours", Unit: "h" });
    const detail = await api.expectOk<any>("GET", `/assets/${assetId}`);
    const meter = detail.Meters.find((m: any) => m.Name === "Run hours");
    expect(meter, "the meter was saved").toBeTruthy();

    const first = await api.post(`/meters/${meter.Id}/readings`, { Value: 100 });
    expect([200, 201]).toContain(first.status);

    const lower = await api.post(`/meters/${meter.Id}/readings`, { Value: 50 });
    expect(lower.status, "a lower cumulative reading is refused").toBe(400);

    const higher = await api.post(`/meters/${meter.Id}/readings`, { Value: 150 });
    expect([200, 201]).toContain(higher.status);
  });

  test("crossing a meter threshold raises a preventive work order", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const assetId = await createAsset(api, building.Id, unique("E2E Compressor"));

    await api.post(`/assets/${assetId}/meters`, { Name: "Run hours", Unit: "h" });
    const detail = await api.expectOk<any>("GET", `/assets/${assetId}`);
    const meter = detail.Meters.find((m: any) => m.Name === "Run hours");

    const plan = await api.post("/pm-plans", {
      Title: unique("E2E 500-hour service"),
      BuildingId: building.Id,
      AssetId: assetId,
      TriggerType: "meter",
      MeterId: meter.Id,
      MeterInterval: 100,
      LeadDays: 0,
      Active: true,
    });
    expect(plan.status).toBe(201);

    await api.post(`/meters/${meter.Id}/readings`, { Value: 50 });
    const crossing = await api.post(`/meters/${meter.Id}/readings`, { Value: 160 });
    expect([200, 201]).toContain(crossing.status);
    expect(crossing.body.RaisedWorkOrders.length, "a work order is raised at the threshold").toBeGreaterThan(0);
  });

  test("a QR label opens a public page and the public can report a problem", async () => {
    const api = await Api.as("facilityManager");
    const building = await api.firstBuilding();
    const assetId = await createAsset(api, building.Id, unique("E2E Lift"));

    const qr = await api.post(`/assets/${assetId}/qr`, {});
    expect(qr.status).toBe(200);
    const token = qr.body.QrToken ?? qr.body.Token;
    expect(token, "a QR token is issued").toBeTruthy();

    const publicInfo = await call("GET", `/public/assets/${token}`);
    expect(publicInfo.status, "the public page answers without signing in").toBe(200);
    expect(JSON.stringify(publicInfo.body)).toContain("Lift");

    const request = await call("POST", `/public/assets/${token}/requests`, {
      body: { Description: "The lift door will not close.", Name: "Tenant", Phone: "9876543210" },
    });
    expect([200, 201]).toContain(request.status);
    expect(request.body.Reference).toBeTruthy();

    // A bot is told nothing: the honeypot accepts the post silently and stores nothing.
    const bot = await call("POST", `/public/assets/${token}/requests`, {
      body: { Description: "buy cheap watches", Website: "http://spam.example" },
    });
    expect(bot.status).toBeLessThan(500);
    expect(bot.body.Reference, "no real reference is issued").toBe("-");

    const inbox = await api.expectOk<any>("GET", "/work-orders", {
      query: { Search: "buy cheap watches", Page: 1, PageSize: 5 },
    });
    expect(inbox.Total, "the spam never became work").toBe(0);
  });
});
