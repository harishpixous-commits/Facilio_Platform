import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { query } from "./lib/db";

// Recurring inspections (V055, owner question 14): a template repeats on a schedule;
// the inspections.recurring job creates each occurrence once for the default inspector.

/** The organisation's today (the demo organisation is on India time). */
function istToday(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

function addDays(day: string, n: number): string {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

test.describe("Recurring inspections", () => {
  test("a weekly template creates today's inspection once, for its inspector", async () => {
    const fm = await Api.as("facilityManager");
    const owner = await Api.as("owner");
    const building = await fm.firstBuilding();
    const technician = (await fm.options()).People.find((p: any) => p.Detail === "Technician");
    const name = `Weekly fire round ${Date.now()}`;
    const today = istToday();

    const saved = await fm.post("/inspection-templates", {
      Name: name, BuildingId: building.Id, Active: true, Items: [{ Title: "Extinguishers charged", Required: true }],
      RepeatUnit: "week", RepeatEvery: 1, RepeatStart: today, RepeatTime: "09:00", LeadDays: 2, DefaultInspectorId: technician.Id,
    });
    expect(saved.status, saved.text.slice(0, 300)).toBe(201);
    expect(saved.body.NextDue.slice(0, 10)).toBe(today);
    expect(saved.body.DefaultInspectorName).toBeTruthy();

    await owner.runJob("inspections.recurring");
    const runs = await query<{ occurrence_date: string; inspector_id: string }>(
      "SELECT DATE_FORMAT(occurrence_date, '%Y-%m-%d') AS occurrence_date, inspector_id FROM inspection_runs WHERE template_id = ?",
      [saved.body.Id]);
    expect(runs).toHaveLength(1);
    expect(runs[0].occurrence_date).toBe(today);
    expect(runs[0].inspector_id).toBe(technician.Id);
    const [tpl] = await query<{ next_due: string }>(
      "SELECT DATE_FORMAT(next_due, '%Y-%m-%d') AS next_due FROM inspection_templates WHERE id = ?", [saved.body.Id]);
    expect(tpl.next_due).toBe(addDays(today, 7));

    await owner.runJob("inspections.recurring");
    const again = await query("SELECT id FROM inspection_runs WHERE template_id = ?", [saved.body.Id]);
    expect(again, "a second run creates nothing twice").toHaveLength(1);

    // Inactive templates stop repeating.
    const paused = await fm.put(`/inspection-templates/${saved.body.Id}`, {
      Name: name, BuildingId: building.Id, Active: false, Items: [{ Title: "Extinguishers charged", Required: true }],
      RepeatUnit: "week", RepeatEvery: 1, RepeatStart: today, LeadDays: 2, DefaultInspectorId: technician.Id,
    });
    expect(paused.status).toBe(200);
    expect(paused.body.NextDue).toBeNull();
  });

  test("a schedule needs a building, a first date and a lead time shorter than the period", async () => {
    const fm = await Api.as("facilityManager");
    const building = await fm.firstBuilding();
    const base = { Name: `Daily check ${Date.now()}`, Active: true, Items: [{ Title: "Doors locked", Required: true }] };

    const noBuilding = await fm.post("/inspection-templates", { ...base, RepeatUnit: "day", RepeatEvery: 1, RepeatStart: istToday() });
    expect(noBuilding.status).toBe(400);
    expect(noBuilding.body.FieldErrors.buildingId).toBeTruthy();

    const longLead = await fm.post("/inspection-templates", {
      ...base, BuildingId: building.Id, RepeatUnit: "week", RepeatEvery: 1, RepeatStart: istToday(), LeadDays: 7,
    });
    expect(longLead.status).toBe(400);
    expect(longLead.body.FieldErrors.leadDays).toContain("fewer than 7");

    const noStart = await fm.post("/inspection-templates", { ...base, BuildingId: building.Id, RepeatUnit: "month", RepeatEvery: 1 });
    expect(noStart.status).toBe(400);
    expect(noStart.body.FieldErrors.repeatStart).toBeTruthy();
  });
});
