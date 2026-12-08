import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { query } from "./lib/db";
import { unique } from "./lib/env";

// Milestone J: visitors and room booking.

/** Tomorrow at a local hour in India (the demo organisation's zone), as UTC ISO. */
function tomorrowAtIst(hour: number, minute = 0): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60000);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1, hour, minute));
  return new Date(d.getTime() - 330 * 60000).toISOString();
}

test.describe("Visitors", () => {
  test("register, check in (host told), check out; actions follow the status", async () => {
    const desk = await Api.as("facilityManager");
    const owner = await Api.as("owner");
    const options = await desk.expectOk<any>("GET", "/visitors/options");
    const name = unique("E2E Guest");
    const created = await desk.post("/visitors", {
      FullName: name, BuildingId: options.Buildings[0].Id, HostUserId: owner.profile.Id,
      ExpectedAt: new Date(Date.now() + 3600_000).toISOString(), Phone: "+91 98450 12345",
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.Status).toBe("expected");
    expect(created.body.Actions).toEqual(["check_in", "cancel"]);
    expect(created.body.VisitorNo).toMatch(/^VIS-/);

    const inside = await desk.post(`/visitors/${created.body.Id}/check-in`, {});
    expect(inside.status).toBe(200);
    expect(inside.body.Status).toBe("checked_in");
    const told = await query("SELECT 1 FROM notifications WHERE user_id = ? AND title = ?", [owner.profile.Id, `${name} has arrived`]);
    expect(told.length, "the host is told").toBe(1);

    const again = await desk.post(`/visitors/${created.body.Id}/check-in`, {});
    expect(again.status, "cannot check in twice").toBe(409);
    const out = await desk.post(`/visitors/${created.body.Id}/check-out`, {});
    expect(out.body.Status).toBe("checked_out");
  });

  test("validation: name, building, phone, a visit in the past", async () => {
    const desk = await Api.as("facilityManager");
    const bad = await desk.post("/visitors", { FullName: "", Phone: "12", ExpectedAt: new Date(Date.now() - 86400_000).toISOString() });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.FieldErrors)).toEqual(expect.arrayContaining(["FullName", "BuildingId", "Phone", "ExpectedAt"]));
  });

  test("cancel needs a reason; the public pass hides contact details", async () => {
    const desk = await Api.as("facilityManager");
    const options = await desk.expectOk<any>("GET", "/visitors/options");
    const v = await desk.post("/visitors", {
      FullName: unique("E2E Pass"), BuildingId: options.Buildings[0].Id, HostName: "Front office",
      ExpectedAt: new Date(Date.now() + 7200_000).toISOString(), Phone: "+91 90000 11111", Email: "guest@example.com",
    });
    expect((await desk.post(`/visitors/${v.body.Id}/cancel`, {})).status).toBe(400);

    const pass = await fetch(`${process.env.E2E_APP_URL ?? "http://127.0.0.1:5143"}/api/v1/public/visit/${v.body.BadgeToken}`);
    expect(pass.status).toBe(200);
    const text = await pass.text();
    expect(text).toContain(v.body.VisitorNo);
    expect(text).not.toContain("90000");
    expect(text).not.toContain("guest@example.com");

    expect((await desk.post(`/visitors/${v.body.Id}/cancel`, { Reason: "Moved to Friday" })).body.Status).toBe("cancelled");
  });

  test("an accountant sees only guests they host and cannot check anyone in", async () => {
    const accountant = await Api.as("accountant");
    const desk = await Api.as("facilityManager");
    const options = await desk.expectOk<any>("GET", "/visitors/options");
    const theirs = await desk.post("/visitors", { FullName: unique("E2E Desk guest"), BuildingId: options.Buildings[0].Id, HostName: "Reception" });
    const mine = await accountant.post("/visitors", { FullName: unique("E2E Auditor"), BuildingId: options.Buildings[0].Id });
    expect(mine.status, JSON.stringify(mine.body)).toBe(201);
    expect(mine.body.HostUserId, "hosts their own guest by default").toBe(accountant.profile.Id);

    const list = await accountant.expectOk<any>("GET", "/visitors", { query: { view: "history" } });
    const ids = list.Items.map((x: any) => x.Id);
    expect(ids).toContain(mine.body.Id);
    expect(ids).not.toContain(theirs.body.Id);
    expect((await accountant.get(`/visitors/${theirs.body.Id}`)).status).toBe(404);
    expect((await accountant.post(`/visitors/${mine.body.Id}/check-in`, {})).status).toBe(403);
  });

  test("a technician has no visitor access", async () => {
    const tech = await Api.as("technician");
    expect((await tech.get("/visitors")).status).toBe(403);
  });
});

test.describe("Room booking", () => {
  test("book, refuse a clash, over capacity, out of hours and too long; cancel", async () => {
    const fm = await Api.as("facilityManager");
    const building = await fm.firstBuilding();
    const room = await fm.post("/booking-resources", {
      BuildingId: building.Id, Name: unique("E2E Room"), Kind: "meeting_room", Capacity: 4, OpenFrom: "08:00", OpenTo: "20:00", MaxHours: 3,
    });
    expect(room.status, JSON.stringify(room.body)).toBe(201);
    const id = room.body.Id;

    const booked = await fm.post("/bookings", { ResourceId: id, Title: "Review", StartsAt: tomorrowAtIst(10), EndsAt: tomorrowAtIst(11), Attendees: 3 });
    expect(booked.status, JSON.stringify(booked.body)).toBe(201);
    expect(booked.body.BookingNo).toMatch(/^BK-/);

    const clash = await fm.post("/bookings", { ResourceId: id, Title: "Clash", StartsAt: tomorrowAtIst(10, 30), EndsAt: tomorrowAtIst(11, 30) });
    expect(clash.status).toBe(409);
    expect(clash.body.Message).toContain("already booked");

    const touching = await fm.post("/bookings", { ResourceId: id, Title: "Back to back", StartsAt: tomorrowAtIst(11), EndsAt: tomorrowAtIst(12) });
    expect(touching.status, "a booking may start when the last one ends").toBe(201);

    const crowded = await fm.post("/bookings", { ResourceId: id, Title: "Crowd", StartsAt: tomorrowAtIst(14), EndsAt: tomorrowAtIst(15), Attendees: 9 });
    expect(crowded.status).toBe(400);
    expect(crowded.body.FieldErrors.Attendees).toContain("holds 4");

    const late = await fm.post("/bookings", { ResourceId: id, Title: "Late", StartsAt: tomorrowAtIst(19, 30), EndsAt: tomorrowAtIst(20, 30) });
    expect(late.status).toBe(400);
    const long = await fm.post("/bookings", { ResourceId: id, Title: "Long", StartsAt: tomorrowAtIst(8), EndsAt: tomorrowAtIst(12) });
    expect(long.status, "longer than the 3 hour maximum").toBe(400);

    const cancelled = await fm.post(`/bookings/${booked.body.Id}/cancel`, {});
    expect(cancelled.body.Status).toBe("cancelled");
    const rebook = await fm.post("/bookings", { ResourceId: id, Title: "Rebook", StartsAt: tomorrowAtIst(10), EndsAt: tomorrowAtIst(11) });
    expect(rebook.status, "a cancelled slot is free again").toBe(201);
  });

  test("two people booking the same slot at once: exactly one wins", async () => {
    const fm = await Api.as("facilityManager");
    const tech = await Api.as("technician");
    const building = await fm.firstBuilding();
    const desk = await fm.post("/booking-resources", { BuildingId: building.Id, Name: unique("E2E Desk"), Kind: "desk", Capacity: 1, MaxHours: 8 });
    const body = { ResourceId: desk.body.Id, Title: "Race", StartsAt: tomorrowAtIst(9), EndsAt: tomorrowAtIst(12) };
    const results = await Promise.all([fm.post("/bookings", body), tech.post("/bookings", body), fm.post("/bookings", body), tech.post("/bookings", body)]);
    expect(results.filter(r => r.status === 201).length).toBe(1);
    expect(results.filter(r => r.status === 409).length).toBe(3);
  });

  test("only the booker or a manager may cancel; a manager must give a reason", async () => {
    const fm = await Api.as("facilityManager");
    const tech = await Api.as("technician");
    const accountant = await Api.as("accountant");
    const building = await fm.firstBuilding();
    const desk = await fm.post("/booking-resources", { BuildingId: building.Id, Name: unique("E2E Desk"), Kind: "desk", Capacity: 1, MaxHours: 8 });
    const mine = await tech.post("/bookings", { ResourceId: desk.body.Id, Title: "Focus", StartsAt: tomorrowAtIst(13), EndsAt: tomorrowAtIst(17) });
    expect(mine.status).toBe(201);

    expect((await accountant.post(`/bookings/${mine.body.Id}/cancel`, {})).status, "someone else's booking is invisible").toBe(404);
    expect((await fm.post(`/bookings/${mine.body.Id}/cancel`, {})).status, "a manager must say why").toBe(400);
    const cancelled = await fm.post(`/bookings/${mine.body.Id}/cancel`, { Reason: "Desk needed for auditors" });
    expect(cancelled.body.Status).toBe("cancelled");
    const told = await query("SELECT 1 FROM notifications WHERE user_id = ? AND title LIKE 'Booking % was cancelled'", [tech.profile.Id]);
    expect(told.length).toBeGreaterThan(0);
  });

  test("only managers add rooms; names are unique per building", async () => {
    const fm = await Api.as("facilityManager");
    const tech = await Api.as("technician");
    const building = await fm.firstBuilding();
    expect((await tech.post("/booking-resources", { BuildingId: building.Id, Name: "Nope" })).status).toBe(403);
    const name = unique("E2E Pod");
    expect((await fm.post("/booking-resources", { BuildingId: building.Id, Name: name, Kind: "amenity" })).status).toBe(201);
    expect((await fm.post("/booking-resources", { BuildingId: building.Id, Name: name, Kind: "amenity" })).status).toBe(409);
  });
});
