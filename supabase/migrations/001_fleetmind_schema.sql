-- FleetMind PostgreSQL Schema, Indexes, Triggers & Row Level Security (Idempotent)
-- Safe to run on an existing Supabase project without deleting existing tables or records.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES (Linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  phone text,
  company_name text,
  city text,
  state text,
  role text NOT NULL DEFAULT 'transporter'
    CHECK (role IN ('transporter', 'truck_owner', 'driver', 'cargo_provider', 'super_admin')),
  profile_label text,
  verified boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  suspended boolean NOT NULL DEFAULT false,
  subscription_plan text NOT NULL DEFAULT 'free'
    CHECK (subscription_plan IN ('free', 'starter', 'growth', 'business', 'enterprise')),
  last_active_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. ADMINS (Backend/SQL-managed Super Admin / CEO roles)
CREATE TABLE IF NOT EXISTS public.admins (
  uid uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'super_admin' CHECK (role = 'super_admin'),
  profile_label text NOT NULL DEFAULT 'CEO – FleetMind',
  active boolean NOT NULL DEFAULT true,
  assigned_by text DEFAULT 'database-policy',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. TRANSPORTERS
CREATE TABLE IF NOT EXISTS public.transporters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  city text NOT NULL DEFAULT 'Delhi',
  state text,
  fleet_size integer NOT NULL DEFAULT 0 CHECK (fleet_size >= 0),
  service_corridors text DEFAULT 'Pan-India',
  verified boolean NOT NULL DEFAULT false,
  rating numeric(3, 2) NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. CARGO PROVIDERS
CREATE TABLE IF NOT EXISTS public.cargo_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  city text NOT NULL DEFAULT 'Delhi',
  state text,
  gst_number text,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. TRUCKS
CREATE TABLE IF NOT EXISTS public.trucks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  registration_number text NOT NULL,
  truck_type text NOT NULL,
  capacity_tons numeric(8, 2) NOT NULL CHECK (capacity_tons > 0 AND capacity_tons <= 200),
  fuel_type text NOT NULL CHECK (fuel_type IN ('Diesel', 'CNG', 'LNG', 'Electric')),
  driver_id uuid,
  driver_name text,
  current_location text NOT NULL,
  availability_status text NOT NULL DEFAULT 'Available'
    CHECK (availability_status IN ('Available', 'On Trip', 'Maintenance', 'Inactive')),
  insurance_expiry text NOT NULL,
  fitness_expiry text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  documents_count integer NOT NULL DEFAULT 0 CHECK (documents_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. DRIVERS
CREATE TABLE IF NOT EXISTS public.drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  driver_uid uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  phone text NOT NULL,
  license_number text NOT NULL,
  license_expiry text NOT NULL,
  assigned_truck_id uuid REFERENCES public.trucks(id) ON DELETE SET NULL,
  availability_status text NOT NULL DEFAULT 'Available'
    CHECK (availability_status IN ('Available', 'On Duty', 'Off Duty')),
  license_verified boolean NOT NULL DEFAULT false,
  reported boolean NOT NULL DEFAULT false,
  reported_reason text DEFAULT '',
  state text,
  total_trips integer NOT NULL DEFAULT 0 CHECK (total_trips >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. LOADS (Smart Load Marketplace postings)
CREATE TABLE IF NOT EXISTS public.loads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  pickup_location text NOT NULL,
  delivery_location text NOT NULL,
  cargo_type text NOT NULL,
  weight_tons numeric(8, 2) NOT NULL CHECK (weight_tons > 0 AND weight_tons <= 200),
  required_truck_type text NOT NULL,
  pickup_date text NOT NULL,
  offered_price_inr numeric(12, 2) NOT NULL CHECK (offered_price_inr > 0),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'booked', 'in_transit', 'delivered', 'cancelled', 'reported')),
  reported_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. BOOKINGS
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.loads(id) ON DELETE CASCADE,
  provider_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  truck_owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  truck_id uuid NOT NULL REFERENCES public.trucks(id) ON DELETE CASCADE,
  truck_registration text,
  match_score numeric(5, 2) NOT NULL CHECK (match_score >= 0 AND match_score <= 100),
  offered_price_inr numeric(12, 2) NOT NULL CHECK (offered_price_inr > 0),
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'confirmed', 'rejected', 'cancelled', 'completed')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. TRIPS
CREATE TABLE IF NOT EXISTS public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  truck_id uuid NOT NULL REFERENCES public.trucks(id) ON DELETE CASCADE,
  truck_registration text,
  driver_id uuid REFERENCES public.drivers(id) ON DELETE SET NULL,
  driver_uid uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  driver_name text,
  origin text NOT NULL,
  destination text NOT NULL,
  cargo_description text,
  revenue_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (revenue_inr >= 0),
  distance_km numeric(10, 2) NOT NULL DEFAULT 0 CHECK (distance_km >= 0),
  eta_hours numeric(8, 2),
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  delivery_proof_note text,
  deviation_alert boolean NOT NULL DEFAULT false,
  pickup_date text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. EXPENSES
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  truck_id uuid NOT NULL REFERENCES public.trucks(id) ON DELETE CASCADE,
  truck_registration text,
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  category text NOT NULL
    CHECK (category IN ('Diesel', 'Toll', 'Maintenance', 'Driver Salary', 'Insurance', 'Repairs', 'Other')),
  amount_inr numeric(12, 2) NOT NULL CHECK (amount_inr > 0),
  date text NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. FUEL RECORDS
CREATE TABLE IF NOT EXISTS public.fuel_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  truck_id uuid NOT NULL REFERENCES public.trucks(id) ON DELETE CASCADE,
  truck_registration text,
  liters numeric(10, 2) NOT NULL CHECK (liters > 0),
  cost_inr numeric(12, 2) NOT NULL CHECK (cost_inr > 0),
  odometer_km numeric(12, 2) NOT NULL CHECK (odometer_km >= 0),
  distance_km numeric(10, 2) NOT NULL CHECK (distance_km > 0),
  date text NOT NULL,
  station text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. VEHICLE DOCUMENTS
CREATE TABLE IF NOT EXISTS public.vehicle_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  truck_id uuid NOT NULL REFERENCES public.trucks(id) ON DELETE CASCADE,
  doc_type text NOT NULL
    CHECK (doc_type IN ('Insurance', 'Fitness', 'National Permit', 'PUC', 'RC', 'Driver License')),
  file_name text NOT NULL,
  expiry_date text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL
    CHECK (type IN ('load_match', 'booking', 'trip', 'maintenance', 'expiry', 'subscription', 'announcement', 'feature', 'platform_update')),
  title text NOT NULL,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS public.subscriptions (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id text NOT NULL DEFAULT 'free'
    CHECK (plan_id IN ('free', 'starter', 'growth', 'business', 'enterprise')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'trial', 'cancelled')),
  billing_cycle text NOT NULL DEFAULT 'monthly'
    CHECK (billing_cycle IN ('monthly', 'annual', 'custom')),
  amount_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount_inr >= 0),
  renewal_date text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 15. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id text NOT NULL
    CHECK (plan_id IN ('free', 'starter', 'growth', 'business', 'enterprise')),
  amount_inr numeric(12, 2) NOT NULL CHECK (amount_inr >= 0),
  mode text NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'live')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sandbox_verified', 'failed')),
  refund_status text NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none', 'requested', 'approved', 'rejected')),
  reference_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 16. SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL,
  category text NOT NULL CHECK (category IN ('complaint', 'fraud_report', 'billing', 'technical')),
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved')),
  internal_notes text,
  admin_response text,
  assigned_to text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 17. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_uid uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 18. CONTACT INQUIRIES
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  role text,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 19. PLATFORM CONFIG
CREATE TABLE IF NOT EXISTS public.platform_config (
  id text PRIMARY KEY,
  require_2fa_for_admins boolean NOT NULL DEFAULT true,
  maintenance_mode boolean NOT NULL DEFAULT false,
  max_free_trucks integer NOT NULL DEFAULT 3 CHECK (max_free_trucks >= 1 AND max_free_trucks <= 100),
  auto_verify_documents boolean NOT NULL DEFAULT false,
  support_email text NOT NULL DEFAULT 'support@fleetmind.in',
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.platform_config (id, require_2fa_for_admins, maintenance_mode, max_free_trucks, auto_verify_documents, support_email, updated_by)
VALUES ('global', true, false, 3, false, 'support@fleetmind.in', 'jay2182006@gmail.com')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- INDEXES FOR PERFORMANCE
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transporters_owner_id ON public.transporters(owner_id);
CREATE INDEX IF NOT EXISTS idx_cargo_providers_owner_id ON public.cargo_providers(owner_id);
CREATE INDEX IF NOT EXISTS idx_trucks_owner_id ON public.trucks(owner_id);
CREATE INDEX IF NOT EXISTS idx_trucks_status ON public.trucks(availability_status);
CREATE INDEX IF NOT EXISTS idx_drivers_owner_id ON public.drivers(owner_id);
CREATE INDEX IF NOT EXISTS idx_drivers_driver_uid ON public.drivers(driver_uid);
CREATE INDEX IF NOT EXISTS idx_loads_provider_id ON public.loads(provider_id);
CREATE INDEX IF NOT EXISTS idx_loads_status ON public.loads(status);
CREATE INDEX IF NOT EXISTS idx_bookings_listing_id ON public.bookings(listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_provider_id ON public.bookings(provider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_truck_owner_id ON public.bookings(truck_owner_id);
CREATE INDEX IF NOT EXISTS idx_trips_owner_id ON public.trips(owner_id);
CREATE INDEX IF NOT EXISTS idx_trips_driver_uid ON public.trips(driver_uid);
CREATE INDEX IF NOT EXISTS idx_trips_provider_id ON public.trips(provider_id);
CREATE INDEX IF NOT EXISTS idx_expenses_owner_id ON public.expenses(owner_id);
CREATE INDEX IF NOT EXISTS idx_fuel_records_owner_id ON public.fuel_records(owner_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_owner_id ON public.vehicle_documents(owner_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON public.support_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- =============================================================================
-- AUTOMATIC TIMESTAMPS & SECURITY FUNCTIONS
-- =============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_transporters_updated_at ON public.transporters;
CREATE TRIGGER trg_transporters_updated_at BEFORE UPDATE ON public.transporters FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_cargo_providers_updated_at ON public.cargo_providers;
CREATE TRIGGER trg_cargo_providers_updated_at BEFORE UPDATE ON public.cargo_providers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_trucks_updated_at ON public.trucks;
CREATE TRIGGER trg_trucks_updated_at BEFORE UPDATE ON public.trucks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_drivers_updated_at ON public.drivers;
CREATE TRIGGER trg_drivers_updated_at BEFORE UPDATE ON public.drivers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_loads_updated_at ON public.loads;
CREATE TRIGGER trg_loads_updated_at BEFORE UPDATE ON public.loads FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_trips_updated_at ON public.trips;
CREATE TRIGGER trg_trips_updated_at BEFORE UPDATE ON public.trips FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_support_tickets_updated_at ON public.support_tickets;
CREATE TRIGGER trg_support_tickets_updated_at BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper: verify whether current authenticated user is a confirmed Super Admin / CEO
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND (
        lower(u.email) = 'jay2182006@gmail.com'
        OR EXISTS (
          SELECT 1 FROM public.admins a
          WHERE a.uid = u.id AND a.active = true AND a.role = 'super_admin'
        )
      )
  );
$$;

-- Helper: sync auth.users creation & email confirmation into public.profiles safely
CREATE OR REPLACE FUNCTION public.handle_auth_user_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_raw_role text;
  v_role text;
  v_is_ceo boolean;
  v_display_name text;
  v_company text;
  v_phone text;
  v_city text;
BEGIN
  v_is_ceo := lower(COALESCE(NEW.email, '')) = 'jay2182006@gmail.com' AND NEW.email_confirmed_at IS NOT NULL;
  v_raw_role := COALESCE(NEW.raw_user_meta_data->>'role', 'transporter');

  IF v_is_ceo THEN
    v_role := 'super_admin';
  ELSIF v_raw_role IN ('transporter', 'truck_owner', 'driver', 'cargo_provider') THEN
    v_role := v_raw_role;
  ELSE
    v_role := 'transporter';
  END IF;

  v_display_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', '')), '');
  IF v_display_name IS NULL THEN
    v_display_name := split_part(COALESCE(NEW.email, 'FleetMind User'), '@', 1);
  END IF;

  v_company := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'company_name', '')), '');
  v_phone := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), '');
  v_city := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'city', '')), '');

  INSERT INTO public.profiles (
    id, email, display_name, phone, company_name, city, role, profile_label,
    verified, verification_status, suspended, subscription_plan, last_active_at
  )
  VALUES (
    NEW.id,
    lower(NEW.email),
    v_display_name,
    v_phone,
    v_company,
    v_city,
    v_role,
    CASE WHEN v_is_ceo THEN 'CEO – FleetMind' ELSE NULL END,
    v_is_ceo,
    CASE WHEN v_is_ceo THEN 'verified' ELSE 'pending' END,
    false,
    CASE WHEN v_is_ceo THEN 'enterprise' ELSE 'free' END,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    role = CASE WHEN v_is_ceo THEN 'super_admin' ELSE public.profiles.role END,
    profile_label = CASE WHEN v_is_ceo THEN 'CEO – FleetMind' ELSE public.profiles.profile_label END,
    verified = CASE WHEN v_is_ceo THEN true ELSE public.profiles.verified END,
    verification_status = CASE WHEN v_is_ceo THEN 'verified' ELSE public.profiles.verification_status END,
    subscription_plan = CASE WHEN v_is_ceo THEN 'enterprise' ELSE public.profiles.subscription_plan END;

  IF v_is_ceo THEN
    INSERT INTO public.admins (uid, email, role, profile_label, active, assigned_by)
    VALUES (NEW.id, lower(NEW.email), 'super_admin', 'CEO – FleetMind', true, 'auth-trigger')
    ON CONFLICT (uid) DO UPDATE SET active = true, profile_label = 'CEO – FleetMind';
  ELSIF v_role IN ('transporter', 'truck_owner') THEN
    INSERT INTO public.transporters (owner_id, company_name, city, fleet_size, service_corridors, verified)
    VALUES (NEW.id, COALESCE(v_company, v_display_name), COALESCE(v_city, 'Delhi'), 0, 'Pan-India', false)
    ON CONFLICT (owner_id) DO NOTHING;
  ELSIF v_role = 'driver' THEN
    INSERT INTO public.drivers (owner_id, driver_uid, name, phone, license_number, license_expiry, availability_status)
    VALUES (NEW.id, NEW.id, v_display_name, COALESCE(v_phone, '+91 0000000000'), 'PENDING-KYC', '2028-12-31', 'Available')
    ON CONFLICT DO NOTHING;
  ELSIF v_role = 'cargo_provider' THEN
    INSERT INTO public.cargo_providers (owner_id, company_name, city, verified)
    VALUES (NEW.id, COALESCE(v_company, v_display_name), COALESCE(v_city, 'Delhi'), false)
    ON CONFLICT (owner_id) DO NOTHING;
  END IF;

  INSERT INTO public.subscriptions (user_id, plan_id, status, billing_cycle, amount_inr)
  VALUES (NEW.id, CASE WHEN v_is_ceo THEN 'enterprise' ELSE 'free' END, 'active', 'monthly', 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_or_verified ON auth.users;
CREATE TRIGGER on_auth_user_created_or_verified
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_sync();

-- Block client-side privilege escalation on public.profiles updates
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.profile_label IS DISTINCT FROM OLD.profile_label
     OR NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
     OR NEW.suspended IS DISTINCT FROM OLD.suspended THEN
    RAISE EXCEPTION 'Only authorized administrators may alter account role, verification, or suspension status.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privileged_columns();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transporters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cargo_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_config ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_super_admin());

DROP POLICY IF EXISTS profiles_insert_self ON public.profiles;
CREATE POLICY profiles_insert_self ON public.profiles
  FOR INSERT WITH CHECK (
    (
      auth.uid() = id
      AND role IN ('transporter', 'truck_owner', 'driver', 'cargo_provider')
      AND verified = false
      AND suspended = false
    )
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS profiles_update_self_or_admin ON public.profiles;
CREATE POLICY profiles_update_self_or_admin ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_super_admin())
  WITH CHECK (auth.uid() = id OR public.is_super_admin());

DROP POLICY IF EXISTS profiles_delete_admin ON public.profiles;
CREATE POLICY profiles_delete_admin ON public.profiles
  FOR DELETE USING (public.is_super_admin() AND id <> auth.uid());

-- ADMINS
DROP POLICY IF EXISTS admins_select_self_or_admin ON public.admins;
CREATE POLICY admins_select_self_or_admin ON public.admins
  FOR SELECT USING (auth.uid() = uid OR public.is_super_admin());

DROP POLICY IF EXISTS admins_manage_super_admin ON public.admins;
CREATE POLICY admins_manage_super_admin ON public.admins
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- TRANSPORTERS
DROP POLICY IF EXISTS transporters_select_public_or_auth ON public.transporters;
CREATE POLICY transporters_select_public_or_auth ON public.transporters
  FOR SELECT USING (auth.role() = 'authenticated' OR public.is_super_admin());

DROP POLICY IF EXISTS transporters_insert_owner ON public.transporters;
CREATE POLICY transporters_insert_owner ON public.transporters
  FOR INSERT WITH CHECK (auth.uid() = owner_id AND verified = false);

DROP POLICY IF EXISTS transporters_update_owner_or_admin ON public.transporters;
CREATE POLICY transporters_update_owner_or_admin ON public.transporters
  FOR UPDATE USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

DROP POLICY IF EXISTS transporters_delete_owner_or_admin ON public.transporters;
CREATE POLICY transporters_delete_owner_or_admin ON public.transporters
  FOR DELETE USING (auth.uid() = owner_id OR public.is_super_admin());

-- CARGO PROVIDERS
DROP POLICY IF EXISTS cargo_providers_select_auth_or_admin ON public.cargo_providers;
CREATE POLICY cargo_providers_select_auth_or_admin ON public.cargo_providers
  FOR SELECT USING (auth.uid() = owner_id OR public.is_super_admin());

DROP POLICY IF EXISTS cargo_providers_insert_owner ON public.cargo_providers;
CREATE POLICY cargo_providers_insert_owner ON public.cargo_providers
  FOR INSERT WITH CHECK (auth.uid() = owner_id AND verified = false);

DROP POLICY IF EXISTS cargo_providers_update_owner_or_admin ON public.cargo_providers;
CREATE POLICY cargo_providers_update_owner_or_admin ON public.cargo_providers
  FOR UPDATE USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

-- TRUCKS
DROP POLICY IF EXISTS trucks_select_owner_or_admin ON public.trucks;
CREATE POLICY trucks_select_owner_or_admin ON public.trucks
  FOR SELECT USING (auth.uid() = owner_id OR public.is_super_admin());

DROP POLICY IF EXISTS trucks_insert_owner ON public.trucks;
CREATE POLICY trucks_insert_owner ON public.trucks
  FOR INSERT WITH CHECK (auth.uid() = owner_id AND verified = false);

DROP POLICY IF EXISTS trucks_update_owner_or_admin ON public.trucks;
CREATE POLICY trucks_update_owner_or_admin ON public.trucks
  FOR UPDATE USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

DROP POLICY IF EXISTS trucks_delete_owner_or_admin ON public.trucks;
CREATE POLICY trucks_delete_owner_or_admin ON public.trucks
  FOR DELETE USING (auth.uid() = owner_id OR public.is_super_admin());

-- DRIVERS
DROP POLICY IF EXISTS drivers_select_scoped ON public.drivers;
CREATE POLICY drivers_select_scoped ON public.drivers
  FOR SELECT USING (auth.uid() = owner_id OR auth.uid() = driver_uid OR public.is_super_admin());

DROP POLICY IF EXISTS drivers_insert_owner ON public.drivers;
CREATE POLICY drivers_insert_owner ON public.drivers
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS drivers_update_scoped ON public.drivers;
CREATE POLICY drivers_update_scoped ON public.drivers
  FOR UPDATE USING (auth.uid() = owner_id OR auth.uid() = driver_uid OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR auth.uid() = driver_uid OR public.is_super_admin());

DROP POLICY IF EXISTS drivers_delete_owner_or_admin ON public.drivers;
CREATE POLICY drivers_delete_owner_or_admin ON public.drivers
  FOR DELETE USING (auth.uid() = owner_id OR public.is_super_admin());

-- LOADS
DROP POLICY IF EXISTS loads_select_marketplace ON public.loads;
CREATE POLICY loads_select_marketplace ON public.loads
  FOR SELECT USING (status IN ('open', 'booked', 'in_transit', 'delivered', 'reported') OR auth.uid() = provider_id OR public.is_super_admin());

DROP POLICY IF EXISTS loads_insert_provider ON public.loads;
CREATE POLICY loads_insert_provider ON public.loads
  FOR INSERT WITH CHECK (auth.uid() = provider_id AND status = 'open');

DROP POLICY IF EXISTS loads_update_provider_or_admin ON public.loads;
CREATE POLICY loads_update_provider_or_admin ON public.loads
  FOR UPDATE USING (auth.uid() = provider_id OR auth.role() = 'authenticated' OR public.is_super_admin())
  WITH CHECK (auth.uid() = provider_id OR status = 'reported' OR public.is_super_admin());

DROP POLICY IF EXISTS loads_delete_provider_or_admin ON public.loads;
CREATE POLICY loads_delete_provider_or_admin ON public.loads
  FOR DELETE USING (auth.uid() = provider_id OR public.is_super_admin());

-- BOOKINGS
DROP POLICY IF EXISTS bookings_select_participants ON public.bookings;
CREATE POLICY bookings_select_participants ON public.bookings
  FOR SELECT USING (auth.uid() = truck_owner_id OR auth.uid() = provider_id OR public.is_super_admin());

DROP POLICY IF EXISTS bookings_insert_participants ON public.bookings;
CREATE POLICY bookings_insert_participants ON public.bookings
  FOR INSERT WITH CHECK ((auth.uid() = truck_owner_id OR auth.uid() = provider_id) AND status = 'requested');

DROP POLICY IF EXISTS bookings_update_participants ON public.bookings;
CREATE POLICY bookings_update_participants ON public.bookings
  FOR UPDATE USING (auth.uid() = truck_owner_id OR auth.uid() = provider_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = truck_owner_id OR auth.uid() = provider_id OR public.is_super_admin());

-- TRIPS
DROP POLICY IF EXISTS trips_select_participants ON public.trips;
CREATE POLICY trips_select_participants ON public.trips
  FOR SELECT USING (auth.uid() = owner_id OR auth.uid() = provider_id OR auth.uid() = driver_uid OR public.is_super_admin());

DROP POLICY IF EXISTS trips_insert_owner ON public.trips;
CREATE POLICY trips_insert_owner ON public.trips
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS trips_update_participants ON public.trips;
CREATE POLICY trips_update_participants ON public.trips
  FOR UPDATE USING (auth.uid() = owner_id OR auth.uid() = driver_uid OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR auth.uid() = driver_uid OR public.is_super_admin());

DROP POLICY IF EXISTS trips_delete_owner_or_admin ON public.trips;
CREATE POLICY trips_delete_owner_or_admin ON public.trips
  FOR DELETE USING (auth.uid() = owner_id OR public.is_super_admin());

-- EXPENSES
DROP POLICY IF EXISTS expenses_all_owner_or_admin ON public.expenses;
CREATE POLICY expenses_all_owner_or_admin ON public.expenses
  FOR ALL USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

-- FUEL RECORDS
DROP POLICY IF EXISTS fuel_records_all_owner_or_admin ON public.fuel_records;
CREATE POLICY fuel_records_all_owner_or_admin ON public.fuel_records
  FOR ALL USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

-- VEHICLE DOCUMENTS
DROP POLICY IF EXISTS vehicle_documents_all_owner_or_admin ON public.vehicle_documents;
CREATE POLICY vehicle_documents_all_owner_or_admin ON public.vehicle_documents
  FOR ALL USING (auth.uid() = owner_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_super_admin());

-- NOTIFICATIONS
DROP POLICY IF EXISTS notifications_select_self_or_admin ON public.notifications;
CREATE POLICY notifications_select_self_or_admin ON public.notifications
  FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());

DROP POLICY IF EXISTS notifications_insert_self_or_admin ON public.notifications;
CREATE POLICY notifications_insert_self_or_admin ON public.notifications
  FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_super_admin());

DROP POLICY IF EXISTS notifications_update_self_or_admin ON public.notifications;
CREATE POLICY notifications_update_self_or_admin ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_super_admin());

-- SUBSCRIPTIONS
DROP POLICY IF EXISTS subscriptions_all_self_or_admin ON public.subscriptions;
CREATE POLICY subscriptions_all_self_or_admin ON public.subscriptions
  FOR ALL USING (auth.uid() = user_id OR public.is_super_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_super_admin());

-- PAYMENTS
DROP POLICY IF EXISTS payments_select_self_or_admin ON public.payments;
CREATE POLICY payments_select_self_or_admin ON public.payments
  FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());

DROP POLICY IF EXISTS payments_insert_self ON public.payments;
CREATE POLICY payments_insert_self ON public.payments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS payments_update_admin ON public.payments;
CREATE POLICY payments_update_admin ON public.payments
  FOR UPDATE USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- SUPPORT TICKETS
DROP POLICY IF EXISTS support_tickets_select_self_or_admin ON public.support_tickets;
CREATE POLICY support_tickets_select_self_or_admin ON public.support_tickets
  FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());

DROP POLICY IF EXISTS support_tickets_insert_self ON public.support_tickets;
CREATE POLICY support_tickets_insert_self ON public.support_tickets
  FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'open');

DROP POLICY IF EXISTS support_tickets_update_admin ON public.support_tickets;
CREATE POLICY support_tickets_update_admin ON public.support_tickets
  FOR UPDATE USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- AUDIT LOGS
DROP POLICY IF EXISTS audit_logs_admin_only ON public.audit_logs;
CREATE POLICY audit_logs_admin_only ON public.audit_logs
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- CONTACT INQUIRIES
DROP POLICY IF EXISTS contact_inquiries_insert_public ON public.contact_inquiries;
CREATE POLICY contact_inquiries_insert_public ON public.contact_inquiries
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS contact_inquiries_admin_read ON public.contact_inquiries;
CREATE POLICY contact_inquiries_admin_read ON public.contact_inquiries
  FOR SELECT USING (public.is_super_admin());

DROP POLICY IF EXISTS contact_inquiries_admin_delete ON public.contact_inquiries;
CREATE POLICY contact_inquiries_admin_delete ON public.contact_inquiries
  FOR DELETE USING (public.is_super_admin());

-- PLATFORM CONFIG
DROP POLICY IF EXISTS platform_config_admin_all ON public.platform_config;
CREATE POLICY platform_config_admin_all ON public.platform_config
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- =============================================================================
-- IDEMPOTENT BACKFILL FOR PRIMARY CEO ACCOUNT (jay2182006@gmail.com)
-- Ensures pre-existing verified accounts receive super_admin & CEO label
-- immediately when this migration runs.
-- =============================================================================
DO $$
DECLARE
  v_ceo_uid uuid;
BEGIN
  SELECT id INTO v_ceo_uid
  FROM auth.users
  WHERE lower(email) = 'jay2182006@gmail.com'
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF v_ceo_uid IS NOT NULL THEN
    INSERT INTO public.profiles (
      id, email, display_name, role, profile_label,
      verified, verification_status, suspended, subscription_plan, last_active_at
    )
    VALUES (
      v_ceo_uid,
      'jay2182006@gmail.com',
      'CEO – FleetMind',
      'super_admin',
      'CEO – FleetMind',
      true,
      'verified',
      false,
      'enterprise',
      now()
    )
    ON CONFLICT (id) DO UPDATE SET
      email = 'jay2182006@gmail.com',
      role = 'super_admin',
      profile_label = 'CEO – FleetMind',
      verified = true,
      verification_status = 'verified',
      suspended = false,
      subscription_plan = 'enterprise';

    INSERT INTO public.admins (uid, email, role, profile_label, active, assigned_by)
    VALUES (v_ceo_uid, 'jay2182006@gmail.com', 'super_admin', 'CEO – FleetMind', true, 'migration-backfill')
    ON CONFLICT (uid) DO UPDATE SET
      email = 'jay2182006@gmail.com',
      role = 'super_admin',
      profile_label = 'CEO – FleetMind',
      active = true;

    INSERT INTO public.subscriptions (user_id, plan_id, status, billing_cycle, amount_inr)
    VALUES (v_ceo_uid, 'enterprise', 'active', 'monthly', 0)
    ON CONFLICT (user_id) DO UPDATE SET
      plan_id = 'enterprise',
      status = 'active';
  END IF;
END $$;
