# FleetMind Backend Migration & Data Preservation Guide

## 1. Existing Data Audit Summary
- Prior client configuration pointed at project `fleetmind-846a1`. Inspection of that project's default Firestore endpoint returned `NOT_FOUND` (no Firestore database instance provisioned), meaning no operational records were trapped inside `fleetmind-846a1`.
- If you have existing production data in your **Supabase** project or an earlier export JSON backup:
  1. All tables in `supabase/migrations/001_fleetmind_schema.sql` use `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, and `ON CONFLICT DO NOTHING` so applying the schema **preserves all existing Supabase data**.
  2. Still take a logical backup in Supabase Dashboard (`Database → Backups` or `pg_dump`) before running DDL changes.

## 2. Schema Mapping (Legacy Collections → PostgreSQL Tables)
| Legacy Collection | Supabase Table | Key Relationships |
|---|---|---|
| `users/{uid}` | `public.profiles` | `id -> auth.users(id)` |
| `admins/{uid}` | `public.admins` | `uid -> public.profiles(id)` |
| `transporters/{id}` | `public.transporters` | `owner_id -> public.profiles(id)` |
| *(role profile)* | `public.cargo_providers` | `owner_id -> public.profiles(id)` |
| `trucks/{id}` | `public.trucks` | `owner_id -> public.profiles(id)` |
| `drivers/{id}` | `public.drivers` | `owner_id, driver_uid, assigned_truck_id` |
| `cargoListings/{id}` | `public.loads` | `provider_id -> public.profiles(id)` |
| `bookings/{id}` | `public.bookings` | `listing_id, provider_id, truck_owner_id, truck_id` |
| `trips/{id}` | `public.trips` | `owner_id, provider_id, truck_id, driver_id, driver_uid` |
| `expenses/{id}` | `public.expenses` | `owner_id, truck_id, trip_id` |
| `fuelRecords/{id}` | `public.fuel_records` | `owner_id, truck_id` |
| `vehicleDocuments/{id}` | `public.vehicle_documents` | `owner_id, truck_id` |
| `notifications/{id}` | `public.notifications` | `user_id -> public.profiles(id)` |
| `subscriptions/{uid}` | `public.subscriptions` | `user_id -> public.profiles(id)` |
| `payments/{id}` | `public.payments` | `user_id -> public.profiles(id)` |
| `supportTickets/{id}` | `public.support_tickets` | `user_id -> public.profiles(id)` |
| `auditLogs/{id}` | `public.audit_logs` | `actor_uid -> public.profiles(id)` |
| `contactInquiries/{id}` | `public.contact_inquiries` | Public submission + CEO read |
| `platformConfig/global` | `public.platform_config` | Global CEO configuration |

## 3. Manual Setup Checklist in Supabase & Netlify
1. **Run SQL Schema**: Open Supabase SQL Editor and run `supabase/migrations/001_fleetmind_schema.sql`.
2. **Authentication Providers & Redirect URLs**:
   - In Supabase Dashboard → `Authentication → URL Configuration`:
     - Set **Site URL** to your production domain (e.g. `https://your-site.netlify.app`).
     - Add Redirect URLs: `https://your-site.netlify.app/**`, `http://localhost:3000/**`.
   - In Supabase Dashboard → `Authentication → Providers`:
     - Enable **Email** (and confirm email verification is ON).
     - Enable **Google** OAuth using your Google Cloud OAuth Client ID & Secret, with callback URL `https://<project-ref>.supabase.co/auth/v1/callback`.
3. **CEO Account (`jay2182006@gmail.com`)**:
   - Sign up or sign in once with `jay2182006@gmail.com` and verify the email.
   - The `on_auth_user_created_or_verified` trigger automatically assigns `role = 'super_admin'`, `profile_label = 'CEO – FleetMind'`, and adds `public.admins` when email is verified.
4. **Netlify Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_GOOGLE_MAPS_API_KEY`
   - *(Server-side only if deploying `server.ts` API endpoints)*: `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `ADMIN_SESSION_SECRET`.
5. **User Account Migration Note**:
   - If migrating pre-existing users from any legacy auth export, re-create accounts via Supabase Auth Admin API or ask existing users to use "Forgot Password" / re-register with their existing email so fresh Supabase credentials are established.
