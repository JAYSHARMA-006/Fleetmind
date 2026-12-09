import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  ADMIN_EMAIL,
  CEO_PROFILE_LABEL,
  isSupabaseConfigured,
  requireSupabaseClient,
  supabase,
} from '../lib/supabase';
import {
  mapAuditLogRow,
  mapBookingRow,
  mapContactInquiryRow,
  mapDriverRow,
  mapExpenseRow,
  mapFuelRecordRow,
  mapLoadRow,
  mapNotificationRow,
  mapPaymentRow,
  mapPlatformConfigRow,
  mapProfileRow,
  mapSubscriptionRow,
  mapSupportTicketRow,
  mapTransporterRow,
  mapTripRow,
  mapTruckRow,
  mapVehicleDocumentRow,
} from '../lib/supabaseMappers';
import { formatSupabaseAuthError, resolveAccountRole } from '../utils/authHelpers';
import { DEFAULT_PLATFORM_CONFIG, SUBSCRIPTION_PLANS } from '../data/seedData';
import type {
  AccountRole,
  AdminSessionInfo,
  AppNotification,
  AppNotificationType,
  AuditLog,
  Booking,
  BookingStatus,
  CargoListing,
  ContactInquiry,
  Driver,
  DriverAvailability,
  Expense,
  FuelRecord,
  PaymentRecord,
  PlanId,
  PlatformConfig,
  SubscriptionState,
  SupportTicket,
  TransporterDirectoryEntry,
  Trip,
  TripStatus,
  Truck,
  UserProfile,
  UserRole,
  VehicleDocument,
} from '../types/fleet';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface FleetContextValue {
  authReady: boolean;
  supabaseConfigured: boolean;
  authUser: SupabaseAuthUser | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  isEffectiveAdmin: boolean;
  loadingData: boolean;
  passwordRecoveryMode: boolean;
  clearPasswordRecoveryMode: () => void;
  toasts: ToastMessage[];
  pushToast: (type: 'success' | 'error' | 'info', text: string) => void;
  dismissToast: (id: string) => void;

  // Auth actions
  loginWithGoogle: (selectedRole?: UserRole) => Promise<void>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    companyName: string;
    phone: string;
    city: string;
    role: UserRole;
  }) => Promise<{ requiresEmailConfirmation: boolean }>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  completePasswordReset: (newPassword: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateAccountProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city'>>) => Promise<void>;

  // Data collections
  trucks: Truck[];
  drivers: Driver[];
  cargoListings: CargoListing[];
  bookings: Booking[];
  trips: Trip[];
  expenses: Expense[];
  fuelRecords: FuelRecord[];
  documents: VehicleDocument[];
  notifications: AppNotification[];
  transporters: TransporterDirectoryEntry[];
  subscription: SubscriptionState;
  payments: PaymentRecord[];
  tickets: SupportTicket[];
  allUsers: UserProfile[];
  allSubscriptions: SubscriptionState[];
  auditLogs: AuditLog[];
  contactInquiries: ContactInquiry[];
  platformConfig: PlatformConfig;

  // Super Admin Auth, 2FA, & Session State
  adminSessionToken: string | null;
  adminSessionInfo: AdminSessionInfo | null;
  admin2faEnabled: boolean;
  admin2faVerified: boolean;
  adminSessionsList: AdminSessionInfo[];
  establishAdminServerSession: () => Promise<{ twoFactorRequired: boolean }>;
  setupAdmin2fa: () => Promise<{ secret: string; otpauthUrl: string }>;
  verifyAdmin2fa: (code: string) => Promise<void>;
  disableAdmin2fa: () => Promise<void>;
  fetchAdminSessions: () => Promise<void>;
  revokeAdminSession: (sessionId: string) => Promise<void>;
  refreshAdminWorkspace: () => Promise<void>;
  adminRecordExport: (reportType: string, rowCount: number) => Promise<void>;
  adminResetPlatformDatabase: (confirmPhrase: string) => Promise<{ totalDeleted: number }>;
  adminLogout: () => Promise<void>;

  // CRUD actions
  addTruck: (truck: Omit<Truck, 'id' | 'ownerId' | 'verified' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTruck: (id: string, updates: Partial<Truck>) => Promise<void>;
  deleteTruck: (id: string) => Promise<void>;
  addVehicleDocument: (docData: Omit<VehicleDocument, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;

  addDriver: (driver: Omit<Driver, 'id' | 'ownerId' | 'totalTrips' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateDriver: (id: string, updates: Partial<Driver>) => Promise<void>;
  deleteDriver: (id: string) => Promise<void>;
  setDriverAvailability: (id: string, status: DriverAvailability) => Promise<void>;

  createCargoListing: (listing: Omit<CargoListing, 'id' | 'providerId' | 'status' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  reportCargoListing: (listingId: string, reason: string) => Promise<void>;
  requestLoadBooking: (params: {
    listing: CargoListing;
    truck: Truck;
    matchScore: number;
    notes: string;
  }) => Promise<void>;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => Promise<void>;

  updateTripStatus: (tripId: string, status: TripStatus, deliveryProofNote?: string) => Promise<void>;
  createTrip: (trip: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;

  addExpense: (expense: Omit<Expense, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  addFuelRecord: (record: Omit<FuelRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;

  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  changeSubscriptionPlan: (planId: PlanId, billingCycle: 'monthly' | 'annual' | 'custom') => Promise<void>;

  submitSupportTicket: (ticket: { subject: string; category: SupportTicket['category']; description: string }) => Promise<void>;
  submitContactInquiry: (inquiry: { name: string; email: string; phone: string; role: string; message: string }) => Promise<void>;

  // Admin actions
  adminVerifyTransporter: (transporterId: string, verified: boolean) => Promise<void>;
  adminVerifyTruck: (truckId: string, verified: boolean) => Promise<void>;
  adminRemoveSuspiciousTruck: (truckId: string, reason: string) => Promise<void>;
  adminToggleUserSuspension: (uid: string, suspended: boolean) => Promise<void>;
  adminVerifyUser: (uid: string, status: 'verified' | 'rejected') => Promise<void>;
  adminUpdateUser: (
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city' | 'state' | 'subscriptionPlan'>>
  ) => Promise<void>;
  adminDeleteUser: (uid: string, reason: string) => Promise<void>;
  adminVerifyDriverLicense: (driverId: string, verified: boolean) => Promise<void>;
  adminToggleDriverReport: (driverId: string, reported: boolean, reason?: string) => Promise<void>;
  adminLogPiiAccess: (targetType: string, targetId: string, summary: string) => Promise<void>;
  adminResolveListingReport: (listingId: string, newStatus: 'open' | 'cancelled', reason?: string) => Promise<void>;
  adminUpdateTicketStatus: (ticketId: string, status: SupportTicket['status']) => Promise<void>;
  adminUpdateTicketDetails: (
    ticketId: string,
    updates: Partial<Pick<SupportTicket, 'status' | 'internalNotes' | 'adminResponse' | 'assignedTo'>>
  ) => Promise<void>;
  adminUpdateSubscriptionStatus: (userId: string, status: SubscriptionState['status']) => Promise<void>;
  adminHandlePaymentRefund: (paymentId: string, action: 'approved' | 'rejected') => Promise<void>;
  adminBroadcastNotification: (params: {
    title: string;
    message: string;
    type: AppNotificationType;
    targetRole: 'all' | UserRole;
  }) => Promise<number>;
  adminUpdatePlatformConfig: (updates: Partial<Omit<PlatformConfig, 'id' | 'updatedAt'>>) => Promise<void>;
}

const FleetContext = createContext<FleetContextValue | null>(null);

function makeToastId(): string {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function checkUrlRecoverySignal(): boolean {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return searchParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery';
}

export function FleetProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<SupabaseAuthUser | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(() => checkUrlRecoverySignal());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [cargoListings, setCargoListings] = useState<CargoListing[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [fuelRecords, setFuelRecords] = useState<FuelRecord[]>([]);
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [transporters, setTransporters] = useState<TransporterDirectoryEntry[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionState>({
    userId: '',
    planId: 'free',
    status: 'active',
    billingCycle: 'monthly',
    amountInr: 0,
  });
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allSubscriptions, setAllSubscriptions] = useState<SubscriptionState[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [contactInquiries, setContactInquiries] = useState<ContactInquiry[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);

  // Super Admin session / 2FA state (tokens stored strictly in React memory)
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [adminSessionInfo, setAdminSessionInfo] = useState<AdminSessionInfo | null>(null);
  const [admin2faEnabled, setAdmin2faEnabled] = useState(false);
  const [admin2faVerified, setAdmin2faVerified] = useState(false);
  const [adminSessionsList, setAdminSessionsList] = useState<AdminSessionInfo[]>([]);

  const pendingRegistrationRef = useRef<Promise<unknown> | null>(null);
  const adminTokenRef = useRef<string | null>(null);

  useEffect(() => {
    adminTokenRef.current = adminSessionToken;
  }, [adminSessionToken]);

  const pushToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = makeToastId();
    setToasts((prev) => {
      if (prev.some((t) => t.text === text)) return prev;
      return [...prev.slice(-3), { id, type, text }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearPasswordRecoveryMode = useCallback(() => {
    setPasswordRecoveryMode(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.get('type') === 'recovery') {
        url.searchParams.delete('type');
      }
      if (url.hash.includes('type=recovery')) {
        url.hash = '';
      }
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, []);

  const isAdmin = useMemo(() => {
    if (!authUser) return false;
    return Boolean(
      isAdminDoc &&
        adminSessionToken &&
        adminSessionInfo?.role === 'super_admin' &&
        profile?.role === 'super_admin'
    );
  }, [authUser, isAdminDoc, adminSessionToken, adminSessionInfo, profile]);

  const isEffectiveAdmin = isAdmin;

  const clearWorkspaceArrays = useCallback(() => {
    setTrucks([]);
    setDrivers([]);
    setCargoListings([]);
    setBookings([]);
    setTrips([]);
    setExpenses([]);
    setFuelRecords([]);
    setDocuments([]);
    setNotifications([]);
    setTransporters([]);
    setPayments([]);
    setTickets([]);
    setAllUsers([]);
    setAllSubscriptions([]);
    setAuditLogs([]);
    setContactInquiries([]);
    setSubscription({
      userId: '',
      planId: 'free',
      status: 'active',
      billingCycle: 'monthly',
      amountInr: 0,
    });
  }, []);

  const loadUserWorkspaceFromSupabase = useCallback(
    async (userId: string, adminFlag: boolean, userRole: AccountRole) => {
      if (!supabase) return;
      setLoadingData(true);
      try {
        const transportersReq = supabase
          .from('transporters')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(adminFlag ? 500 : 100);

        const loadsReq = supabase
          .from('loads')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(adminFlag ? 500 : 100);

        const trucksReq = adminFlag
          ? supabase.from('trucks').select('*').order('created_at', { ascending: false }).limit(500)
          : supabase
              .from('trucks')
              .select('*')
              .eq('owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const driversReq = adminFlag
          ? supabase.from('drivers').select('*').order('created_at', { ascending: false }).limit(500)
          : userRole === 'driver'
          ? supabase.from('drivers').select('*').eq('driver_uid', userId).limit(20)
          : supabase
              .from('drivers')
              .select('*')
              .eq('owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const tripsReq = adminFlag
          ? supabase.from('trips').select('*').order('created_at', { ascending: false }).limit(500)
          : userRole === 'driver'
          ? supabase
              .from('trips')
              .select('*')
              .eq('driver_uid', userId)
              .order('created_at', { ascending: false })
              .limit(100)
          : userRole === 'cargo_provider'
          ? supabase
              .from('trips')
              .select('*')
              .eq('provider_id', userId)
              .order('created_at', { ascending: false })
              .limit(100)
          : supabase
              .from('trips')
              .select('*')
              .eq('owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const bookingsReq = adminFlag
          ? supabase.from('bookings').select('*').order('created_at', { ascending: false }).limit(500)
          : userRole === 'cargo_provider'
          ? supabase
              .from('bookings')
              .select('*')
              .eq('provider_id', userId)
              .order('created_at', { ascending: false })
              .limit(100)
          : supabase
              .from('bookings')
              .select('*')
              .eq('truck_owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const expensesReq = adminFlag
          ? supabase.from('expenses').select('*').order('created_at', { ascending: false }).limit(500)
          : supabase
              .from('expenses')
              .select('*')
              .eq('owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const fuelReq = adminFlag
          ? supabase.from('fuel_records').select('*').order('created_at', { ascending: false }).limit(500)
          : supabase
              .from('fuel_records')
              .select('*')
              .eq('owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const docsReq = adminFlag
          ? supabase.from('vehicle_documents').select('*').order('created_at', { ascending: false }).limit(500)
          : supabase
              .from('vehicle_documents')
              .select('*')
              .eq('owner_id', userId)
              .order('created_at', { ascending: false })
              .limit(100);

        const notifReq = adminFlag
          ? supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(300)
          : supabase
              .from('notifications')
              .select('*')
              .eq('user_id', userId)
              .order('created_at', { ascending: false })
              .limit(50);

        const subReq = supabase.from('subscriptions').select('*').eq('user_id', userId).maybeSingle();

        const payReq = adminFlag
          ? supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(500)
          : supabase
              .from('payments')
              .select('*')
              .eq('user_id', userId)
              .order('created_at', { ascending: false })
              .limit(50);

        const ticketReq = adminFlag
          ? supabase.from('support_tickets').select('*').order('created_at', { ascending: false }).limit(500)
          : supabase
              .from('support_tickets')
              .select('*')
              .eq('user_id', userId)
              .order('created_at', { ascending: false })
              .limit(50);

        const [
          transportersRes,
          loadsRes,
          trucksRes,
          driversRes,
          tripsRes,
          bookingsRes,
          expensesRes,
          fuelRes,
          docsRes,
          notifRes,
          subRes,
          payRes,
          ticketRes,
        ] = await Promise.all([
          transportersReq,
          loadsReq,
          trucksReq,
          driversReq,
          tripsReq,
          bookingsReq,
          expensesReq,
          fuelReq,
          docsReq,
          notifReq,
          subReq,
          payReq,
          ticketReq,
        ]);

        setTransporters((transportersRes.data || []).map((r) => mapTransporterRow(r as Record<string, unknown>)));
        setCargoListings((loadsRes.data || []).map((r) => mapLoadRow(r as Record<string, unknown>)));
        setTrucks((trucksRes.data || []).map((r) => mapTruckRow(r as Record<string, unknown>)));
        setDrivers((driversRes.data || []).map((r) => mapDriverRow(r as Record<string, unknown>)));
        setTrips((tripsRes.data || []).map((r) => mapTripRow(r as Record<string, unknown>)));
        setBookings((bookingsRes.data || []).map((r) => mapBookingRow(r as Record<string, unknown>)));
        setExpenses((expensesRes.data || []).map((r) => mapExpenseRow(r as Record<string, unknown>)));
        setFuelRecords((fuelRes.data || []).map((r) => mapFuelRecordRow(r as Record<string, unknown>)));
        setDocuments((docsRes.data || []).map((r) => mapVehicleDocumentRow(r as Record<string, unknown>)));
        setNotifications((notifRes.data || []).map((r) => mapNotificationRow(r as Record<string, unknown>)));
        setPayments((payRes.data || []).map((r) => mapPaymentRow(r as Record<string, unknown>)));
        setTickets((ticketRes.data || []).map((r) => mapSupportTicketRow(r as Record<string, unknown>)));

        if (subRes.data) {
          setSubscription(mapSubscriptionRow(subRes.data as Record<string, unknown>));
        } else {
          setSubscription({
            userId,
            planId: 'free',
            status: 'active',
            billingCycle: 'monthly',
            amountInr: 0,
          });
        }

        if (adminFlag) {
          const [usersRes, auditRes, allSubsRes, inquiriesRes, cfgRes] = await Promise.all([
            supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
            supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(500),
            supabase.from('subscriptions').select('*').limit(500),
            supabase.from('contact_inquiries').select('*').order('created_at', { ascending: false }).limit(300),
            supabase.from('platform_config').select('*').eq('id', 'global').maybeSingle(),
          ]);

          setAllUsers((usersRes.data || []).map((r) => mapProfileRow(r as Record<string, unknown>)));
          setAuditLogs((auditRes.data || []).map((r) => mapAuditLogRow(r as Record<string, unknown>)));
          setAllSubscriptions((allSubsRes.data || []).map((r) => mapSubscriptionRow(r as Record<string, unknown>)));
          setContactInquiries(
            (inquiriesRes.data || []).map((r) => mapContactInquiryRow(r as Record<string, unknown>))
          );
          if (cfgRes.data) {
            setPlatformConfig(mapPlatformConfigRow(cfgRes.data as Record<string, unknown>));
          }
        }
      } catch (err) {
        console.error('Error loading Supabase workspace:', err);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  const bootstrapSession = useCallback(
    async (session: Session | null) => {
      if (!supabase) {
        setAuthReady(true);
        return;
      }

      const sbUser = session?.user ?? null;
      setAuthUser(sbUser);
      const isVerified = Boolean(sbUser?.email_confirmed_at || sbUser?.confirmed_at);
      setEmailVerified(isVerified);

      if (!sbUser) {
        setProfile(null);
        setIsAdminDoc(false);
        setAdminSessionToken(null);
        setAdminSessionInfo(null);
        setAdmin2faEnabled(false);
        setAdmin2faVerified(false);
        setAdminSessionsList([]);
        clearWorkspaceArrays();
        setAuthReady(true);
        return;
      }

      if (pendingRegistrationRef.current) {
        await pendingRegistrationRef.current.catch(() => null);
      }

      clearWorkspaceArrays();

      try {
        const [profileRes, adminRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', sbUser.id).maybeSingle(),
          supabase.from('admins').select('*').eq('uid', sbUser.id).maybeSingle(),
        ]);

        const existingUser = profileRes.data
          ? mapProfileRow(profileRes.data as Record<string, unknown>)
          : null;

        const dbHasAdminRole =
          (adminRes.data && adminRes.data.active !== false && adminRes.data.role === 'super_admin') ||
          existingUser?.role === 'super_admin';

        const isPrimaryCeoEmail =
          isVerified && sbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

        let backendSessionVerified = false;
        let resolvedProfileLabel: string | undefined = existingUser?.profileLabel;

        if ((dbHasAdminRole || isPrimaryCeoEmail) && session?.access_token) {
          try {
            const res = await fetch('/api/admin/auth/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ accessToken: session.access_token }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data.session?.role === 'super_admin' && data.sessionToken) {
                backendSessionVerified = true;
                resolvedProfileLabel = data.session.profileLabel || CEO_PROFILE_LABEL;
                setAdminSessionToken(data.sessionToken);
                setAdminSessionInfo(data.session);
                setAdmin2faEnabled(Boolean(data.twoFactorEnabled));
                setAdmin2faVerified(!data.twoFactorRequired);
              }
            }
          } catch {
            backendSessionVerified = false;
          }
        }

        const adminConfirmed = backendSessionVerified;
        setIsAdminDoc(adminConfirmed);

        let userProfile: UserProfile;
        if (existingUser) {
          const resolvedRole = resolveAccountRole({
            existingRole: existingUser.role,
            adminConfirmed,
          });
          userProfile = {
            ...existingUser,
            uid: sbUser.id,
            role: resolvedRole,
            profileLabel: adminConfirmed ? resolvedProfileLabel || CEO_PROFILE_LABEL : existingUser.profileLabel,
            isAdmin: adminConfirmed,
          };
        } else {
          let pendingMeta: Partial<{
            role: UserRole;
            displayName: string;
            companyName: string;
            phone: string;
            city: string;
          }> = {};
          try {
            const rawPending = localStorage.getItem('fleetmind_pending_profile');
            if (rawPending) pendingMeta = JSON.parse(rawPending);
          } catch {
            pendingMeta = {};
          }
          const userMeta = (sbUser.user_metadata || {}) as Record<string, unknown>;
          const fallbackRole = resolveAccountRole({
            pendingRole: pendingMeta.role || userMeta.role || localStorage.getItem('fleetmind_pending_role'),
            adminConfirmed,
          });
          localStorage.removeItem('fleetmind_pending_role');
          localStorage.removeItem('fleetmind_pending_profile');

          const displayName =
            pendingMeta.displayName?.trim() ||
            (typeof userMeta.display_name === 'string' ? userMeta.display_name : '') ||
            (typeof userMeta.full_name === 'string' ? userMeta.full_name : '') ||
            sbUser.email?.split('@')[0] ||
            'FleetMind User';

          const cleanCompany =
            pendingMeta.companyName?.trim() ||
            (typeof userMeta.company_name === 'string' ? userMeta.company_name.trim() : undefined);
          const cleanPhone =
            pendingMeta.phone?.trim() ||
            (typeof userMeta.phone === 'string' ? userMeta.phone.trim() : undefined);
          const cleanCity =
            pendingMeta.city?.trim() ||
            (typeof userMeta.city === 'string' ? userMeta.city.trim() : undefined);

          userProfile = {
            uid: sbUser.id,
            email: (sbUser.email || '').toLowerCase(),
            displayName,
            ...(cleanPhone ? { phone: cleanPhone } : {}),
            ...(cleanCompany ? { companyName: cleanCompany } : {}),
            ...(cleanCity ? { city: cleanCity } : {}),
            role: fallbackRole,
            ...(adminConfirmed ? { profileLabel: CEO_PROFILE_LABEL } : {}),
            verified: adminConfirmed,
            verificationStatus: adminConfirmed ? 'verified' : 'pending',
            suspended: false,
            subscriptionPlan: adminConfirmed ? 'enterprise' : 'free',
            lastActiveAt: new Date().toISOString(),
            isAdmin: adminConfirmed,
          };

          await supabase
            .from('profiles')
            .upsert(
              {
                id: sbUser.id,
                email: userProfile.email,
                display_name: userProfile.displayName,
                phone: userProfile.phone || null,
                company_name: userProfile.companyName || null,
                city: userProfile.city || null,
                role: adminConfirmed ? 'super_admin' : fallbackRole,
                verified: adminConfirmed,
                verification_status: adminConfirmed ? 'verified' : 'pending',
                suspended: false,
                subscription_plan: adminConfirmed ? 'enterprise' : 'free',
                last_active_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            );

          if (!adminConfirmed && (fallbackRole === 'transporter' || fallbackRole === 'truck_owner')) {
            await supabase
              .from('transporters')
              .upsert(
                {
                  owner_id: sbUser.id,
                  company_name: cleanCompany || displayName,
                  city: cleanCity || 'Delhi',
                  fleet_size: 0,
                  service_corridors: 'Pan-India',
                  verified: false,
                },
                { onConflict: 'owner_id' }
              );
          } else if (!adminConfirmed && fallbackRole === 'driver') {
            await supabase
              .from('drivers')
              .insert({
                owner_id: sbUser.id,
                driver_uid: sbUser.id,
                name: displayName,
                phone: cleanPhone || '+91 0000000000',
                license_number: 'PENDING-KYC',
                license_expiry: '2028-12-31',
                availability_status: 'Available',
                license_verified: false,
                reported: false,
                total_trips: 0,
              });
          } else if (!adminConfirmed && fallbackRole === 'cargo_provider') {
            await supabase
              .from('cargo_providers')
              .upsert(
                {
                  owner_id: sbUser.id,
                  company_name: cleanCompany || displayName,
                  city: cleanCity || 'Delhi',
                  verified: false,
                },
                { onConflict: 'owner_id' }
              );
          }
        }

        setProfile(userProfile);
        await loadUserWorkspaceFromSupabase(sbUser.id, adminConfirmed, userProfile.role);
      } catch (err) {
        console.error('Supabase auth bootstrap error:', err);
      } finally {
        setAuthReady(true);
      }
    },
    [clearWorkspaceArrays, loadUserWorkspaceFromSupabase]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      void bootstrapSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT') {
        void bootstrapSession(null);
        return;
      }
      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        void bootstrapSession(session);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [bootstrapSession]);

  const loginWithGoogle = useCallback(
    async (selectedRole: UserRole = 'transporter') => {
      try {
        const sb = requireSupabaseClient();
        localStorage.setItem('fleetmind_pending_role', selectedRole);
        localStorage.setItem('fleetmind_pending_profile', JSON.stringify({ role: selectedRole }));
        const currentPath =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
            ? '/admin'
            : '/';
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}${currentPath}` : undefined;

        const { error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            queryParams: {
              prompt: 'select_account',
            },
          },
        });
        if (error) throw error;
      } catch (err) {
        localStorage.removeItem('fleetmind_pending_role');
        localStorage.removeItem('fleetmind_pending_profile');
        const msg = formatSupabaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      }
    },
    [pushToast]
  );

  const registerWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      companyName: string;
      phone: string;
      city: string;
      role: UserRole;
    }): Promise<{ requiresEmailConfirmation: boolean }> => {
      const normalizedEmail = params.email.trim().toLowerCase();
      let resolveReg!: () => void;
      const regBarrier = new Promise<void>((resolve) => {
        resolveReg = resolve;
      });
      pendingRegistrationRef.current = regBarrier;

      try {
        const sb = requireSupabaseClient();
        const cleanName = params.displayName.trim() || normalizedEmail.split('@')[0] || 'FleetMind User';
        const cleanCompany = params.companyName.trim();
        const cleanPhone = params.phone.trim();
        const cleanCity = params.city.trim() || 'Jaipur';

        localStorage.setItem('fleetmind_pending_role', params.role);
        localStorage.setItem(
          'fleetmind_pending_profile',
          JSON.stringify({
            role: params.role,
            displayName: cleanName,
            companyName: cleanCompany,
            phone: cleanPhone,
            city: cleanCity,
          })
        );

        const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;

        const { data, error } = await sb.auth.signUp({
          email: normalizedEmail,
          password: params.password,
          options: {
            emailRedirectTo: redirectTo,
            data: {
              display_name: cleanName,
              company_name: cleanCompany || `${cleanName} Logistics`,
              phone: cleanPhone,
              city: cleanCity,
              role: params.role,
            },
          },
        });

        if (error) throw error;

        // Supabase returns empty identities array when email already exists under anti-enumeration mode
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new Error(
            'An account with this email already exists. Please sign in or reset your password instead.'
          );
        }

        const requiresEmailConfirmation = !data.session;

        if (data.user && data.session) {
          setEmailVerified(Boolean(data.user.email_confirmed_at || data.user.confirmed_at));
          pushToast('success', 'Account created and signed in successfully.');
        } else {
          pushToast(
            'success',
            `Verification link sent to ${normalizedEmail}. Confirm your email to activate your FleetMind dashboard.`
          );
        }

        return { requiresEmailConfirmation };
      } catch (err) {
        localStorage.removeItem('fleetmind_pending_role');
        localStorage.removeItem('fleetmind_pending_profile');
        const msg = formatSupabaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      } finally {
        resolveReg();
        pendingRegistrationRef.current = null;
      }
    },
    [pushToast]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const sb = requireSupabaseClient();
        const { data, error } = await sb.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;
        setEmailVerified(Boolean(data.user?.email_confirmed_at || data.user?.confirmed_at));
        pushToast('success', 'Welcome back to FleetMind.');
      } catch (err) {
        const msg = formatSupabaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      }
    },
    [pushToast]
  );

  const requestPasswordReset = useCallback(
    async (email: string) => {
      try {
        const sb = requireSupabaseClient();
        const cleanEmail = email.trim().toLowerCase();
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/?type=recovery` : undefined;
        const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
        if (error) throw error;
        pushToast('success', `Password reset instructions sent to ${cleanEmail}.`);
      } catch (err) {
        const msg = formatSupabaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      }
    },
    [pushToast]
  );

  const completePasswordReset = useCallback(
    async (newPassword: string) => {
      try {
        const sb = requireSupabaseClient();
        const { error } = await sb.auth.updateUser({ password: newPassword });
        if (error) throw error;
        clearPasswordRecoveryMode();
        pushToast('success', 'Password updated successfully. You are now signed in.');
      } catch (err) {
        const msg = formatSupabaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      }
    },
    [clearPasswordRecoveryMode, pushToast]
  );

  const resendVerification = useCallback(async () => {
    if (!supabase || !authUser?.email) return;
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: authUser.email,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
      if (error) throw error;
      pushToast('success', 'Verification email sent. Please check your inbox and spam folder.');
    } catch (err) {
      pushToast('error', formatSupabaseAuthError(err));
    }
  }, [authUser, pushToast]);

  const refreshEmailVerification = useCallback(async () => {
    if (!supabase) return false;
    try {
      await supabase.auth.refreshSession();
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      const verified = Boolean(data.user?.email_confirmed_at || data.user?.confirmed_at);
      setEmailVerified(verified);
      if (verified && data.user) {
        if (profile) {
          await loadUserWorkspaceFromSupabase(data.user.id, isAdminDoc, profile.role);
        }
        pushToast('success', 'Email verified! Full Supabase workspace access is now active.');
        return true;
      }
      pushToast('info', 'Email is not verified yet. Please click the confirmation link in your inbox first.');
      return false;
    } catch (err) {
      pushToast('error', formatSupabaseAuthError(err));
      return false;
    }
  }, [profile, isAdminDoc, loadUserWorkspaceFromSupabase, pushToast]);

  useEffect(() => {
    if (!authUser || emailVerified || !supabase) return;
    const handleFocus = async () => {
      if (!supabase) return;
      try {
        const { data } = await supabase.auth.getUser();
        const verified = Boolean(data.user?.email_confirmed_at || data.user?.confirmed_at);
        if (verified && data.user) {
          setEmailVerified(true);
          await supabase.auth.refreshSession();
          if (profile) {
            await loadUserWorkspaceFromSupabase(data.user.id, isAdminDoc, profile.role);
          }
          pushToast('success', 'Email verified! Workspace synced.');
        }
      } catch {
        // silent background check
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [authUser, emailVerified, profile, isAdminDoc, loadUserWorkspaceFromSupabase, pushToast]);

  const logout = useCallback(async () => {
    if (adminTokenRef.current) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminTokenRef.current}` },
      }).catch(() => null);
    }
    if (supabase) {
      await supabase.auth.signOut().catch(() => null);
    }
    setAuthUser(null);
    setEmailVerified(false);
    setIsAdminDoc(false);
    setAdminSessionToken(null);
    setAdminSessionInfo(null);
    setAdmin2faEnabled(false);
    setAdmin2faVerified(false);
    setAdminSessionsList([]);
    setProfile(null);
    clearPasswordRecoveryMode();
    clearWorkspaceArrays();
    pushToast('info', 'Signed out of FleetMind.');
  }, [clearPasswordRecoveryMode, clearWorkspaceArrays, pushToast]);

  const updateAccountProfile = useCallback(
    async (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city'>>) => {
      if (!profile || !authUser) return;
      const sb = requireSupabaseClient();
      const dbUpdates: Record<string, unknown> = {};
      if (updates.displayName !== undefined) dbUpdates.display_name = updates.displayName;
      if (updates.phone !== undefined) dbUpdates.phone = updates.phone;
      if (updates.companyName !== undefined) dbUpdates.company_name = updates.companyName;
      if (updates.city !== undefined) dbUpdates.city = updates.city;

      const { error } = await sb.from('profiles').update(dbUpdates).eq('id', authUser.id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      pushToast('success', 'Profile settings updated.');
    },
    [profile, authUser, pushToast]
  );

  // --- TRUCK CRUD ---
  const addTruck = useCallback(
    async (truckData: Omit<Truck, 'id' | 'ownerId' | 'verified' | 'createdAt' | 'updatedAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('trucks')
        .insert({
          owner_id: authUser.id,
          registration_number: truckData.registrationNumber,
          truck_type: truckData.truckType,
          capacity_tons: truckData.capacityTons,
          fuel_type: truckData.fuelType,
          driver_id: truckData.driverId || null,
          driver_name: truckData.driverName || null,
          current_location: truckData.currentLocation,
          availability_status: truckData.availabilityStatus,
          insurance_expiry: truckData.insuranceExpiry,
          fitness_expiry: truckData.fitnessExpiry,
          verified: false,
          documents_count: 0,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setTrucks((prev) => [mapTruckRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', `Truck ${truckData.registrationNumber} added to your fleet.`);
    },
    [authUser, pushToast]
  );

  const updateTruck = useCallback(
    async (id: string, updates: Partial<Truck>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const dbUpdates: Record<string, unknown> = {};
      if (updates.registrationNumber !== undefined) dbUpdates.registration_number = updates.registrationNumber;
      if (updates.truckType !== undefined) dbUpdates.truck_type = updates.truckType;
      if (updates.capacityTons !== undefined) dbUpdates.capacity_tons = updates.capacityTons;
      if (updates.fuelType !== undefined) dbUpdates.fuel_type = updates.fuelType;
      if (updates.driverId !== undefined) dbUpdates.driver_id = updates.driverId || null;
      if (updates.driverName !== undefined) dbUpdates.driver_name = updates.driverName || null;
      if (updates.currentLocation !== undefined) dbUpdates.current_location = updates.currentLocation;
      if (updates.availabilityStatus !== undefined) dbUpdates.availability_status = updates.availabilityStatus;
      if (updates.insuranceExpiry !== undefined) dbUpdates.insurance_expiry = updates.insuranceExpiry;
      if (updates.fitnessExpiry !== undefined) dbUpdates.fitness_expiry = updates.fitnessExpiry;
      if (updates.documentsCount !== undefined) dbUpdates.documents_count = updates.documentsCount;

      const { error } = await sb.from('trucks').update(dbUpdates).eq('id', id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setTrucks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
      pushToast('success', 'Truck details updated.');
    },
    [authUser, pushToast]
  );

  const deleteTruck = useCallback(
    async (id: string) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { error } = await sb.from('trucks').delete().eq('id', id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setTrucks((prev) => prev.filter((t) => t.id !== id));
      pushToast('info', 'Truck removed from fleet.');
    },
    [authUser, pushToast]
  );

  const addVehicleDocument = useCallback(
    async (docData: Omit<VehicleDocument, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('vehicle_documents')
        .insert({
          owner_id: authUser.id,
          truck_id: docData.truckId,
          doc_type: docData.docType,
          file_name: docData.fileName,
          expiry_date: docData.expiryDate,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setDocuments((prev) => [mapVehicleDocumentRow(data as Record<string, unknown>), ...prev]);
      setTrucks((prev) =>
        prev.map((t) => (t.id === docData.truckId ? { ...t, documentsCount: (t.documentsCount || 0) + 1 } : t))
      );
      pushToast('success', `${docData.docType} document saved.`);
    },
    [authUser, pushToast]
  );

  // --- DRIVER CRUD ---
  const addDriver = useCallback(
    async (driverData: Omit<Driver, 'id' | 'ownerId' | 'totalTrips' | 'createdAt' | 'updatedAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('drivers')
        .insert({
          owner_id: authUser.id,
          driver_uid: driverData.driverUid || null,
          name: driverData.name,
          phone: driverData.phone,
          license_number: driverData.licenseNumber,
          license_expiry: driverData.licenseExpiry,
          assigned_truck_id: driverData.assignedTruckId || null,
          availability_status: driverData.availabilityStatus,
          state: driverData.state || null,
          total_trips: 0,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setDrivers((prev) => [mapDriverRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', `Driver ${driverData.name} added.`);
    },
    [authUser, pushToast]
  );

  const updateDriver = useCallback(
    async (id: string, updates: Partial<Driver>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const dbUpdates: Record<string, unknown> = {};
      if (updates.driverUid !== undefined) dbUpdates.driver_uid = updates.driverUid || null;
      if (updates.name !== undefined) dbUpdates.name = updates.name;
      if (updates.phone !== undefined) dbUpdates.phone = updates.phone;
      if (updates.licenseNumber !== undefined) dbUpdates.license_number = updates.licenseNumber;
      if (updates.licenseExpiry !== undefined) dbUpdates.license_expiry = updates.licenseExpiry;
      if (updates.assignedTruckId !== undefined) dbUpdates.assigned_truck_id = updates.assignedTruckId || null;
      if (updates.availabilityStatus !== undefined) dbUpdates.availability_status = updates.availabilityStatus;
      if (updates.totalTrips !== undefined) dbUpdates.total_trips = updates.totalTrips;

      const { error } = await sb.from('drivers').update(dbUpdates).eq('id', id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setDrivers((prev) => prev.map((d) => (d.id === id ? { ...d, ...updates } : d)));
      pushToast('success', 'Driver profile updated.');
    },
    [authUser, pushToast]
  );

  const deleteDriver = useCallback(
    async (id: string) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { error } = await sb.from('drivers').delete().eq('id', id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setDrivers((prev) => prev.filter((d) => d.id !== id));
      pushToast('info', 'Driver removed.');
    },
    [authUser, pushToast]
  );

  const setDriverAvailability = useCallback(
    async (id: string, status: DriverAvailability) => {
      await updateDriver(id, { availabilityStatus: status });
    },
    [updateDriver]
  );

  // --- MARKETPLACE & BOOKINGS ---
  const createCargoListing = useCallback(
    async (listing: Omit<CargoListing, 'id' | 'providerId' | 'status' | 'createdAt' | 'updatedAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('loads')
        .insert({
          provider_id: authUser.id,
          company_name: listing.companyName,
          pickup_location: listing.pickupLocation,
          delivery_location: listing.deliveryLocation,
          cargo_type: listing.cargoType,
          weight_tons: listing.weightTons,
          required_truck_type: listing.requiredTruckType,
          pickup_date: listing.pickupDate,
          offered_price_inr: listing.offeredPriceInr,
          status: 'open',
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setCargoListings((prev) => [mapLoadRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', 'Cargo load posted to FleetMind Marketplace.');
    },
    [authUser, pushToast]
  );

  const reportCargoListing = useCallback(
    async (listingId: string, reason: string) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { error } = await sb
        .from('loads')
        .update({ status: 'reported', reported_reason: reason })
        .eq('id', listingId);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setCargoListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, status: 'reported', reportedReason: reason } : l))
      );
      pushToast('info', 'Listing flagged for administrator review.');
    },
    [authUser, pushToast]
  );

  const requestLoadBooking = useCallback(
    async ({
      listing,
      truck,
      matchScore,
      notes,
    }: {
      listing: CargoListing;
      truck: Truck;
      matchScore: number;
      notes: string;
    }) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const truckOwnerId = truck.ownerId || authUser.id;
      const { data, error } = await sb
        .from('bookings')
        .insert({
          listing_id: listing.id,
          provider_id: listing.providerId,
          truck_owner_id: truckOwnerId,
          truck_id: truck.id,
          truck_registration: truck.registrationNumber,
          match_score: matchScore,
          offered_price_inr: listing.offeredPriceInr,
          status: 'requested',
          notes: notes || `Assigned ${truck.registrationNumber} (${truck.truckType})`,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setBookings((prev) => [mapBookingRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', `Booking request sent for ${listing.pickupLocation} → ${listing.deliveryLocation}.`);
    },
    [authUser, pushToast]
  );

  const updateBookingStatus = useCallback(
    async (bookingId: string, status: BookingStatus) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { error } = await sb.from('bookings').update({ status }).eq('id', bookingId);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      const target = bookings.find((b) => b.id === bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status } : b)));
      if (status === 'confirmed' && target) {
        const listing = cargoListings.find((l) => l.id === target.listingId);
        await sb.from('loads').update({ status: 'booked' }).eq('id', target.listingId);
        setCargoListings((prev) =>
          prev.map((l) => (l.id === target.listingId ? { ...l, status: 'booked' } : l))
        );
        if (listing) {
          const { data: tripRow } = await sb
            .from('trips')
            .insert({
              owner_id: target.truckOwnerId,
              provider_id: target.providerId,
              truck_id: target.truckId,
              truck_registration: target.truckRegistration || null,
              origin: listing.pickupLocation,
              destination: listing.deliveryLocation,
              cargo_description: `${listing.cargoType} (${listing.weightTons}T)`,
              revenue_inr: target.offeredPriceInr,
              distance_km: 320,
              eta_hours: 6.5,
              status: 'scheduled',
              pickup_date: listing.pickupDate,
            })
            .select('*')
            .single();
          if (tripRow) {
            setTrips((prev) => [mapTripRow(tripRow as Record<string, unknown>), ...prev]);
          }
        }
      }
      pushToast('success', `Booking status updated to ${status}.`);
    },
    [authUser, bookings, cargoListings, pushToast]
  );

  // --- TRIPS ---
  const createTrip = useCallback(
    async (tripData: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('trips')
        .insert({
          owner_id: authUser.id,
          provider_id: tripData.providerId || null,
          truck_id: tripData.truckId,
          truck_registration: tripData.truckRegistration || null,
          driver_id: tripData.driverId || null,
          driver_uid: tripData.driverUid || null,
          driver_name: tripData.driverName || null,
          origin: tripData.origin,
          destination: tripData.destination,
          cargo_description: tripData.cargoDescription || null,
          revenue_inr: tripData.revenueInr,
          distance_km: tripData.distanceKm,
          eta_hours: tripData.etaHours ?? null,
          status: tripData.status,
          delivery_proof_note: tripData.deliveryProofNote || null,
          deviation_alert: Boolean(tripData.deviationAlert),
          pickup_date: tripData.pickupDate,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setTrips((prev) => [mapTripRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', `Trip ${tripData.origin} → ${tripData.destination} created.`);
    },
    [authUser, pushToast]
  );

  const updateTripStatus = useCallback(
    async (tripId: string, status: TripStatus, deliveryProofNote?: string) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const dbUpdates: Record<string, unknown> = { status };
      if (deliveryProofNote !== undefined) {
        dbUpdates.delivery_proof_note = deliveryProofNote;
      }
      const { error } = await sb.from('trips').update(dbUpdates).eq('id', tripId);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setTrips((prev) =>
        prev.map((t) =>
          t.id === tripId
            ? { ...t, status, ...(deliveryProofNote !== undefined ? { deliveryProofNote } : {}) }
            : t
        )
      );
      pushToast('success', `Trip status updated to ${status.replace('_', ' ')}.`);
    },
    [authUser, pushToast]
  );

  // --- EXPENSES & FUEL ---
  const addExpense = useCallback(
    async (expenseData: Omit<Expense, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('expenses')
        .insert({
          owner_id: authUser.id,
          truck_id: expenseData.truckId,
          truck_registration: expenseData.truckRegistration || null,
          trip_id: expenseData.tripId || null,
          category: expenseData.category,
          amount_inr: expenseData.amountInr,
          date: expenseData.date,
          notes: expenseData.notes || null,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setExpenses((prev) => [mapExpenseRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', `Logged ${expenseData.category} expense.`);
    },
    [authUser, pushToast]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { error } = await sb.from('expenses').delete().eq('id', id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      pushToast('info', 'Expense entry removed.');
    },
    [authUser, pushToast]
  );

  const addFuelRecord = useCallback(
    async (record: Omit<FuelRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('fuel_records')
        .insert({
          owner_id: authUser.id,
          truck_id: record.truckId,
          truck_registration: record.truckRegistration || null,
          liters: record.liters,
          cost_inr: record.costInr,
          odometer_km: record.odometerKm,
          distance_km: record.distanceKm,
          date: record.date,
          station: record.station || null,
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setFuelRecords((prev) => [mapFuelRecordRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', 'Fuel record added to Fuel Intelligence.');
    },
    [authUser, pushToast]
  );

  // --- NOTIFICATIONS ---
  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!authUser) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('notifications').update({ read: true }).eq('id', id);
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    [authUser, pushToast]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!authUser) return;
    const sb = requireSupabaseClient();
    await sb
      .from('notifications')
      .update({ read: true })
      .eq('user_id', authUser.id)
      .eq('read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast('info', 'All notifications marked as read.');
  }, [authUser, pushToast]);

  // --- SUBSCRIPTIONS & SANDBOX PAYMENTS ---
  const changeSubscriptionPlan = useCallback(
    async (planId: PlanId, billingCycle: 'monthly' | 'annual' | 'custom') => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
      const baseAmount = plan?.priceMonthlyInr ?? 0;
      const amountInr = billingCycle === 'annual' ? Math.round(baseAmount * 10) : baseAmount;

      const res = await fetch('/api/payments/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, billingCycle, amountInr }),
      });
      const payload = await res.json();
      if (!res.ok || payload.status !== 'sandbox_verified') {
        pushToast('error', payload.error || 'Sandbox payment confirmation failed.');
        throw new Error(payload.error || 'Payment verification failed');
      }

      const renewalDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const nextSub: SubscriptionState = {
        userId: authUser.id,
        planId,
        status: 'active',
        billingCycle,
        amountInr,
        renewalDate,
      };

      const [{ error: subErr }, { data: payRow, error: payErr }] = await Promise.all([
        sb.from('subscriptions').upsert(
          {
            user_id: authUser.id,
            plan_id: planId,
            status: 'active',
            billing_cycle: billingCycle,
            amount_inr: amountInr,
            renewal_date: renewalDate,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        ),
        sb
          .from('payments')
          .insert({
            user_id: authUser.id,
            plan_id: planId,
            amount_inr: amountInr,
            mode: 'sandbox',
            status: 'sandbox_verified',
            reference_id: payload.referenceId,
          })
          .select('*')
          .single(),
      ]);

      if (subErr) throw subErr;
      if (payErr) throw payErr;

      await sb.from('profiles').update({ subscription_plan: planId }).eq('id', authUser.id);

      setSubscription(nextSub);
      if (payRow) {
        setPayments((prev) => [mapPaymentRow(payRow as Record<string, unknown>), ...prev]);
      }
      setProfile((prev) => (prev ? { ...prev, subscriptionPlan: planId } : prev));
      pushToast(
        'success',
        `Plan switched to ${plan?.name} via Test/Sandbox Gateway (${payload.referenceId}).`
      );
    },
    [authUser, pushToast]
  );

  // --- SUPPORT & CONTACT ---
  const submitSupportTicket = useCallback(
    async (ticket: { subject: string; category: SupportTicket['category']; description: string }) => {
      if (!authUser) throw new Error('Authentication required.');
      const sb = requireSupabaseClient();
      const { data, error } = await sb
        .from('support_tickets')
        .insert({
          user_id: authUser.id,
          subject: ticket.subject,
          category: ticket.category,
          description: ticket.description,
          status: 'open',
        })
        .select('*')
        .single();
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      setTickets((prev) => [mapSupportTicketRow(data as Record<string, unknown>), ...prev]);
      pushToast('success', 'Support ticket submitted.');
    },
    [authUser, pushToast]
  );

  const submitContactInquiry = useCallback(
    async (inquiry: { name: string; email: string; phone: string; role: string; message: string }) => {
      if (!supabase) {
        pushToast('error', 'Supabase must be configured to submit inquiries.');
        throw new Error('Supabase is not configured.');
      }
      const { error } = await supabase.from('contact_inquiries').insert({
        name: inquiry.name.trim(),
        email: inquiry.email.trim(),
        phone: inquiry.phone.trim() || null,
        role: inquiry.role.trim() || null,
        message: inquiry.message.trim(),
      });
      if (error) {
        pushToast('error', error.message);
        throw error;
      }
      pushToast('success', 'Thank you! Our India logistics partnerships team will reach out shortly.');
    },
    [pushToast]
  );

  // --- ADMIN AUTH / 2FA / SESSIONS ---
  const establishAdminServerSession = useCallback(async () => {
    const sb = requireSupabaseClient();
    const { data: sessionData, error } = await sb.auth.getSession();
    if (error || !sessionData.session?.access_token) {
      throw new Error('Supabase authentication required.');
    }
    const res = await fetch('/api/admin/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken: sessionData.session.access_token }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to establish verified Super Admin session.');
    }
    setAdminSessionToken(data.sessionToken);
    setAdminSessionInfo(data.session);
    setIsAdminDoc(data.session?.role === 'super_admin');
    setAdmin2faEnabled(Boolean(data.twoFactorEnabled));
    setAdmin2faVerified(!data.twoFactorRequired);
    return { twoFactorRequired: Boolean(data.twoFactorRequired) };
  }, []);

  const setupAdmin2fa = useCallback(async () => {
    if (!adminSessionToken) throw new Error('Active admin session required.');
    const res = await fetch('/api/admin/2fa/setup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminSessionToken}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to initiate 2FA setup.');
    return { secret: String(data.secret), otpauthUrl: String(data.otpauthUrl) };
  }, [adminSessionToken]);

  const verifyAdmin2fa = useCallback(
    async (code: string) => {
      if (!adminSessionToken) throw new Error('Active admin session required.');
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');
      setAdmin2faEnabled(true);
      setAdmin2faVerified(true);
      if (data.session) setAdminSessionInfo(data.session);
      pushToast('success', 'Two-factor authentication verified.');
    },
    [adminSessionToken, pushToast]
  );

  const disableAdmin2fa = useCallback(async () => {
    if (!adminSessionToken) throw new Error('Active admin session required.');
    const res = await fetch('/api/admin/2fa/disable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminSessionToken}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to disable 2FA.');
    setAdmin2faEnabled(false);
    pushToast('info', 'Two-factor authentication disabled.');
  }, [adminSessionToken, pushToast]);

  const fetchAdminSessions = useCallback(async () => {
    if (!adminSessionToken) return;
    try {
      const res = await fetch('/api/admin/sessions', {
        headers: { Authorization: `Bearer ${adminSessionToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.sessions)) {
        setAdminSessionsList(data.sessions);
      }
    } catch {
      // silent
    }
  }, [adminSessionToken]);

  const revokeAdminSession = useCallback(
    async (sessionId: string) => {
      if (!adminSessionToken) return;
      const res = await fetch('/api/admin/sessions/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({ sessionId }),
      });
      if (res.ok) {
        setAdminSessionsList((prev) => prev.filter((s) => s.sessionId !== sessionId));
        if (adminSessionInfo?.sessionId === sessionId) {
          setAdminSessionToken(null);
          setAdminSessionInfo(null);
          setAdmin2faVerified(false);
        }
        pushToast('info', 'Admin session revoked.');
      }
    },
    [adminSessionToken, adminSessionInfo, pushToast]
  );

  const adminLogout = useCallback(async () => {
    await logout();
  }, [logout]);

  const writeAuditLog = useCallback(
    async (action: string, targetType: string, targetId: string, details: string) => {
      if (!isAdmin || !authUser || !supabase) return;
      const { data, error } = await supabase
        .from('audit_logs')
        .insert({
          actor_uid: authUser.id,
          action,
          target_type: targetType,
          target_id: targetId,
          details: details.slice(0, 290),
        })
        .select('*')
        .single();
      if (!error && data) {
        setAuditLogs((prev) => [mapAuditLogRow(data as Record<string, unknown>), ...prev]);
      }
    },
    [isAdmin, authUser]
  );

  const adminVerifyTransporter = useCallback(
    async (transporterId: string, verified: boolean) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('transporters').update({ verified }).eq('id', transporterId);
      if (error) throw error;
      await writeAuditLog('VERIFY_TRANSPORTER', 'transporter', transporterId, `Set verified=${verified}`);
      setTransporters((prev) => prev.map((t) => (t.id === transporterId ? { ...t, verified } : t)));
      pushToast('success', `Transporter verification ${verified ? 'approved' : 'revoked'}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminVerifyTruck = useCallback(
    async (truckId: string, verified: boolean) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('trucks').update({ verified }).eq('id', truckId);
      if (error) throw error;
      await writeAuditLog('VERIFY_TRUCK', 'truck', truckId, `Set verified=${verified}`);
      setTrucks((prev) => prev.map((t) => (t.id === truckId ? { ...t, verified } : t)));
      pushToast('success', `Truck verification ${verified ? 'approved' : 'revoked'}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminRemoveSuspiciousTruck = useCallback(
    async (truckId: string, reason: string) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb
        .from('trucks')
        .update({ availability_status: 'Inactive', verified: false })
        .eq('id', truckId);
      if (error) throw error;
      await writeAuditLog('SUSPEND_VEHICLE', 'truck', truckId, `Marked Inactive: ${reason}`);
      setTrucks((prev) =>
        prev.map((t) => (t.id === truckId ? { ...t, availabilityStatus: 'Inactive', verified: false } : t))
      );
      pushToast('info', 'Vehicle suspended from active marketplace.');
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminToggleUserSuspension = useCallback(
    async (uid: string, suspended: boolean) => {
      if (!isAdmin) return;
      const target = allUsers.find((u) => u.uid === uid);
      if (target?.role === 'super_admin') {
        pushToast('error', 'Primary CEO / Super Admin account cannot be suspended.');
        return;
      }
      const sb = requireSupabaseClient();
      const { error } = await sb.from('profiles').update({ suspended }).eq('id', uid);
      if (error) throw error;
      await writeAuditLog('USER_SUSPENSION', 'user', uid, `Set suspended=${suspended}`);
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, suspended } : u)));
      pushToast('info', `User account ${suspended ? 'suspended' : 'reactivated'}.`);
    },
    [isAdmin, allUsers, writeAuditLog, pushToast]
  );

  const adminVerifyUser = useCallback(
    async (uid: string, status: 'verified' | 'rejected') => {
      if (!isAdmin) return;
      const verified = status === 'verified';
      const sb = requireSupabaseClient();
      const { error } = await sb
        .from('profiles')
        .update({ verified, verification_status: status })
        .eq('id', uid);
      if (error) throw error;
      await writeAuditLog('USER_VERIFICATION', 'user', uid, `Verification status set to ${status}`);
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, verified, verificationStatus: status } : u))
      );
      pushToast('success', `User ${verified ? 'verified' : 'verification rejected'}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminUpdateUser = useCallback(
    async (
      uid: string,
      updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city' | 'state' | 'subscriptionPlan'>>
    ) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const dbUpdates: Record<string, unknown> = {};
      if (updates.displayName !== undefined) dbUpdates.display_name = updates.displayName;
      if (updates.phone !== undefined) dbUpdates.phone = updates.phone;
      if (updates.companyName !== undefined) dbUpdates.company_name = updates.companyName;
      if (updates.city !== undefined) dbUpdates.city = updates.city;
      if (updates.state !== undefined) dbUpdates.state = updates.state;
      if (updates.subscriptionPlan !== undefined) dbUpdates.subscription_plan = updates.subscriptionPlan;

      const { error } = await sb.from('profiles').update(dbUpdates).eq('id', uid);
      if (error) throw error;
      await writeAuditLog('EDIT_USER', 'user', uid, `Updated permitted fields (${Object.keys(updates).join(', ')})`);
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u)));
      pushToast('success', 'User account updated.');
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminDeleteUser = useCallback(
    async (uid: string, reason: string) => {
      if (!isAdmin) return;
      const target = allUsers.find((u) => u.uid === uid);
      if (target?.role === 'super_admin') {
        pushToast('error', 'Primary CEO / Super Admin account cannot be deleted.');
        return;
      }
      const sb = requireSupabaseClient();
      const { error } = await sb.from('profiles').delete().eq('id', uid);
      if (error) throw error;
      await writeAuditLog('DELETE_USER', 'user', uid, `Removed account. Reason: ${reason}`);
      setAllUsers((prev) => prev.filter((u) => u.uid !== uid));
      pushToast('info', 'User profile permanently deleted.');
    },
    [isAdmin, allUsers, writeAuditLog, pushToast]
  );

  const adminVerifyDriverLicense = useCallback(
    async (driverId: string, verified: boolean) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('drivers').update({ license_verified: verified }).eq('id', driverId);
      if (error) throw error;
      await writeAuditLog('VERIFY_DRIVER_LICENSE', 'driver', driverId, `License verified=${verified}`);
      setDrivers((prev) => prev.map((d) => (d.id === driverId ? { ...d, licenseVerified: verified } : d)));
      pushToast('success', `Driver license ${verified ? 'verified' : 'marked unverified'}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminToggleDriverReport = useCallback(
    async (driverId: string, reported: boolean, reason?: string) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb
        .from('drivers')
        .update({ reported, reported_reason: reason || '' })
        .eq('id', driverId);
      if (error) throw error;
      await writeAuditLog('DRIVER_REPORT_STATUS', 'driver', driverId, `reported=${reported} (${reason || 'resolved'})`);
      setDrivers((prev) =>
        prev.map((d) => (d.id === driverId ? { ...d, reported, reportedReason: reason || '' } : d))
      );
      pushToast('info', reported ? 'Driver flagged for safety investigation.' : 'Driver report cleared.');
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminLogPiiAccess = useCallback(
    async (targetType: string, targetId: string, summary: string) => {
      await writeAuditLog('PII_ACCESS', targetType, targetId, summary);
    },
    [writeAuditLog]
  );

  const adminResolveListingReport = useCallback(
    async (listingId: string, newStatus: 'open' | 'cancelled', reason?: string) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb
        .from('loads')
        .update({
          status: newStatus,
          ...(reason ? { reported_reason: reason } : {}),
        })
        .eq('id', listingId);
      if (error) throw error;
      await writeAuditLog(
        'RESOLVE_LISTING_REPORT',
        'load',
        listingId,
        `Set status=${newStatus}${reason ? ` · ${reason}` : ''}`
      );
      setCargoListings((prev) =>
        prev.map((l) =>
          l.id === listingId ? { ...l, status: newStatus, ...(reason ? { reportedReason: reason } : {}) } : l
        )
      );
      pushToast('success', `Listing updated to ${newStatus}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminUpdateTicketStatus = useCallback(
    async (ticketId: string, status: SupportTicket['status']) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('support_tickets').update({ status }).eq('id', ticketId);
      if (error) throw error;
      await writeAuditLog('UPDATE_TICKET', 'supportTicket', ticketId, `Set status=${status}`);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status } : t)));
      pushToast('success', `Ticket updated to ${status.replace('_', ' ')}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminUpdateTicketDetails = useCallback(
    async (
      ticketId: string,
      updates: Partial<Pick<SupportTicket, 'status' | 'internalNotes' | 'adminResponse' | 'assignedTo'>>
    ) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const dbUpdates: Record<string, unknown> = {};
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.internalNotes !== undefined) dbUpdates.internal_notes = updates.internalNotes;
      if (updates.adminResponse !== undefined) dbUpdates.admin_response = updates.adminResponse;
      if (updates.assignedTo !== undefined) dbUpdates.assigned_to = updates.assignedTo;

      const { error } = await sb.from('support_tickets').update(dbUpdates).eq('id', ticketId);
      if (error) throw error;
      await writeAuditLog('UPDATE_TICKET_DETAILS', 'supportTicket', ticketId, `Updated ticket (${updates.status || 'notes'})`);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, ...updates } : t)));
      pushToast('success', 'Support ticket notes & status saved.');
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminUpdateSubscriptionStatus = useCallback(
    async (userId: string, status: SubscriptionState['status']) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('subscriptions').update({ status }).eq('user_id', userId);
      if (error) throw error;
      await writeAuditLog('UPDATE_SUBSCRIPTION', 'subscription', userId, `Set status=${status}`);
      setAllSubscriptions((prev) => prev.map((s) => (s.userId === userId ? { ...s, status } : s)));
      pushToast('success', `Subscription status updated to ${status}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminHandlePaymentRefund = useCallback(
    async (paymentId: string, action: 'approved' | 'rejected') => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const { error } = await sb.from('payments').update({ refund_status: action }).eq('id', paymentId);
      if (error) throw error;
      await writeAuditLog('PAYMENT_REFUND', 'payment', paymentId, `Refund ${action}`);
      setPayments((prev) => prev.map((p) => (p.id === paymentId ? { ...p, refundStatus: action } : p)));
      pushToast('success', `Refund request ${action}.`);
    },
    [isAdmin, writeAuditLog, pushToast]
  );

  const adminBroadcastNotification = useCallback(
    async ({
      title,
      message,
      type,
      targetRole,
    }: {
      title: string;
      message: string;
      type: AppNotificationType;
      targetRole: 'all' | UserRole;
    }) => {
      if (!isAdmin) return 0;
      const sb = requireSupabaseClient();
      const recipients = allUsers.filter((u) => targetRole === 'all' || u.role === targetRole);
      if (recipients.length === 0) return 0;

      const rowsToInsert = recipients.map((u) => ({
        user_id: u.uid,
        type,
        title,
        message,
        read: false,
      }));
      const { data, error } = await sb.from('notifications').insert(rowsToInsert).select('*');
      if (error) throw error;

      const created = (data || []).map((r) => mapNotificationRow(r as Record<string, unknown>));
      setNotifications((prev) => [...created, ...prev]);
      await writeAuditLog(
        'BROADCAST_NOTIFICATION',
        'notifications',
        targetRole,
        `Sent "${title}" (${type}) to ${created.length} user(s)`
      );
      pushToast(
        'success',
        `Broadcast sent to ${created.length} ${targetRole === 'all' ? 'users' : targetRole.replace('_', ' ') + ' accounts'}.`
      );
      return created.length;
    },
    [isAdmin, allUsers, writeAuditLog, pushToast]
  );

  const adminUpdatePlatformConfig = useCallback(
    async (updates: Partial<Omit<PlatformConfig, 'id' | 'updatedAt'>>) => {
      if (!isAdmin) return;
      const sb = requireSupabaseClient();
      const merged: PlatformConfig = {
        ...platformConfig,
        ...updates,
        updatedBy: authUser?.email || ADMIN_EMAIL,
        updatedAt: new Date().toISOString(),
      };
      const { error } = await sb.from('platform_config').upsert(
        {
          id: 'global',
          require_2fa_for_admins: merged.require2faForAdmins,
          maintenance_mode: merged.maintenanceMode,
          max_free_trucks: merged.maxFreeTrucks,
          auto_verify_documents: merged.autoVerifyDocuments,
          support_email: merged.supportEmail,
          updated_by: merged.updatedBy || ADMIN_EMAIL,
          updated_at: merged.updatedAt,
        },
        { onConflict: 'id' }
      );
      if (error) throw error;
      await writeAuditLog('UPDATE_PLATFORM_CONFIG', 'platformConfig', 'global', `Updated settings (${Object.keys(updates).join(', ')})`);
      setPlatformConfig(merged);
      pushToast('success', 'Platform configuration saved.');
    },
    [isAdmin, platformConfig, authUser, writeAuditLog, pushToast]
  );

  const refreshAdminWorkspace = useCallback(async () => {
    if (!authUser || !isAdmin) return;
    await loadUserWorkspaceFromSupabase(authUser.id, true, profile?.role || 'super_admin');
    pushToast('success', 'Synchronized live Supabase platform metrics.');
  }, [authUser, isAdmin, profile, loadUserWorkspaceFromSupabase, pushToast]);

  const adminRecordExport = useCallback(
    async (reportType: string, rowCount: number) => {
      if (!isAdmin) return;
      if (adminSessionToken) {
        await fetch('/api/admin/audit/export', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSessionToken}`,
          },
          body: JSON.stringify({ reportType, rowCount }),
        }).catch(() => null);
      }
      await writeAuditLog(
        'EXPORT_BUSINESS_REPORT',
        'report',
        reportType,
        `Exported permitted ${reportType} CSV report (${rowCount} record(s))`
      );
      pushToast('success', `Exported ${reportType} report (${rowCount} rows) and logged audit event.`);
    },
    [isAdmin, adminSessionToken, writeAuditLog, pushToast]
  );

  const adminResetPlatformDatabase = useCallback(
    async (confirmPhrase: string) => {
      if (!isAdmin || !authUser || !adminSessionToken) {
        throw new Error('Verified CEO authentication session required.');
      }
      const sb = requireSupabaseClient();
      const { data: sessionData } = await sb.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        throw new Error('Active Supabase CEO session required.');
      }

      const res = await fetch('/api/admin/database/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({ accessToken, confirmPhrase }),
      });
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload.error || 'Database reset failed.';
        pushToast('error', msg);
        throw new Error(msg);
      }

      clearWorkspaceArrays();
      await loadUserWorkspaceFromSupabase(authUser.id, true, profile?.role || 'super_admin');
      pushToast(
        'success',
        `Database reset complete (${payload.totalDeleted} record(s) removed). CEO configuration and plans preserved.`
      );
      return { totalDeleted: Number(payload.totalDeleted || 0) };
    },
    [isAdmin, authUser, adminSessionToken, clearWorkspaceArrays, loadUserWorkspaceFromSupabase, profile, pushToast]
  );

  const value: FleetContextValue = {
    authReady,
    supabaseConfigured: isSupabaseConfigured,
    authUser,
    emailVerified,
    profile,
    isAdmin,
    isEffectiveAdmin,
    loadingData,
    passwordRecoveryMode,
    clearPasswordRecoveryMode,
    toasts,
    pushToast,
    dismissToast,
    loginWithGoogle,
    registerWithEmail,
    loginWithEmail,
    requestPasswordReset,
    completePasswordReset,
    resendVerification,
    refreshEmailVerification,
    logout,
    updateAccountProfile,
    trucks,
    drivers,
    cargoListings,
    bookings,
    trips,
    expenses,
    fuelRecords,
    documents,
    notifications,
    transporters,
    subscription,
    payments,
    tickets,
    allUsers,
    allSubscriptions,
    auditLogs,
    contactInquiries,
    platformConfig,
    adminSessionToken,
    adminSessionInfo,
    admin2faEnabled,
    admin2faVerified,
    adminSessionsList,
    establishAdminServerSession,
    setupAdmin2fa,
    verifyAdmin2fa,
    disableAdmin2fa,
    fetchAdminSessions,
    revokeAdminSession,
    refreshAdminWorkspace,
    adminRecordExport,
    adminResetPlatformDatabase,
    adminLogout,
    addTruck,
    updateTruck,
    deleteTruck,
    addVehicleDocument,
    addDriver,
    updateDriver,
    deleteDriver,
    setDriverAvailability,
    createCargoListing,
    reportCargoListing,
    requestLoadBooking,
    updateBookingStatus,
    updateTripStatus,
    createTrip,
    addExpense,
    deleteExpense,
    addFuelRecord,
    markNotificationRead,
    markAllNotificationsRead,
    changeSubscriptionPlan,
    submitSupportTicket,
    submitContactInquiry,
    adminVerifyTransporter,
    adminVerifyTruck,
    adminRemoveSuspiciousTruck,
    adminToggleUserSuspension,
    adminVerifyUser,
    adminUpdateUser,
    adminDeleteUser,
    adminVerifyDriverLicense,
    adminToggleDriverReport,
    adminLogPiiAccess,
    adminResolveListingReport,
    adminUpdateTicketStatus,
    adminUpdateTicketDetails,
    adminUpdateSubscriptionStatus,
    adminHandlePaymentRefund,
    adminBroadcastNotification,
    adminUpdatePlatformConfig,
  };

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
}

export function useFleet() {
  const ctx = useContext(FleetContext);
  if (!ctx) throw new Error('useFleet must be used inside FleetProvider');
  return ctx;
}
