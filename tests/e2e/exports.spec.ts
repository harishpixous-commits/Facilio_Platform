import { expect, test } from "@playwright/test";
import { Api, call } from "./lib/api";
import { APP_URL } from "./lib/env";
import { query } from "./lib/db";

// Export builder (doc 06 "on demand", V054): queued exports, real Excel/PDF files,
// own exports only, module access, and the instant export for small reports.

/** Waits until the export is no longer queued or running (the job runner picks it up within one poll). */
async function finished(api: Api, id: string, timeoutMs = 90_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const job = await api.expectOk<any>("GET", `/reports/exports/${id}`);
    if (job.Status !== "queued" && job.Status !== "running") return job;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Export ${id} did not finish within ${timeoutMs / 1000}s`);
}

async function download(url: string): Promise<{ status: number; type: string; bytes: Buffer }> {
  const res = await fetch(url.startsWith("http") ? url : `${APP_URL}${url}`);
  return { status: res.status, type: res.headers.get("content-type") ?? "", bytes: Buffer.from(await res.arrayBuffer()) };
}

test.describe("Report exports", () => {
  test.afterEach(async () => {
    await query("DELETE FROM org_modules");
  });

  test("a queued Excel export is built, announced and downloadable", async () => {
    const owner = await Api.as("owner");
    const building = await owner.firstBuilding();
    const started = await owner.post("/reports/exports", { ReportType: "rooms", Format: "xlsx", Filters: { building: building.Id } });
    expect(started.status).toBe(202);
    expect(["queued", "running", "done"]).toContain(started.body.Status);

    const job = await finished(owner, started.body.Id);
    expect(job.Status, job.Error ?? "").toBe("done");
    const [{ n }] = await query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM spaces WHERE building_id = ? AND deleted_at IS NULL", [building.Id]);
    expect(job.RowCount).toBe(Number(n));
    expect(job.FileName).toMatch(/^rooms-.*\.xlsx$/);
    expect(job.ExpiresAt).toBeTruthy();

    const file = await download(job.DownloadUrl);
    expect(file.status).toBe(200);
    expect(file.type).toContain("spreadsheetml");
    expect(file.bytes.subarray(0, 2).toString()).toBe("PK"); // a real .xlsx is a zip package

    const notes = await query<{ title: string }>(
      "SELECT title FROM notifications WHERE entity_type = 'export_jobs' AND entity_id = ?", [job.Id]);
    expect(notes.map((r) => r.title)).toContain("Your rooms export is ready");
  });

  test("the payments report and its PDF work (the old query used the reserved word For)", async () => {
    const owner = await Api.as("owner");
    const rows = await owner.get("/reports/payments");
    expect(rows.status, rows.text.slice(0, 200)).toBe(200);
    expect(Array.isArray(rows.body)).toBe(true);

    const pdf = await call("GET", "/reports/payments/export", { token: owner.token, query: { format: "pdf" } });
    expect(pdf.status, pdf.text.slice(0, 200)).toBe(200);
    expect(pdf.text.startsWith("%PDF-")).toBe(true);
  });

  test("exports are private to the person who asked; bad requests are refused", async () => {
    const owner = await Api.as("owner");
    const accountant = await Api.as("accountant");
    const started = await owner.post("/reports/exports", { ReportType: "leads", Format: "csv" });
    expect(started.status).toBe(202);

    expect((await accountant.get(`/reports/exports/${started.body.Id}`)).status).toBe(404);
    const mine = await accountant.expectOk<any>("GET", "/reports/exports");
    expect(mine.Items.some((e: any) => e.Id === started.body.Id)).toBe(false);

    const badFormat = await owner.post("/reports/exports", { ReportType: "rooms", Format: "docx" });
    expect(badFormat.status).toBe(400);
    expect(badFormat.body.FieldErrors?.format).toBeTruthy();
    expect((await owner.post("/reports/exports", { ReportType: "salaries", Format: "csv" })).status).toBe(404);
    expect((await owner.post("/reports/exports", { ReportType: "rooms", Format: "csv", Filters: { building: "x" } })).status).toBe(400);

    const viewer = await Api.as("viewer");
    expect((await viewer.post("/reports/exports", { ReportType: "rooms", Format: "csv" })).status).toBe(403);
    await finished(owner, started.body.Id);
  });

  test("switching billing off stops the payments export but not the rooms export", async () => {
    const owner = await Api.as("owner");
    const accountant = await Api.as("accountant");
    expect((await owner.put("/organisation/modules", { Items: [{ Key: "billing", Enabled: false }] })).status).toBe(200);

    const refused = await accountant.post("/reports/exports", { ReportType: "payments", Format: "csv" });
    expect(refused.status).toBe(403);
    expect(refused.body.Message).toContain("payments");
    expect((await accountant.get("/reports/payments/export")).status).toBe(403);
    const rooms = await accountant.post("/reports/exports", { ReportType: "rooms", Format: "csv" });
    expect(rooms.status).toBe(202);

    await owner.put("/organisation/modules", { Items: [{ Key: "billing", Enabled: true }] });
    await finished(accountant, rooms.body.Id);
  });
});
