# Questions for the owner

Open decisions and anything a document marks "proposed" (CLAUDE.md rule).

1. **PrimeNG licence (bug B-008).** PrimeNG 22 shows "Invalid PrimeUI License" on every console page. Do you have a PrimeTek licence key? If so, it goes in local config only, not in git. If not, the console components can be moved off PrimeNG.
2. **Demo passwords (bug B-009).** Proposed: keep only a hash in `demo_accounts` and show the demo password on the login page from config. OK to change?
3. **Building the .NET backend.** This workspace cannot reach api.nuget.org, so the C# is reviewed and its SQL is tested but it is not compiled here. Allow `api.nuget.org` and `globalcdn.nuget.org` (Settings › Capabilities), or run `dotnet build backend/Facilio.slnx` on your machine.
4. **AI agent channels (later phase).** These need your accounts: email (Microsoft 365, Gmail or SMTP/IMAP), WhatsApp Business (Meta), voice (Twilio or similar) and an LLM provider key.
5. **Older work orders.** Should the MR-xxxx work orders created before V015 be given SLA targets backdated to when they were created? Most would show as breached.
