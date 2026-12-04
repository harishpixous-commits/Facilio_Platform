# Bug log

Kept as CLAUDE.md asks: id, module, description, steps, expected, actual, severity, status.
Severity: Critical, High, Medium, Low. Status: Open, Fixed (with the commit that fixed it).

| ID | Module | Description | Steps | Expected | Actual | Severity | Status |
|----|--------|-------------|-------|----------|--------|----------|--------|
| B-001 | Maintenance (work orders) | The work order list never loaded. | Sign in, open Maintenance. | Live KPIs and rows. | Skeleton rows forever: the first load fired before the loader was subscribed. | High | Fixed (milestone B) |
| B-002 | Auth / demo | Demo personas (demo.owner@facilio.dev and the rest) could not sign in through the real API: they lived only in `demo_accounts`, not in `users`. | Sign in with a demo account against the API. | Signed in with the persona's role. | 401 invalid credentials. | High | Fixed: StartupSeeder creates them as real users with their role and an Argon2id hash |
| B-003 | Maintenance KPIs | PM compliance divided two different sets of work orders and could pass 100%. | Complete preventive orders due earlier than 30 days ago. | 0–100% of preventive work due in the last 30 days that finished on time. | Over 100% (was capped). | Medium | Fixed |
| B-004 | Console layout | On phones and tablets the sidebar covered the page when it opened and stayed open after choosing a page. | Open any console page at 390 px width. | Page visible; menu opens as a drawer from the ☰ button. | Sidebar over the page. | High | Fixed |
| B-005 | Console layout | "Dashboard" stayed highlighted in the sidebar on every page. | Open Maintenance. | Only Maintenance highlighted. | Dashboard and Maintenance both highlighted (exact match checked `/` instead of `/app`). | Low | Fixed |
| B-006 | Console layout | Top bar was wider than a phone screen, so every page scrolled sideways. | Open a console page at 390 px. | No sideways scroll. | Page 440 px wide. | Medium | Fixed |
| B-007 | Console layout | Top bar showed a made-up user ("John Doe", john@pixous.com) when no demo session was set. | Sign in as a real user. | The signed-in user's name, role and email. | "John Doe". | Medium | Fixed: reads the API session |
| B-008 | Console (all pages) | A red "Invalid PrimeUI License" badge shows on every console screen. | Open any console page. | No badge. | Badge bottom right. | High | Open: needs the PrimeNG/PrimeUI licence key from PrimeTek, set in local config (not in git) |
| B-009 | Auth / demo (security) | `demo_accounts` keeps demo passwords in plain text (V011). | Read the table. | Only hashes stored. | Plain text. | High | Open: proposal in the question list — keep the hash only, and show the demo password from config |
| B-010 | Console layout | Top bar notification count ("3") and the "All Buildings" picker are fixed text, not live data. | Open any page. | Unread count from the API; building scope that filters screens. | Static. | Medium | Open: next milestone (notifications and building scope) |
| B-011 | Auth | Signing out only clears the browser; the refresh token stays valid until it expires (14 days). | Sign out, reuse the refresh token. | Token revoked. | Still accepted. | Medium | Open: add `POST /auth/logout` that revokes it |
| B-012 | Maintenance | Work orders created before V015 (MR-xxxx) have no SLA targets, so they show "No SLA". | Open an older order. | — | "No SLA". | Low | Open by design: SLA applies from creation; can be backfilled on request |
