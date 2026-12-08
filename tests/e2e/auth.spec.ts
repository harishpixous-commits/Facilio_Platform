import { expect, test } from "@playwright/test";
import { Api, call, signIn } from "./lib/api";
import { ACCOUNTS } from "./lib/env";
import { unlock } from "./lib/db";

// Proves AUTH requirements from doc 07: sign-in, clear failure text, lockout,
// refresh, sign-out revokes the session, the route guard and the technician home.

test.describe("Sign-in and sessions", () => {
  test.afterAll(async () => {
    // The lockout test locks the viewer; leave the account usable for later runs.
    await unlock(ACCOUNTS.viewer.email);
  });

  test("every demo role signs in and gets its own permissions", async () => {
    const roles = ["owner", "facilityManager", "accountant", "technician", "viewer"] as const;
    for (const role of roles) {
      const session = await signIn(ACCOUNTS[role].email, ACCOUNTS[role].password);
      expect(session.status, `sign in as ${role}`).toBe(200);
      expect(session.profile.FullName.length, `name for ${role}`).toBeGreaterThan(0);
      expect(session.profile.Roles.length, `role for ${role}`).toBeGreaterThan(0);
      expect(session.accessToken.length).toBeGreaterThan(50);
      expect(session.refreshToken.length).toBeGreaterThan(20);
    }
  });

  test("the technician has no billing or payment permission", async () => {
    const profile = (await signIn(ACCOUNTS.technician.email, ACCOUNTS.technician.password)).profile;
    expect(profile.Permissions).not.toContain("billing.view");
    expect(profile.Permissions).not.toContain("payments.view");
  });

  test("a wrong password says how many attempts are left", async () => {
    await unlock(ACCOUNTS.accountant.email);
    const result = await signIn(ACCOUNTS.accountant.email, "definitely-not-the-password");
    expect(result.status).toBe(401);
    expect(JSON.stringify(result.body)).toContain("attempt(s) left");
    await unlock(ACCOUNTS.accountant.email);
  });

  test("five failures lock the account, and the lockout is refused even with the right password", async () => {
    const { email, password } = ACCOUNTS.viewer;
    await unlock(email);

    let last = await signIn(email, "wrong-password");
    for (let i = 0; i < 4; i++) last = await signIn(email, "wrong-password");

    expect(last.status, "fifth failure").toBe(423);
    expect(JSON.stringify(last.body).toLowerCase()).toContain("too many failed attempts");

    const correct = await signIn(email, password);
    expect(correct.status, "correct password while locked").toBe(423);

    await unlock(email);
    const afterUnlock = await signIn(email, password);
    expect(afterUnlock.status, "after the lockout is cleared").toBe(200);
  });

  test("a refresh token issues a fresh access token", async () => {
    const session = await signIn(ACCOUNTS.owner.email, ACCOUNTS.owner.password);
    const refreshed = await call("POST", "/auth/refresh", { body: { RefreshToken: session.refreshToken } });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.AccessToken).toBeTruthy();

    const me = await call("GET", "/auth/me", { token: refreshed.body.AccessToken });
    expect(me.status).toBe(200);
    expect(me.body.Email).toBe(ACCOUNTS.owner.email);
  });

  test("signing out revokes the refresh token", async () => {
    const session = await signIn(ACCOUNTS.accountant.email, ACCOUNTS.accountant.password, true);
    const out = await call("POST", "/auth/logout", { body: { RefreshToken: session.refreshToken } });
    expect([200, 204]).toContain(out.status);

    const reuse = await call("POST", "/auth/refresh", { body: { RefreshToken: session.refreshToken } });
    expect(reuse.status, "the signed-out session cannot be refreshed").toBe(401);
  });
});

test.describe("Sign-in in the browser", () => {
  test("a signed-out visitor is sent to the login page", async ({ page }) => {
    await page.goto("/app/maintenance");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("a technician lands on My work and the menu hides modules they cannot use", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[type="email"]', ACCOUNTS.technician.email);
    await page.fill('input[type="password"]', ACCOUNTS.technician.password);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/app\/my-work/, { timeout: 30_000 });
    await expect(page.locator('a[href="/app/billing"]')).toHaveCount(0);
    await expect(page.locator('a[href="/app/payments"]')).toHaveCount(0);
  });

  test("a bad password shows the server's message in the browser", async ({ page }) => {
    await unlock(ACCOUNTS.facilityManager.email);
    await page.goto("/login");
    await page.fill('input[type="email"]', ACCOUNTS.facilityManager.email);
    await page.fill('input[type="password"]', "not-the-password");
    await page.click('button[type="submit"]');

    await expect(page.getByText(/Email or password is incorrect/i)).toBeVisible({ timeout: 15_000 });
    await unlock(ACCOUNTS.facilityManager.email);
  });

  test("an owner reaches the dashboard", async ({ page }) => {
    const api = await Api.as("owner");
    expect(api.profile.Permissions).toContain("dashboard.view");

    await page.goto("/login");
    await page.fill('input[type="email"]', ACCOUNTS.owner.email);
    await page.fill('input[type="password"]', ACCOUNTS.owner.password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/app(\/|$|\?)/, { timeout: 30_000 });
  });
});
