import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { unique } from "./lib/env";

// Milestone I: the badge is live, a notification opens its record, marking read
// clears the badge, and every role can edit their own channel settings.

test.describe("Notifications", () => {
  test("assigning work raises an unread alert for the technician, which can be marked read", async () => {
    const owner = await Api.as("owner");
    const tech = await Api.as("technician");
    const building = await owner.firstBuilding();
    const options = await owner.options();
    const technician = options.People.find((p: any) => p.Detail === "Technician");

    const before = await tech.expectOk<any>("GET", "/notifications/unread-count");

    await owner.post("/work-orders", {
      Title: unique("E2E notify this technician"),
      BuildingId: building.Id,
      AssignedTo: technician.Id,
    });

    const after = await tech.expectOk<any>("GET", "/notifications/unread-count");
    expect(after.Count, "the badge counts the new alert").toBeGreaterThan(before.Count);

    const inbox = await tech.expectOk<any>("GET", "/notifications", { query: { Page: 1, PageSize: 10 } });
    const alert = inbox.Items.find((n: any) => n.Title === "New work order" || n.Title === "Work order assigned");
    expect(alert, "the alert is in the inbox").toBeTruthy();
    expect(alert.EntityId ?? alert.EntityType, "the alert points at its record").toBeTruthy();

    const marked = await tech.post("/notifications/read", { Ids: [alert.Id] });
    expect(marked.status).toBe(200);

    const cleared = await tech.expectOk<any>("GET", "/notifications/unread-count");
    expect(cleared.Count).toBe(after.Count - 1);
  });

  test("marking everything read empties the badge", async () => {
    const api = await Api.as("facilityManager");
    const res = await api.post("/notifications/read-all", {});
    expect(res.status).toBe(200);
    const count = await api.expectOk<any>("GET", "/notifications/unread-count");
    expect(count.Count).toBe(0);
  });

  test("every role can read and save its own channel preferences", async () => {
    for (const role of ["owner", "facilityManager", "accountant", "technician", "viewer"] as const) {
      const api = await Api.as(role);
      const current = await api.expectOk<any[]>("GET", "/notifications/preferences");
      expect(current.length, `${role} has preferences`).toBeGreaterThan(0);

      const saved = await api.put("/notifications/preferences", {
        Items: [
          { Category: "maintenance", Email: false, Sms: false, Push: true, InApp: true },
          { Category: "payments", Email: true, Sms: false, Push: false, InApp: true },
        ],
      });
      expect(saved.status, `save preferences as ${role}`).toBe(200);

      const reread = await api.expectOk<any[]>("GET", "/notifications/preferences");
      const maintenance = reread.find((p) => p.Category === "maintenance");
      expect(maintenance.Email, "the choice is stored").toBe(false);
    }
  });

  test("the digest setting is stored", async () => {
    const api = await Api.as("owner");
    const saved = await api.put("/notifications/settings", { Digest: "weekly" });
    expect(saved.status).toBe(200);
    const settings = await api.expectOk<any>("GET", "/notifications/settings");
    expect(JSON.stringify(settings)).toContain("weekly");

    await api.put("/notifications/settings", { Digest: "instant" });
  });
});
