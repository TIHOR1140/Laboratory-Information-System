# University demo deployment

This guide prepares a demonstration with synthetic data. It does not publish the app or copy the local database. Use Vercel Hobby for the frontend, Render Free for the Node.js server, and Supabase Free for PostgreSQL. Free-tier eligibility and limits may change; Render may request account verification.

## 1. Create a separate Supabase project

1. Create a free project at https://supabase.com/ and save its database password privately.
2. In the SQL Editor run `database/schema.sql`. This creates the tables; it does not import local records.
3. For demonstration data, review `database/seed.sql` before running it. It contains publicly documented default passwords and email addresses which may belong to real people. Replace them with controlled test addresses and unique passwords before exposing the backend. Never use real patient data or send messages to addresses you do not control. `seed.sql` is optional.
4. Keep Supabase's Data API from exposing the application's tables. In the SQL Editor run the following after creating tables:

```sql
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
```

These statements restrict the Supabase API roles, not the PostgreSQL account used by the backend. Review access again when adding tables, functions, or other database roles. Alternatively disable the Supabase Data API if your project permits it.
5. Under Connect, copy the PostgreSQL connection string for the shared session pooler (port 5432), including your database password. It is a secret; never add it to Git, the frontend, or a chat. The backend uses this connection directly. See https://supabase.com/docs/guides/database/connecting-to-postgres.

## 2. Create a Render web service

1. Connect the GitHub repository and choose **Web Service**; select the free instance.
2. Set root directory `backend`, build command `npm ci`, and start command `npm start`. Let Render supply `PORT`.
3. Add server-side environment variables:
   - `DATABASE_URL`: Supabase pooler connection string.
   - `JWT_SECRET`: a unique random secret, at least 32 characters; never reuse the example in the repository.
   - `CLIENT_URL`: the exact Vercel origin (add after step 3, then redeploy).
   - `SMS_ENABLED`: `false` for the demo unless a real Text.lk account is intentionally configured.
   - Optional email: `RESEND_API_KEY` and `RESEND_FROM`, using an address on a verified domain. Keep keys secret. Render Free blocks SMTP ports 25, 465 and 587, so do not use Gmail SMTP there. If email is unconfigured, OTP registration and password resets cannot send mail.
4. Deploy and copy the HTTPS backend origin, such as `https://example.onrender.com`. Check `/api/health` in a browser; it only confirms that the API process is responding, not that database or email is configured.

## 3. Create a Vercel frontend project

1. Import the repository into Vercel, choose Hobby, set root directory to `frontend`, framework Vite, build command `npm run build`, and output directory `dist`.
2. Set build environment variables using your actual Render URL:
   - `VITE_API_BASE_URL=https://example.onrender.com/api`
   - `VITE_SOCKET_URL=https://example.onrender.com`
3. Deploy and copy the Vercel HTTPS origin. Set Render's `CLIENT_URL` to that exact origin without a trailing slash and redeploy. Vercel's build-time `VITE_` values are public; never put credentials in them.

## 4. Verify the demo

- Refresh a nested URL such as `/login`; Vercel should serve the React application.
- Sign in using a controlled demo account. Check role navigation and the backend database connection.
- If email is configured, test OTP and password reset only with an inbox you control. Configure Resend domain verification; its default testing sender may restrict recipients.
- In two browser sessions, check that Socket.IO status updates appear after submitting a test result. Use only test data, emails, and phone numbers.
- Render Free may sleep after inactivity; the first request can take time. Supabase Free projects may pause after low activity. Take a backup of any demo data you want to keep.

Do not use this free demo configuration for real patient information. Review access control, secrets, backups, availability and applicable privacy requirements before any real deployment.
