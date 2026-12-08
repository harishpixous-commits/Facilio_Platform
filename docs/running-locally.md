# Running Facilio locally

These are the exact commands used to build, migrate and run the platform on a
Windows development machine. They work the same way on Linux and macOS with the
paths adjusted; nothing here depends on Windows.

## 1. What you need

| Tool | Version | Check |
|------|---------|-------|
| .NET SDK | 10 | `dotnet --version` |
| Node.js | 22 or newer | `node --version` |
| MySQL | 8.0 or newer | `mysql --version` |

You need a MySQL account that may create databases and tables. The examples use
`facilio` / `facilio_local` on `127.0.0.1:3306`; use your own values and never
commit a real password.

## 2. A local MySQL 8 server

On Windows without an installer, the ZIP archive works with no administrator
rights and no service:

```bash
curl -L -o mysql.zip "https://dev.mysql.com/get/Downloads/MySQL-8.4/mysql-8.4.3-winx64.zip"
unzip mysql.zip                      # or: powershell Expand-Archive mysql.zip .
mkdir data
./mysql-8.4.3-winx64/bin/mysqld --initialize-insecure --datadir="$PWD/data" --console
./mysql-8.4.3-winx64/bin/mysqld --datadir="$PWD/data" --port=3306 \
    --bind-address=127.0.0.1 --mysqlx=0 --character-set-server=utf8mb4 --console
```

Then create the database and the application user, in a second terminal:

```bash
./mysql-8.4.3-winx64/bin/mysql -h 127.0.0.1 -u root -e "
  CREATE DATABASE facilio CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
  CREATE USER 'facilio'@'%' IDENTIFIED BY 'facilio_local';
  GRANT ALL PRIVILEGES ON *.* TO 'facilio'@'%' WITH GRANT OPTION;
  FLUSH PRIVILEGES;"
```

## 3. Build

```bash
cd _repo
dotnet build backend/Facilio.slnx
npm ci
npx ng build --configuration development
```

Warnings about package advisories (`NU1903` for `Microsoft.OpenApi`) are not
compile errors; keep them at zero where the package can be upgraded.

## 4. Migrate and seed

The API applies `backend/database/migrations/V001…V0nn` in filename order on
start, records each version in `schema_migrations`, and then seeds:

- the organisation, roles and the 150-key permission matrix,
- the five demo personas (`demo.owner@facilio.dev` and the rest) as real users,
- the demo buildings, spaces, assets, work orders and the website pages.

A fresh database therefore needs no manual SQL. To start from nothing, drop the
database and create it again (step 2) and restart the API.

`Database:ConnectionString` comes from `appsettings.Development.json`, which is
committed with development-only values. For anything else use
`appsettings.Local.json` (git-ignored) or environment variables:

```bash
Database__ConnectionString="Server=127.0.0.1;Port=3306;Database=facilio;User=facilio;Password=…;AllowUserVariables=True" \
Jwt__Secret="at-least-32-characters-of-your-own" \
dotnet run --project backend/src/Facilio.API --urls http://127.0.0.1:5143
```

`/health` answers `{"status":"ok"}` when the API is up.

## 5. Run the console

Two ways, both fine during development:

**a) Angular dev server with a proxy to the API** (hot reload):

```bash
npx ng serve --proxy-config proxy.conf.json
# open http://127.0.0.1:4200
```

**b) The API serves the built console** (closest to production):

```bash
npx ng build --configuration development
# open http://127.0.0.1:5143
```

Sign in as `owner@facilio.local` with the password in
`Database:DefaultOwnerPassword`, or as a demo persona. Demo passwords live in the
`demo_accounts` seed; they are never written into this document.

## 6. End-to-end tests

```bash
npm run test:e2e          # reset the database, start the API, run Playwright, stop it
npm run test:e2e:reset    # only recreate the database
```

The suite is in `tests/e2e` and uses a separate database (`facilio_e2e` by
default) so it never touches your demo data. See `tests/e2e/README.md` for the
environment variables and what each spec proves.

## 7. Background jobs

Jobs run inside the API. Settings › Background jobs lists them with the last and
next run; "Run now" queues a run, and the runner picks it up within
`Jobs:PollSeconds` (30 seconds by default), so a manual run is not instant.
