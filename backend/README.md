# Construction ERP Backend

## Requirements
- Node.js 20 or newer
- MongoDB (MongoDB Atlas or a local MongoDB instance)

## Setup
1. Copy `.env.example` to `.env`.
2. Set `MONGO_URI` to the intended database.
3. Set `JWT_SECRET` to a unique random secret with at least 32 characters.
4. Set `CLIENT_URL` to the frontend origin. Multiple origins may be comma-separated.
5. Install and start:

```bash
npm install
npm run dev
```

The API health endpoint is `GET /api/health`.

## Demo seed
`npm run seed` only inserts demo data when the application collections are empty. It does not drop or overwrite an existing database. Do not use demo credentials in production.

## New and corrected workflows
- Saved role permissions load before the HTTP server starts. Missing newly introduced permission keys are filled from defaults without overwriting explicit admin choices.
- Project-scoped roles use the user's `assignedProjects`; Project Managers also see projects they manage.
- Material balances are changed only through the stock ledger. Opening stock creates an IN movement.
- Site reports with posted consumption cannot have their material/quantity changed or be deleted; use a corrective Stock Movement to preserve history.
- Purchase Request and Purchase Order status transitions are validated by the API.
- Goods receipt reserves the PO quantity and creates the linked stock and finance records with compensating error handling.
- Generated purchase/payroll transactions are protected against ordinary editing/deletion; payroll transactions are settled from Payroll.
- Payroll calculates monthly staff salary or labour paid-days plus overtime, creates a pending finance transaction, and supports marking it paid.
- Notifications are user-specific and include task assignments, purchase requests, low stock, safety incidents, goods receipt, payroll, equipment service scheduling, and project assignment updates.
- Generic CRUD changes create best-effort audit records. Audit Logs are Super Admin-only.
- Records with dependent history (projects, employees, materials, parties, users) are protected from unsafe hard deletion.

## Important deployment notes
- Keep `.env` out of ZIP files and source control. Rotate any secret that has ever been shared.
- Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL` in the hosting provider's environment settings.
- Store uploaded documents on persistent storage in production. The current uploader writes to `uploads/` on the backend host.
- Back up MongoDB before deploying schema/logic changes.
- Verify the production MongoDB connection and frontend CORS origin before enabling real users.
