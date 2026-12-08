import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { query } from "./lib/db";

// Milestone L: Settings › Organisation (V053).

test.describe("Organisation settings", () => {
  test.afterEach(async () => {
    // Leave the shared database as other specs expect it.
    await query("DELETE FROM org_modules");
    await query("DELETE FROM numbering_formats");
  });

  test("a switched-off module disappears for every role: profile, API and message", async () => {
    const owner = await Api.as("owner");
    const fm = await Api.as("facilityManager");
    expect((await fm.get("/visitors")).status).toBe(200);

    const saved = await owner.put("/organisation/modules", { Items: [{ Key: "visitors", Enabled: false }] });
    expect(saved.status).toBe(200);
    expect(saved.body.find((m: any) => m.Key === "visitors").Enabled).toBe(false);

    const refused = await fm.get("/visitors");
    expect(refused.status).toBe(403);
    expect(refused.body.Message).toContain("switched off");
    const me = await fm.expectOk<any>("GET", "/auth/me");
    expect(me.Permissions.some((p: string) => p.startsWith("visitors."))).toBe(false);

    await owner.put("/organisation/modules", { Items: [{ Key: "visitors", Enabled: true }] });
    expect((await fm.get("/visitors")).status).toBe(200);
  });

  test("only an Owner changes modules; unknown modules are refused", async () => {
    const owner = await Api.as("owner");
    const fm = await Api.as("facilityManager");
    expect((await fm.get("/organisation/modules")).status).toBe(403);
    expect((await owner.put("/organisation/modules", { Items: [{ Key: "payroll", Enabled: false }] })).status).toBe(400);
  });

  test("a custom number format is used for new documents and can be reset", async () => {
    const owner = await Api.as("owner");
    const bad = await owner.put("/organisation/numbering", { DocType: "maintenance_tasks.task_no", Prefix: "1x", Pad: 5 });
    expect(bad.status).toBe(400);
    const clash = await owner.put("/organisation/numbering", { DocType: "visitors.visitor_no", Prefix: "WO", Pad: 5 });
    expect(clash.status, "another document already uses WO").toBe(400);

    const saved = await owner.put("/organisation/numbering", { DocType: "maintenance_tasks.task_no", Prefix: "MNT", Pad: 6 });
    expect(saved.status).toBe(200);
    const building = await owner.firstBuilding();
    const wo = await owner.post("/work-orders", { Title: "Numbered by the custom format", BuildingId: building.Id });
    expect(wo.status).toBe(201);
    expect(wo.body.Summary.TaskNo).toMatch(/^MNT-\d{6}$/);

    await owner.put("/organisation/numbering", { DocType: "maintenance_tasks.task_no", Reset: true });
    const back = await owner.post("/work-orders", { Title: "Back to the default", BuildingId: building.Id });
    expect(back.body.Summary.TaskNo).toMatch(/^WO-\d{5}$/);
  });

  test("branding: colour must be readable with white text; everyone can read it", async () => {
    const owner = await Api.as("owner");
    const tech = await Api.as("technician");
    const light = await owner.put("/organisation/branding", { DisplayName: "Pixous", AccentColor: "#ffff00" });
    expect(light.status).toBe(400);
    expect(light.body.FieldErrors.AccentColor).toContain("too light");
    const badGst = await owner.put("/organisation/branding", { DisplayName: "Pixous", AccentColor: "#1d4ed8", Gstin: "12345" });
    expect(badGst.status).toBe(400);

    const ok = await owner.put("/organisation/branding", { DisplayName: "Pixous Towers", AccentColor: "#1d4ed8", Gstin: "33ABCDE1234F1Z5" });
    expect(ok.status).toBe(200);
    const seen = await tech.expectOk<any>("GET", "/organisation/branding");
    expect(seen.DisplayName).toBe("Pixous Towers");
    expect(seen.AccentColor).toBe("#1d4ed8");
    expect((await tech.put("/organisation/branding", { DisplayName: "Hacked" })).status).toBe(403);
  });
});
