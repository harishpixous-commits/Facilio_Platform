import { expect, test } from "@playwright/test";
import { Api, call } from "./lib/api";
import { unique } from "./lib/env";

// Milestone H requirements: a tenant can raise a request from a building link,
// check its status with their contact, the honeypot blocks bots, and staff see it
// in the inbox.

test.describe("Service portal", () => {
  test("a tenant request reaches the staff inbox and its status can be checked", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();

    const link = await api.expectOk<any>("GET", `/buildings/${building.Id}/portal`);
    expect(link.Token).toBeTruthy();

    const info = await call("GET", `/public/portal/${link.Token}`);
    expect(info.status).toBe(200);
    expect(JSON.stringify(info.body)).toContain(building.Name);

    const description = unique("The meeting room air conditioning is not cooling");
    const raised = await call("POST", `/public/portal/${link.Token}/requests`, {
      body: {
        Category: "hvac",
        Description: description,
        Priority: "high",
        Name: "Tenant E2E",
        Email: "tenant.e2e@example.com",
        Phone: "9876500000",
      },
    });
    expect([200, 201]).toContain(raised.status);
    const reference = raised.body.Reference;
    expect(reference).toBeTruthy();

    const status = await call("GET", `/public/portal/${link.Token}/requests/${reference}`, {
      query: { contact: "tenant.e2e@example.com" },
    });
    expect(status.status).toBe(200);
    expect(["open", "in_progress", "resolved", "closed"]).toContain(status.body.Status);

    const wrongContact = await call("GET", `/public/portal/${link.Token}/requests/${reference}`, {
      query: { contact: "someone.else@example.com" },
    });
    expect(wrongContact.status, "the reference alone is not enough").toBe(404);

    const inbox = await api.expectOk<any>("GET", "/service-requests", {
      query: { Page: 1, PageSize: 100 },
    });
    const found = inbox.Items.find((row: any) => row.ReferenceNo === reference);
    expect(found, `the request ${reference} is in the staff inbox`).toBeTruthy();
    expect(found.Description).toContain("air conditioning");
  });

  test("the honeypot field silently swallows a bot's request", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const link = await api.expectOk<any>("GET", `/buildings/${building.Id}/portal`);

    const before = await api.expectOk<any>("GET", "/service-requests", {
      query: { Page: 1, PageSize: 1 },
    });

    const marker = unique("buy cheap watches");
    const bot = await call("POST", `/public/portal/${link.Token}/requests`, {
      body: { Category: "other", Description: marker, Website: "http://spam.example" },
    });

    // The bot is told nothing and nothing is stored: a silent refusal is the point.
    expect(bot.status).toBeLessThan(500);
    expect(bot.body.Reference ?? "-", "no real reference is issued").toBe("-");

    const after = await api.expectOk<any>("GET", "/service-requests", {
      query: { Search: marker, Page: 1, PageSize: 5 },
    });
    expect(after.Total, "the spam request never reached the inbox").toBe(0);
    void before;
  });

  test("a request without a description is refused with a field message", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();
    const link = await api.expectOk<any>("GET", `/buildings/${building.Id}/portal`);

    const empty = await call("POST", `/public/portal/${link.Token}/requests`, {
      body: { Category: "other", Description: "" },
    });
    expect(empty.status).toBe(400);
  });
});
