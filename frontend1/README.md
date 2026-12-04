# Construction ERP Frontend

## Setup
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.local.example` to `.env.local` and set `NEXT_PUBLIC_API_URL` to the backend API base URL, including `/api`.
4. Run `npm run dev` and open `http://localhost:3000`.
5. For production, run `npm run build` and `npm start`.

## Notes
- The existing navy/gold layout and shared module pages are retained.
- Users can be assigned to projects in Users. Project Manager users also see projects where they are selected as Project Manager.
- Payroll is generated per employee and month. Staff use their monthly salary; labour uses attendance paid-days and overtime. Generated payroll creates a pending finance transaction.
- Notifications are shown in the top bar. Audit Logs are visible only to Super Admin.
- The source archive originally supplied for this update did not contain the root frontend package/configuration files. The included Next.js/Tailwind configuration is reconstructed from the imports and existing CSS, so run a local production build before deployment.
