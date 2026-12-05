# Questions for the owner

Open decisions and anything a document marks "proposed" (CLAUDE.md rule).

1. **PrimeNG licence (bug B-008).** PrimeNG 22 shows "Invalid PrimeUI License" on every console page. Do you have a PrimeTek licence key? If so, it goes in local config only, not in git. If not, the console components can be moved off PrimeNG.
2. **Demo passwords (bug B-009).** Proposed: keep only a hash in `demo_accounts` and show the demo password on the login page from config. OK to change?
3. **Building the .NET backend.** This workspace cannot reach api.nuget.org, so the C# is reviewed and its SQL is tested but it is not compiled here. Allow `api.nuget.org` and `globalcdn.nuget.org` (Settings › Capabilities), or run `dotnet build backend/Facilio.slnx` on your machine.
4. **AI agent channels (later phase).** These need your accounts: email (Microsoft 365, Gmail or SMTP/IMAP), WhatsApp Business (Meta), voice (Twilio or similar) and an LLM provider key.
5. **Older work orders.** Should the MR-xxxx work orders created before V015 be given SLA targets backdated to when they were created? Most would show as breached.
6. **Who controls background jobs?** Jobs run for every organisation on the server. Today the Owner and Admin of the organisation can change them in Settings › Background jobs. If you host several customer organisations on one server, should only your platform team see this page?
7. **SLA clock while on hold.** Work on hold (for example, waiting for a part) gets no SLA alerts, but the clock keeps counting, so it can show as breached once resumed. Should the clock pause while on hold?
8. **QR requests from the public.** Anyone who scans a label can report a problem without signing in. A phone number or email is optional. Should one be required? (Requests are rate-limited per device, and a hidden field blocks simple bots.)
9. **Inventory tab on Assets (AST-05).** Spare parts, stock and purchase orders come in milestone E. Until then the Assets page has the Register and Purchases tabs. Is that order fine?
