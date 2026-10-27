# FlowSync Demo Data Seeder

This is an additive demo-data script for the existing FlowSync backend. It does not change `server.js`, the Prisma schema, API routes, or application behavior.

## Data generated

- 2 organizations, each with 1 admin and 5 employees
- 15 clients per organization (3 conceptually grouped with each employee)
- 5 contacts per client (75 per organization; 150 total)
- 7 sales deals per employee (35 per organization; 70 total), with a mix of LEAD, INTERESTED, MEETING, PROPOSAL, NEGOTIATION, WON, and LOST stages
- 31 activity history entries per organization (six per employee plus one admin setup activity)
- Deal/contact/client dates spread over recent months and active deal close dates in the future to populate analytics and forecasting

## Install into your existing project

1. Copy `seed-demo.js` into your existing `FlowSync/backend/` folder.
2. Keep using your existing `backend/.env`; it must contain a valid `DATABASE_URL` for your PostgreSQL database. Do not replace it with a sample value.
3. Open a terminal in `FlowSync/backend` and run:

   ```bash
   npm install
   npx prisma generate
   npx prisma migrate deploy
   node seed-demo.js
   ```

   If your migrations are already up to date, `npx prisma migrate deploy` will simply report that there is nothing new to apply.
4. Start the app as usual with `npm run dev` in the backend and `npm run dev` in the frontend.
5. Use `DEMO-CREDENTIALS.csv` to log in. The demo password for all twelve demo accounts is `FlowSync@2026`.

## Safety and reruns

- The script does not delete database records.
- It uses dedicated `@flowsync.test` demo emails and recognizable organization names.
- Existing demo accounts in their expected organization have their password reset to the documented demo password when the script is rerun. The script refuses to move a matching demo account from another organization.
- Run this against your local/demo database, not a production database.
- Do not commit your real `.env` or share your real `DATABASE_URL`.

## Important assignment limitation in the current schema

The current Prisma `Client` model does not include an employee-owner/assignee field. Therefore, the seed creates 15 clients per organization and groups each employee's three clients through the deals it creates for that employee. The existing Clients page remains organization-wide, as designed by the current backend; this script does not change that logic to filter clients by employee.
