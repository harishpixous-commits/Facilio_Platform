import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { dayOffset, unique } from "./lib/env";

// MNT-08: the preventive generator creates each due work order once. Re-running
// the job must not duplicate it. A paused plan is skipped; resuming brings it back.

test.describe("Preventive plans", () => {
  test("the generator job creates one work order and a re-run creates no duplicate", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();

    const plan = await api.post("/pm-plans", {
      Title: unique("E2E monthly AHU service"),
      BuildingId: building.Id,
      MaintenanceType: "preventive",
      FrequencyUnit: "month",
      FrequencyEvery: 1,
      TriggerType: "time",
      LeadDays: 0,
      StartDate: dayOffset(0),
      Checklist: [{ Title: "Clean the filter", Required: true }],
      Active: true,
    });
    expect(plan.status).toBe(201);
    const planId = plan.body.Plan?.Id ?? plan.body.Id;
    expect(planId, "the plan was saved").toBeTruthy();

    await api.runJob("maintenance.pm");
    const afterFirst = await api.expectOk<any>("GET", "/work-orders", {
      query: { PmScheduleId: planId, Page: 1, PageSize: 50 },
    });
    expect(afterFirst.Total, "the generator created the due work order").toBe(1);
    const taskNo = afterFirst.Items[0].TaskNo;

    await api.runJob("maintenance.pm");
    const afterSecond = await api.expectOk<any>("GET", "/work-orders", {
      query: { PmScheduleId: planId, Page: 1, PageSize: 50 },
    });
    expect(afterSecond.Total, "a re-run creates no duplicate").toBe(1);
    expect(afterSecond.Items[0].TaskNo).toBe(taskNo);
  });

  test("a plan can be paused and resumed", async () => {
    const api = await Api.as("owner");
    const building = await api.firstBuilding();

    const plan = await api.post("/pm-plans", {
      Title: unique("E2E pause me"),
      BuildingId: building.Id,
      FrequencyUnit: "month",
      LeadDays: 0,
      StartDate: dayOffset(0),
    });
    const planId = plan.body.Plan?.Id ?? plan.body.Id;

    const paused = await api.post(`/pm-plans/${planId}/pause`, {});
    expect(paused.status).toBe(200);
    const pausedPlan = await api.expectOk<any>("GET", `/pm-plans/${planId}`);
    expect(pausedPlan.Plan.Active).toBe(false);

    const resumed = await api.post(`/pm-plans/${planId}/resume`, {});
    expect(resumed.status).toBe(200);
    const resumedPlan = await api.expectOk<any>("GET", `/pm-plans/${planId}`);
    expect(resumedPlan.Plan.Active).toBe(true);
  });
});
