# Archived: facilio-one (2025)

This is the earlier Facilio web app, kept only as a record. Nothing in the
current product reads it. Do not edit it and do not build it as part of the
Angular app.

- Stack: Next.js (App Router), Prisma, SQLite, Tailwind.
- Roles: public site, operator, tenant, auth.
- Source: the local `Facilio one/facilio-one` folder.

## What is not here

These were left out on purpose:

- `node_modules/` and `.next/` — build output, not source.
- `.storage/` — uploaded files from the local run.
- `.env` — real credentials. Use `.env.example` as the template.
- `prisma/dev.db` — local database with seeded rows.
- `dev.log` and `tsconfig.tsbuildinfo` — run artefacts.

## To run it again

```bash
cd legacy/facilio-one
npm install
cp .env.example .env    # then set SESSION_SECRET
npx prisma migrate deploy
npm run dev             # http://localhost:3100
```
