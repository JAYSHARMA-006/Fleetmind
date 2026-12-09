import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  createUserWithEmailAndPassword,
  db,
  formatFirebaseAuthError,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from '../lib/firebase';
import { resolveAccountRole } from '../utils/authHelpers';
import {
  DEFAULT_PLATFORM_CONFIG,
  SUBSCRIPTION_PLANS,
} from '../data/seedData';
import type {
  AccountRole,
  AdminSessionInfo,
  AppNotification,
  AppNotificationType,
  AuditLog,
  Booking,
  BookingStatus,
  CargoListing,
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
  firebaseUser: FirebaseUser | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  isDemoMode: boolean;
  isAdmin: boolean;
  loadingData: boolean;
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
  }) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  enterDemoMode: (role?: UserRole) => void;
  switchDemoRole: (role: UserRole) => void;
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
  platformConfig: PlatformConfig;

  // Super Admin Auth, 2FA, Session & Sandbox State
  isAdminSandbox: boolean;
  isEffectiveAdmin: boolean;
  adminSessionToken: string | null;
  adminSessionInfo: AdminSessionInfo | null;
  admin2faEnabled: boolean;
  admin2faVerified: boolean;
  adminSessionsList: AdminSessionInfo[];
  enterAdminSandbox: () => void;
  exitAdminSandbox: () => void;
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
  adminUpdateUser: (uid: string, updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city' | 'state' | 'subscriptionPlan'>>) => Promise<void>;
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

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function toIsoMaybe(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

export function FleetProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pendingRegistrationRef = useRef<Promise<void> | null>(null);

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
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);

  // Super Admin session / 2FA / sandbox state (tokens strictly in React memory)
  const [isAdminSandbox, setIsAdminSandbox] = useState(false);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [adminSessionInfo, setAdminSessionInfo] = useState<AdminSessionInfo | null>(null);
  const [admin2faEnabled, setAdmin2faEnabled] = useState(false);
  const [admin2faVerified, setAdmin2faVerified] = useState(false);
  const [adminSessionsList, setAdminSessionsList] = useState<AdminSessionInfo[]>([]);

  const pushToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = makeId('toast');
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

  const isAdmin = useMemo(() => {
    if (!firebaseUser || isDemoMode) return false;
    return Boolean(
      isAdminDoc &&
        adminSessionToken &&
        adminSessionInfo?.role === 'super_admin' &&
        profile?.role === 'super_admin'
    );
  }, [firebaseUser, isDemoMode, isAdminDoc, adminSessionToken, adminSessionInfo, profile]);

  const isEffectiveAdmin = isAdmin || isAdminSandbox;

  const loadUserWorkspaceFromFirestore = useCallback(
    async (fbUser: FirebaseUser, adminFlag: boolean, userRole: AccountRole) => {
      setLoadingData(true);
      try {
        // Load public transporter directory & marketplace cargo listings
        const [transporterSnap, cargoSnap] = await Promise.all([
          getDocs(query(collection(db, 'transporters'), limit(50))),
          getDocs(query(collection(db, 'cargoListings'), limit(50))),
        ]);

        setTransporters(
          transporterSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TransporterDirectoryEntry, 'id'>) }))
        );
        setCargoListings(
          cargoSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CargoListing, 'id'>) }))
        );

        // Load user-scoped trucks, drivers, expenses, fuel, documents, notifications, subscriptions, payments, tickets
        const ownerOrAll = <T,>(snap: { docs: { id: string; data: () => unknown }[] }) =>
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }));

        const trucksQ = adminFlag
          ? query(collection(db, 'trucks'), limit(50))
          : query(collection(db, 'trucks'), where('ownerId', '==', fbUser.uid), limit(50));

        const driversQ = adminFlag
          ? query(collection(db, 'drivers'), limit(50))
          : userRole === 'driver'
          ? query(collection(db, 'drivers'), where('driverUid', '==', fbUser.uid), limit(20))
          : query(collection(db, 'drivers'), where('ownerId', '==', fbUser.uid), limit(50));

        const tripsQ = adminFlag
          ? query(collection(db, 'trips'), limit(50))
          : userRole === 'driver'
          ? query(collection(db, 'trips'), where('driverUid', '==', fbUser.uid), limit(50))
          : userRole === 'cargo_provider'
          ? query(collection(db, 'trips'), where('providerId', '==', fbUser.uid), limit(50))
          : query(collection(db, 'trips'), where('ownerId', '==', fbUser.uid), limit(50));

        const bookingsQ = adminFlag
          ? query(collection(db, 'bookings'), limit(50))
          : userRole === 'cargo_provider'
          ? query(collection(db, 'bookings'), where('providerId', '==', fbUser.uid), limit(50))
          : query(collection(db, 'bookings'), where('truckOwnerId', '==', fbUser.uid), limit(50));

        const expensesQ = adminFlag
          ? query(collection(db, 'expenses'), limit(50))
          : query(collection(db, 'expenses'), where('ownerId', '==', fbUser.uid), limit(50));

        const fuelQ = adminFlag
          ? query(collection(db, 'fuelRecords'), limit(50))
          : query(collection(db, 'fuelRecords'), where('ownerId', '==', fbUser.uid), limit(50));

        const docsQ = adminFlag
          ? query(collection(db, 'vehicleDocuments'), limit(50))
          : query(collection(db, 'vehicleDocuments'), where('ownerId', '==', fbUser.uid), limit(50));

        const notifQ = adminFlag
          ? query(collection(db, 'notifications'), limit(100))
          : query(collection(db, 'notifications'), where('userId', '==', fbUser.uid), limit(30));
        const payQ = adminFlag
          ? query(collection(db, 'payments'), limit(100))
          : query(collection(db, 'payments'), where('userId', '==', fbUser.uid), limit(30));
        const ticketQ = adminFlag
          ? query(collection(db, 'supportTickets'), limit(100))
          : query(collection(db, 'supportTickets'), where('userId', '==', fbUser.uid), limit(30));

        const [
          trucksSnap,
          driversSnap,
          tripsSnap,
          bookingsSnap,
          expensesSnap,
          fuelSnap,
          docsSnap,
          notifSnap,
          subSnap,
          paySnap,
          ticketSnap,
        ] = await Promise.all([
          getDocs(trucksQ),
          getDocs(driversQ),
          getDocs(tripsQ),
          getDocs(bookingsQ),
          getDocs(expensesQ),
          getDocs(fuelQ),
          getDocs(docsQ),
          getDocs(notifQ),
          getDoc(doc(db, 'subscriptions', fbUser.uid)),
          getDocs(payQ),
          getDocs(ticketQ),
        ]);

        setTrucks(ownerOrAll<Omit<Truck, 'id'>>(trucksSnap));
        setDrivers(ownerOrAll<Omit<Driver, 'id'>>(driversSnap));
        setTrips(ownerOrAll<Omit<Trip, 'id'>>(tripsSnap));
        setBookings(ownerOrAll<Omit<Booking, 'id'>>(bookingsSnap));
        setExpenses(ownerOrAll<Omit<Expense, 'id'>>(expensesSnap));
        setFuelRecords(ownerOrAll<Omit<FuelRecord, 'id'>>(fuelSnap));
        setDocuments(ownerOrAll<Omit<VehicleDocument, 'id'>>(docsSnap));
        setNotifications(ownerOrAll<Omit<AppNotification, 'id'>>(notifSnap));
        setPayments(ownerOrAll<Omit<PaymentRecord, 'id'>>(paySnap));
        setTickets(ownerOrAll<Omit<SupportTicket, 'id'>>(ticketSnap));

        if (subSnap.exists()) {
          setSubscription(subSnap.data() as SubscriptionState);
        } else {
          setSubscription({
            userId: fbUser.uid,
            planId: 'free',
            status: 'active',
            billingCycle: 'monthly',
            amountInr: 0,
          });
        }

        if (adminFlag) {
          const [usersSnap, auditSnap, subsSnap, cfgSnap] = await Promise.all([
            getDocs(query(collection(db, 'users'), limit(200))),
            getDocs(query(collection(db, 'auditLogs'), limit(200))),
            getDocs(query(collection(db, 'subscriptions'), limit(200))),
            getDoc(doc(db, 'platformConfig', 'global')).catch(() => null),
          ]);
          setAllUsers(
            usersSnap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return {
                ...(raw as unknown as UserProfile),
                uid: String(raw.uid || d.id),
                createdAt: toIsoMaybe(raw.createdAt),
                updatedAt: toIsoMaybe(raw.updatedAt),
                lastActiveAt: toIsoMaybe(raw.lastActiveAt),
              };
            })
          );
          setAuditLogs(
            auditSnap.docs
              .map((d) => {
                const raw = d.data() as Record<string, unknown>;
                return {
                  id: d.id,
                  ...(raw as unknown as Omit<AuditLog, 'id'>),
                  createdAt: toIsoMaybe(raw.createdAt),
                };
              })
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          );
          setAllSubscriptions(subsSnap.docs.map((d) => d.data() as SubscriptionState));
          if (cfgSnap && cfgSnap.exists()) {
            const rawCfg = cfgSnap.data() as Record<string, unknown>;
            setPlatformConfig({
              id: cfgSnap.id,
              require2faForAdmins: Boolean(rawCfg.require2faForAdmins ?? true),
              maintenanceMode: Boolean(rawCfg.maintenanceMode ?? false),
              maxFreeTrucks: Number(rawCfg.maxFreeTrucks ?? 3),
              autoVerifyDocuments: Boolean(rawCfg.autoVerifyDocuments ?? false),
              supportEmail: String(rawCfg.supportEmail || 'support@fleetmind.in'),
              updatedBy: typeof rawCfg.updatedBy === 'string' ? rawCfg.updatedBy : undefined,
              updatedAt: toIsoMaybe(rawCfg.updatedAt),
            });
          }
        }
      } catch (err) {
        console.error('Error loading Firestore workspace:', err);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setEmailVerified(Boolean(fbUser?.emailVerified));
      if (!fbUser) {
        setProfile(null);
        setIsAdminDoc(false);
        setAdminSessionToken(null);
        setAdminSessionInfo(null);
        setAdmin2faEnabled(false);
        setAdmin2faVerified(false);
        setAdminSessionsList([]);
        setAuthReady(true);
        return;
      }

      if (pendingRegistrationRef.current) {
        await pendingRegistrationRef.current.catch(() => null);
      }

      // Immediately clear stale demo arrays so real authenticated accounts never display dummy data
      setIsDemoMode(false);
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

      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const [userSnap, adminSnap] = await Promise.all([
          getDoc(userRef),
          getDoc(doc(db, 'admins', fbUser.uid)).catch(() => null),
        ]);

        const existingUser = userSnap.exists() ? (userSnap.data() as UserProfile) : null;
        const dbHasAdminRole =
          (adminSnap?.exists() &&
            adminSnap.data()?.active !== false &&
            adminSnap.data()?.role === 'super_admin') ||
          existingUser?.role === 'super_admin';
        const isPrimaryCeoEmail =
          Boolean(fbUser.emailVerified) &&
          fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

        let backendSessionVerified = false;
        let resolvedProfileLabel: string | undefined = existingUser?.profileLabel;

        if (dbHasAdminRole || isPrimaryCeoEmail) {
          try {
            const idToken = await fbUser.getIdToken(true);
            const res = await fetch('/api/admin/auth/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data.session?.role === 'super_admin' && data.sessionToken) {
                backendSessionVerified = true;
                resolvedProfileLabel = data.session.profileLabel || 'CEO – FleetMind';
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
            uid: fbUser.uid,
            role: resolvedRole,
            profileLabel: adminConfirmed ? resolvedProfileLabel || 'CEO – FleetMind' : existingUser.profileLabel,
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
          const fallbackRole = resolveAccountRole({
            pendingRole: pendingMeta.role || localStorage.getItem('fleetmind_pending_role'),
            adminConfirmed,
          });
          localStorage.removeItem('fleetmind_pending_role');
          localStorage.removeItem('fleetmind_pending_profile');

          const displayName =
            pendingMeta.displayName?.trim() ||
            fbUser.displayName ||
            fbUser.email?.split('@')[0] ||
            'FleetMind User';

          userProfile = {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName,
            ...(pendingMeta.phone?.trim() ? { phone: pendingMeta.phone.trim() } : {}),
            ...(pendingMeta.companyName?.trim() ? { companyName: pendingMeta.companyName.trim() } : {}),
            ...(pendingMeta.city?.trim() ? { city: pendingMeta.city.trim() } : {}),
            role: fallbackRole,
            ...(adminConfirmed ? { profileLabel: 'CEO – FleetMind' } : {}),
            verified: adminConfirmed,
            verificationStatus: adminConfirmed ? 'verified' : 'pending',
            suspended: false,
            subscriptionPlan: adminConfirmed ? 'enterprise' : 'free',
            lastActiveAt: new Date().toISOString(),
            isAdmin: adminConfirmed,
          };

          const firestoreUserPayload: Record<string, unknown> = {
            uid: userProfile.uid,
            email: userProfile.email,
            displayName: userProfile.displayName,
            role: userProfile.role,
            verified: userProfile.verified,
            verificationStatus: userProfile.verificationStatus,
            suspended: false,
            subscriptionPlan: userProfile.subscriptionPlan,
            lastActiveAt: userProfile.lastActiveAt,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (userProfile.phone) firestoreUserPayload.phone = userProfile.phone;
          if (userProfile.companyName) firestoreUserPayload.companyName = userProfile.companyName;
          if (userProfile.city) firestoreUserPayload.city = userProfile.city;
          if (userProfile.profileLabel) firestoreUserPayload.profileLabel = userProfile.profileLabel;

          await setDoc(userRef, firestoreUserPayload).catch(() => null);

          if (!adminConfirmed && userProfile.role === 'transporter') {
            await setDoc(doc(db, 'transporters', fbUser.uid), {
              ownerId: fbUser.uid,
              companyName: userProfile.companyName || userProfile.displayName || 'Fleet Operator',
              city: userProfile.city || 'Delhi',
              fleetSize: 0,
              serviceCorridors: 'Pan-India',
              verified: false,
              createdAt: serverTimestamp(),
            }).catch(() => null);
          } else if (!adminConfirmed && userProfile.role === 'driver') {
            await setDoc(doc(db, 'drivers', fbUser.uid), {
              ownerId: fbUser.uid,
              driverUid: fbUser.uid,
              name: userProfile.displayName || 'Driver',
              phone: userProfile.phone || '+91 0000000000',
              licenseNumber: 'PENDING-KYC',
              licenseExpiry: '2028-12-31',
              availabilityStatus: 'Available',
              licenseVerified: false,
              reported: false,
              totalTrips: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }).catch(() => null);
          }
        }

        setProfile(userProfile);
        await loadUserWorkspaceFromFirestore(fbUser, adminConfirmed, userProfile.role);
      } catch (err) {
        console.error('Auth state bootstrap error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadUserWorkspaceFromFirestore]);

  const enterDemoMode = useCallback(
    (role: UserRole = 'transporter') => {
      const roleLabels: Record<UserRole, string> = {
        transporter: 'Transporter Preview',
        truck_owner: 'Truck Owner Preview',
        driver: 'Driver Preview',
        cargo_provider: 'Cargo Provider Preview',
      };
      const cleanPreviewProfile: UserProfile = {
        uid: `preview-${role}`,
        email: 'preview@fleetmind.in',
        displayName: roleLabels[role],
        companyName: role === 'cargo_provider' ? 'Shipper Workspace' : 'Fleet Workspace',
        role,
        verified: false,
        verificationStatus: 'pending',
        suspended: false,
        subscriptionPlan: 'free',
      };
      setIsDemoMode(true);
      setProfile(cleanPreviewProfile);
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
      setSubscription({
        userId: cleanPreviewProfile.uid,
        planId: 'free',
        status: 'active',
        billingCycle: 'monthly',
        amountInr: 0,
      });
      setPayments([]);
      setTickets([]);
      pushToast('info', `Opened clean ${role.replace('_', ' ')} workspace preview (0 records).`);
    },
    [pushToast]
  );

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (!isDemoMode) return;
      const roleLabels: Record<UserRole, string> = {
        transporter: 'Transporter Preview',
        truck_owner: 'Truck Owner Preview',
        driver: 'Driver Preview',
        cargo_provider: 'Cargo Provider Preview',
      };
      setProfile({
        uid: `preview-${role}`,
        email: 'preview@fleetmind.in',
        displayName: roleLabels[role],
        companyName: role === 'cargo_provider' ? 'Shipper Workspace' : 'Fleet Workspace',
        role,
        verified: false,
        verificationStatus: 'pending',
        suspended: false,
        subscriptionPlan: 'free',
      });
      pushToast('info', `Switched preview role to ${role.replace('_', ' ')}`);
    },
    [isDemoMode, pushToast]
  );

  const loginWithGoogle = useCallback(
    async (selectedRole: UserRole = 'transporter') => {
      try {
        localStorage.setItem('fleetmind_pending_role', selectedRole);
        localStorage.setItem('fleetmind_pending_profile', JSON.stringify({ role: selectedRole }));
        const cred = await signInWithPopup(auth, googleProvider);
        setEmailVerified(Boolean(cred.user.emailVerified));
        pushToast('success', 'Signed in with Google successfully.');
      } catch (err) {
        localStorage.removeItem('fleetmind_pending_role');
        localStorage.removeItem('fleetmind_pending_profile');
        const msg = formatFirebaseAuthError(err);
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
    }) => {
      const normalizedEmail = params.email.trim().toLowerCase();
      let resolveReg!: () => void;
      const regBarrier = new Promise<void>((resolve) => {
        resolveReg = resolve;
      });
      pendingRegistrationRef.current = regBarrier;

      try {
        localStorage.setItem('fleetmind_pending_role', params.role);
        localStorage.setItem(
          'fleetmind_pending_profile',
          JSON.stringify({
            role: params.role,
            displayName: params.displayName,
            companyName: params.companyName,
            phone: params.phone,
            city: params.city,
          })
        );
        const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, params.password);
        await updateProfile(cred.user, { displayName: params.displayName.trim() });

        const cleanName = params.displayName.trim() || normalizedEmail.split('@')[0] || 'FleetMind User';
        const cleanCompany = params.companyName.trim();
        const cleanPhone = params.phone.trim();
        const cleanCity = params.city.trim();
        const nowIso = new Date().toISOString();

        const userDocPayload: Record<string, unknown> = {
          uid: cred.user.uid,
          email: normalizedEmail,
          displayName: cleanName,
          role: params.role,
          verified: false,
          verificationStatus: 'pending',
          suspended: false,
          subscriptionPlan: 'free',
          lastActiveAt: nowIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanPhone) userDocPayload.phone = cleanPhone;
        if (cleanCompany) userDocPayload.companyName = cleanCompany;
        if (cleanCity) userDocPayload.city = cleanCity;

        await setDoc(doc(db, 'users', cred.user.uid), userDocPayload);

        if (params.role === 'transporter') {
          await setDoc(doc(db, 'transporters', cred.user.uid), {
            ownerId: cred.user.uid,
            companyName: cleanCompany || cleanName,
            city: cleanCity || 'Delhi',
            fleetSize: 0,
            serviceCorridors: 'Pan-India',
            verified: false,
            createdAt: serverTimestamp(),
          }).catch(() => null);
        } else if (params.role === 'driver') {
          await setDoc(doc(db, 'drivers', cred.user.uid), {
            ownerId: cred.user.uid,
            driverUid: cred.user.uid,
            name: cleanName,
            phone: cleanPhone || '+91 0000000000',
            licenseNumber: 'PENDING-KYC',
            licenseExpiry: '2028-12-31',
            availabilityStatus: 'Available',
            licenseVerified: false,
            reported: false,
            totalTrips: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => null);
        }

        localStorage.removeItem('fleetmind_pending_role');
        localStorage.removeItem('fleetmind_pending_profile');

        let verificationDispatched = true;
        try {
          await sendEmailVerification(cred.user);
        } catch {
          verificationDispatched = false;
        }

        setEmailVerified(Boolean(cred.user.emailVerified));
        setProfile({
          uid: cred.user.uid,
          email: normalizedEmail,
          displayName: cleanName,
          companyName: cleanCompany,
          phone: cleanPhone,
          city: cleanCity,
          role: params.role,
          verified: false,
          verificationStatus: 'pending',
          suspended: false,
          subscriptionPlan: 'free',
          lastActiveAt: nowIso,
        });

        if (verificationDispatched) {
          pushToast('success', 'Account created! Please check your inbox to verify your email address.');
        } else {
          pushToast('info', 'Account created! Use "Resend Verification Email" in your dashboard banner if the email did not arrive.');
        }
      } catch (err) {
        localStorage.removeItem('fleetmind_pending_role');
        localStorage.removeItem('fleetmind_pending_profile');
        const msg = formatFirebaseAuthError(err);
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
        const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        setEmailVerified(Boolean(cred.user.emailVerified));
        pushToast('success', 'Welcome back to FleetMind.');
      } catch (err) {
        const msg = formatFirebaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      }
    },
    [pushToast]
  );

  const requestPasswordReset = useCallback(
    async (email: string) => {
      try {
        const cleanEmail = email.trim().toLowerCase();
        await sendPasswordResetEmail(auth, cleanEmail);
        pushToast('success', `Password reset instructions sent to ${cleanEmail}.`);
      } catch (err) {
        const msg = formatFirebaseAuthError(err);
        pushToast('error', msg);
        throw new Error(msg);
      }
    },
    [pushToast]
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      pushToast('success', 'Verification email sent. Please check your inbox and spam folder.');
    } catch (err) {
      pushToast('error', formatFirebaseAuthError(err));
    }
  }, [pushToast]);

  const refreshEmailVerification = useCallback(async () => {
    if (!auth.currentUser) return false;
    try {
      await auth.currentUser.reload();
      const verified = Boolean(auth.currentUser.emailVerified);
      setEmailVerified(verified);
      if (verified) {
        await auth.currentUser.getIdToken(true);
        if (profile) {
          await loadUserWorkspaceFromFirestore(auth.currentUser, isAdminDoc, profile.role);
        }
        pushToast('success', 'Email verified! Full cloud workspace access is now enabled.');
        return true;
      }
      pushToast('info', 'Email is not verified yet. Please click the link sent to your inbox first.');
      return false;
    } catch (err) {
      pushToast('error', formatFirebaseAuthError(err));
      return false;
    }
  }, [profile, isAdminDoc, loadUserWorkspaceFromFirestore, pushToast]);

  useEffect(() => {
    if (!firebaseUser || emailVerified || isDemoMode) return;
    const handleFocus = async () => {
      if (!auth.currentUser) return;
      try {
        await auth.currentUser.reload();
        if (auth.currentUser.emailVerified) {
          setEmailVerified(true);
          await auth.currentUser.getIdToken(true);
          if (profile) {
            await loadUserWorkspaceFromFirestore(auth.currentUser, isAdminDoc, profile.role);
          }
          pushToast('success', 'Email verified! Cloud workspace synced.');
        }
      } catch {
        // silent background check
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [firebaseUser, emailVerified, isDemoMode, profile, isAdminDoc, loadUserWorkspaceFromFirestore, pushToast]);

  const logout = useCallback(async () => {
    if (adminSessionToken) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminSessionToken}` },
      }).catch(() => null);
    }
    if (auth.currentUser || firebaseUser) {
      await signOut(auth);
    }
    setEmailVerified(false);
    setIsAdminDoc(false);
    setAdminSessionToken(null);
    setAdminSessionInfo(null);
    setAdmin2faEnabled(false);
    setAdmin2faVerified(false);
    setAdminSessionsList([]);
    setIsAdminSandbox(false);
    setIsDemoMode(false);
    setProfile(null);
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
    setSubscription({
      userId: '',
      planId: 'free',
      status: 'active',
      billingCycle: 'monthly',
      amountInr: 0,
    });
    pushToast('info', 'Signed out of FleetMind.');
  }, [adminSessionToken, firebaseUser, pushToast]);

  const updateAccountProfile = useCallback(
    async (updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city'>>) => {
      if (!profile) return;
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      pushToast('success', 'Profile settings updated.');
    },
    [profile, isDemoMode, firebaseUser, pushToast]
  );

  // --- TRUCK CRUD ---
  const addTruck = useCallback(
    async (truckData: Omit<Truck, 'id' | 'ownerId' | 'verified' | 'createdAt' | 'updatedAt'>) => {
      const ownerId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'trucks'), {
            ...truckData,
            ownerId,
            verified: false,
            documentsCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setTrucks((prev) => [{ id: ref.id, ownerId, verified: false, documentsCount: 0, ...truckData }, ...prev]);
          pushToast('success', `Truck ${truckData.registrationNumber} added to your fleet.`);
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'trucks');
        }
      }
      const id = makeId('trk');
      setTrucks((prev) => [{ id, ownerId, verified: false, documentsCount: 0, ...truckData }, ...prev]);
      pushToast('success', `Truck ${truckData.registrationNumber} added to your fleet.`);
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const updateTruck = useCallback(
    async (id: string, updates: Partial<Truck>) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'trucks', id), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `trucks/${id}`);
        }
      }
      setTrucks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
      pushToast('success', 'Truck details updated.');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const deleteTruck = useCallback(
    async (id: string) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'trucks', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `trucks/${id}`);
        }
      }
      setTrucks((prev) => prev.filter((t) => t.id !== id));
      pushToast('info', 'Truck removed from fleet.');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const addVehicleDocument = useCallback(
    async (docData: Omit<VehicleDocument, 'id' | 'ownerId' | 'createdAt'>) => {
      const ownerId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'vehicleDocuments'), {
            ...docData,
            ownerId,
            createdAt: serverTimestamp(),
          });
          setDocuments((prev) => [{ id: ref.id, ownerId, ...docData }, ...prev]);
          pushToast('success', `${docData.docType} document saved.`);
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'vehicleDocuments');
        }
      }
      setDocuments((prev) => [{ id: makeId('doc'), ownerId, ...docData }, ...prev]);
      setTrucks((prev) =>
        prev.map((t) => (t.id === docData.truckId ? { ...t, documentsCount: (t.documentsCount || 0) + 1 } : t))
      );
      pushToast('success', `${docData.docType} document saved.`);
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  // --- DRIVER CRUD ---
  const addDriver = useCallback(
    async (driverData: Omit<Driver, 'id' | 'ownerId' | 'totalTrips' | 'createdAt' | 'updatedAt'>) => {
      const ownerId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'drivers'), {
            ...driverData,
            ownerId,
            totalTrips: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setDrivers((prev) => [{ id: ref.id, ownerId, totalTrips: 0, ...driverData }, ...prev]);
          pushToast('success', `Driver ${driverData.name} added.`);
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'drivers');
        }
      }
      setDrivers((prev) => [{ id: makeId('drv'), ownerId, totalTrips: 0, ...driverData }, ...prev]);
      pushToast('success', `Driver ${driverData.name} added.`);
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const updateDriver = useCallback(
    async (id: string, updates: Partial<Driver>) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'drivers', id), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `drivers/${id}`);
        }
      }
      setDrivers((prev) => prev.map((d) => (d.id === id ? { ...d, ...updates } : d)));
      pushToast('success', 'Driver profile updated.');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const deleteDriver = useCallback(
    async (id: string) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'drivers', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `drivers/${id}`);
        }
      }
      setDrivers((prev) => prev.filter((d) => d.id !== id));
      pushToast('info', 'Driver removed.');
    },
    [isDemoMode, firebaseUser, pushToast]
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
      const providerId = firebaseUser?.uid || profile?.uid || 'demo-cargo-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'cargoListings'), {
            ...listing,
            providerId,
            status: 'open',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setCargoListings((prev) => [{ id: ref.id, providerId, status: 'open', ...listing }, ...prev]);
          pushToast('success', 'Cargo load posted to FleetMind Marketplace.');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'cargoListings');
        }
      }
      setCargoListings((prev) => [{ id: makeId('crg'), providerId, status: 'open', ...listing }, ...prev]);
      pushToast('success', 'Cargo load posted to FleetMind Marketplace.');
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const reportCargoListing = useCallback(
    async (listingId: string, reason: string) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'cargoListings', listingId), {
            status: 'reported',
            reportedReason: reason,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `cargoListings/${listingId}`);
        }
      }
      setCargoListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, status: 'reported', reportedReason: reason } : l))
      );
      pushToast('info', 'Listing flagged for administrator review.');
    },
    [isDemoMode, firebaseUser, pushToast]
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
      const truckOwnerId = truck.ownerId || firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      const newBooking: Omit<Booking, 'id'> = {
        listingId: listing.id,
        providerId: listing.providerId,
        truckOwnerId,
        truckId: truck.id,
        truckRegistration: truck.registrationNumber,
        matchScore,
        offeredPriceInr: listing.offeredPriceInr,
        status: 'requested',
        notes: notes || `Assigned ${truck.registrationNumber} (${truck.truckType})`,
      };

      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'bookings'), {
            ...newBooking,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setBookings((prev) => [{ id: ref.id, ...newBooking }, ...prev]);
          pushToast('success', `Booking request sent for ${listing.pickupLocation} → ${listing.deliveryLocation}.`);
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'bookings');
        }
      }

      const id = makeId('bkg');
      setBookings((prev) => [{ id, ...newBooking }, ...prev]);
      setNotifications((prev) => [
        {
          id: makeId('ntf'),
          userId: truckOwnerId,
          type: 'booking',
          title: `Booking Request Sent (${matchScore}% Match)`,
          message: `${truck.registrationNumber} requested ${listing.pickupLocation} → ${listing.deliveryLocation}.`,
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      pushToast('success', `Booking request sent for ${listing.pickupLocation} → ${listing.deliveryLocation}.`);
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const updateBookingStatus = useCallback(
    async (bookingId: string, status: BookingStatus) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'bookings', bookingId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
        }
      }
      const target = bookings.find((b) => b.id === bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status } : b)));
      if (status === 'confirmed' && target) {
        const listing = cargoListings.find((l) => l.id === target.listingId);
        setCargoListings((prev) =>
          prev.map((l) => (l.id === target.listingId ? { ...l, status: 'booked' } : l))
        );
        if (listing) {
          setTrips((prev) => [
            {
              id: makeId('trp'),
              ownerId: target.truckOwnerId,
              providerId: target.providerId,
              truckId: target.truckId,
              truckRegistration: target.truckRegistration,
              origin: listing.pickupLocation,
              destination: listing.deliveryLocation,
              cargoDescription: `${listing.cargoType} (${listing.weightTons}T)`,
              revenueInr: target.offeredPriceInr,
              distanceKm: 320,
              etaHours: 6.5,
              status: 'scheduled',
              pickupDate: listing.pickupDate,
            },
            ...prev,
          ]);
        }
      }
      pushToast('success', `Booking status updated to ${status}.`);
    },
    [isDemoMode, firebaseUser, bookings, cargoListings, pushToast]
  );

  // --- TRIPS ---
  const createTrip = useCallback(
    async (tripData: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const ownerId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'trips'), {
            ...tripData,
            ownerId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setTrips((prev) => [{ id: ref.id, ownerId, ...tripData }, ...prev]);
          pushToast('success', `Trip ${tripData.origin} → ${tripData.destination} created.`);
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'trips');
        }
      }
      setTrips((prev) => [{ id: makeId('trp'), ownerId, ...tripData }, ...prev]);
      pushToast('success', `Trip ${tripData.origin} → ${tripData.destination} created.`);
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const updateTripStatus = useCallback(
    async (tripId: string, status: TripStatus, deliveryProofNote?: string) => {
      const updates: Partial<Trip> = { status };
      if (deliveryProofNote !== undefined) {
        updates.deliveryProofNote = deliveryProofNote;
      }
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'trips', tripId), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `trips/${tripId}`);
        }
      }
      setTrips((prev) => prev.map((t) => (t.id === tripId ? { ...t, ...updates } : t)));
      pushToast('success', `Trip status updated to ${status.replace('_', ' ')}.`);
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  // --- EXPENSES & FUEL ---
  const addExpense = useCallback(
    async (expenseData: Omit<Expense, 'id' | 'ownerId' | 'createdAt'>) => {
      const ownerId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'expenses'), {
            ...expenseData,
            ownerId,
            createdAt: serverTimestamp(),
          });
          setExpenses((prev) => [{ id: ref.id, ownerId, ...expenseData }, ...prev]);
          pushToast('success', `Logged ${expenseData.category} expense.`);
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'expenses');
        }
      }
      setExpenses((prev) => [{ id: makeId('exp'), ownerId, ...expenseData }, ...prev]);
      pushToast('success', `Logged ${expenseData.category} expense.`);
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'expenses', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `expenses/${id}`);
        }
      }
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      pushToast('info', 'Expense entry removed.');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const addFuelRecord = useCallback(
    async (record: Omit<FuelRecord, 'id' | 'ownerId' | 'createdAt'>) => {
      const ownerId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'fuelRecords'), {
            ...record,
            ownerId,
            createdAt: serverTimestamp(),
          });
          setFuelRecords((prev) => [{ id: ref.id, ownerId, ...record }, ...prev]);
          pushToast('success', 'Fuel record added to Fuel Intelligence.');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'fuelRecords');
        }
      }
      setFuelRecords((prev) => [{ id: makeId('ful'), ownerId, ...record }, ...prev]);
      pushToast('success', 'Fuel record added to Fuel Intelligence.');
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  // --- NOTIFICATIONS ---
  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!isDemoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'notifications', id), { read: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
        }
      }
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    [isDemoMode, firebaseUser]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (!isDemoMode && firebaseUser) {
      await Promise.all(
        unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => null))
      );
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast('info', 'All notifications marked as read.');
  }, [notifications, isDemoMode, firebaseUser, pushToast]);

  // --- SUBSCRIPTIONS & SANDBOX PAYMENTS ---
  const changeSubscriptionPlan = useCallback(
    async (planId: PlanId, billingCycle: 'monthly' | 'annual' | 'custom') => {
      const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
      const baseAmount = plan?.priceMonthlyInr ?? 0;
      const amountInr = billingCycle === 'annual' ? Math.round(baseAmount * 10) : baseAmount;
      const userId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';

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
        userId,
        planId,
        status: 'active',
        billingCycle,
        amountInr,
        renewalDate,
      };
      const newPayment: PaymentRecord = {
        id: makeId('pay'),
        userId,
        planId,
        amountInr,
        mode: 'sandbox',
        status: 'sandbox_verified',
        referenceId: payload.referenceId,
        createdAt: payload.verifiedAt,
      };

      if (!isDemoMode && firebaseUser) {
        try {
          await setDoc(doc(db, 'subscriptions', firebaseUser.uid), {
            ...nextSub,
            updatedAt: serverTimestamp(),
          });
          await addDoc(collection(db, 'payments'), {
            userId,
            planId,
            amountInr,
            mode: 'sandbox',
            status: 'sandbox_verified',
            referenceId: payload.referenceId,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `subscriptions/${firebaseUser.uid}`);
        }
      }

      setSubscription(nextSub);
      setPayments((prev) => [newPayment, ...prev]);
      setProfile((prev) => (prev ? { ...prev, subscriptionPlan: planId } : prev));
      pushToast(
        'success',
        `Plan switched to ${plan?.name} via Test/Sandbox Gateway (${payload.referenceId}).`
      );
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  // --- SUPPORT & CONTACT ---
  const submitSupportTicket = useCallback(
    async (ticket: { subject: string; category: SupportTicket['category']; description: string }) => {
      const userId = firebaseUser?.uid || profile?.uid || 'demo-transporter-1';
      if (!isDemoMode && firebaseUser) {
        try {
          const ref = await addDoc(collection(db, 'supportTickets'), {
            ...ticket,
            userId,
            status: 'open',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setTickets((prev) => [{ id: ref.id, userId, status: 'open', ...ticket }, ...prev]);
          pushToast('success', 'Support ticket submitted.');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'supportTickets');
        }
      }
      setTickets((prev) => [{ id: makeId('tkt'), userId, status: 'open', ...ticket }, ...prev]);
      pushToast('success', 'Support ticket submitted.');
    },
    [firebaseUser, profile, isDemoMode, pushToast]
  );

  const submitContactInquiry = useCallback(
    async (inquiry: { name: string; email: string; phone: string; role: string; message: string }) => {
      try {
        await addDoc(collection(db, 'contactInquiries'), {
          ...inquiry,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Allow public form confirmation if Firestore offline or unauthenticated rules apply
      }
      pushToast('success', 'Thank you! Our India logistics partnerships team will reach out shortly.');
    },
    [pushToast]
  );

  // --- ADMIN AUTH / 2FA / SANDBOX / ACTIONS ---
  const enterAdminSandbox = useCallback(() => {
    setIsAdminSandbox(true);
    setAdmin2faVerified(true);
    setAdmin2faEnabled(false);
    setAllUsers([]);
    setTransporters([]);
    setTrucks([]);
    setDrivers([]);
    setCargoListings([]);
    setBookings([]);
    setTrips([]);
    setExpenses([]);
    setFuelRecords([]);
    setDocuments([]);
    setNotifications([]);
    setAllSubscriptions([]);
    setPayments([]);
    setTickets([]);
    setAuditLogs([]);
    setPlatformConfig(DEFAULT_PLATFORM_CONFIG);
    setAdminSessionInfo({
      sessionId: 'sandbox-ceo-session',
      email: ADMIN_EMAIL,
      role: 'super_admin',
      profileLabel: 'CEO – FleetMind',
      twoFactorVerified: true,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 8 * 3600000).toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
      current: true,
    });
    setAdminSessionsList([
      {
        sessionId: 'sandbox-ceo-session',
        email: ADMIN_EMAIL,
        role: 'super_admin',
        profileLabel: 'CEO – FleetMind',
        twoFactorVerified: true,
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 8 * 3600000).toISOString(),
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
        current: true,
      },
    ]);
    pushToast('info', 'Entered clean CEO Control Center preview (0 test records).');
  }, [pushToast]);

  const exitAdminSandbox = useCallback(() => {
    setIsAdminSandbox(false);
    setAdminSessionToken(null);
    setAdminSessionInfo(null);
    setAdmin2faVerified(false);
    setAdminSessionsList([]);
  }, []);

  const establishAdminServerSession = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('Firebase authentication required.');
    }
    const idToken = await auth.currentUser.getIdToken(true);
    const res = await fetch('/api/admin/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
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
    if (isAdminSandbox) {
      const secret = 'JBSWY3DPEHPK3PXP';
      return {
        secret,
        otpauthUrl: `otpauth://totp/FleetMind%20Admin:${encodeURIComponent(ADMIN_EMAIL)}?secret=${secret}&issuer=FleetMind`,
      };
    }
    if (!adminSessionToken) throw new Error('Active admin session required.');
    const res = await fetch('/api/admin/2fa/setup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminSessionToken}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to initiate 2FA setup.');
    return { secret: String(data.secret), otpauthUrl: String(data.otpauthUrl) };
  }, [isAdminSandbox, adminSessionToken]);

  const verifyAdmin2fa = useCallback(
    async (code: string) => {
      if (isAdminSandbox) {
        if (!/^\d{6}$/.test(code.trim())) throw new Error('Enter a valid 6-digit code.');
        setAdmin2faEnabled(true);
        setAdmin2faVerified(true);
        pushToast('success', 'Two-factor authentication verified (Sandbox).');
        return;
      }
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
    [isAdminSandbox, adminSessionToken, pushToast]
  );

  const disableAdmin2fa = useCallback(async () => {
    if (isAdminSandbox) {
      setAdmin2faEnabled(false);
      pushToast('info', 'Two-factor authentication disabled (Sandbox).');
      return;
    }
    if (!adminSessionToken) throw new Error('Active admin session required.');
    const res = await fetch('/api/admin/2fa/disable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminSessionToken}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to disable 2FA.');
    setAdmin2faEnabled(false);
    pushToast('info', 'Two-factor authentication disabled.');
  }, [isAdminSandbox, adminSessionToken, pushToast]);

  const fetchAdminSessions = useCallback(async () => {
    if (isAdminSandbox || !adminSessionToken) return;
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
  }, [isAdminSandbox, adminSessionToken]);

  const revokeAdminSession = useCallback(
    async (sessionId: string) => {
      if (isAdminSandbox) {
        setAdminSessionsList((prev) => prev.filter((s) => s.sessionId !== sessionId));
        pushToast('info', 'Session revoked.');
        return;
      }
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
    [isAdminSandbox, adminSessionToken, adminSessionInfo, pushToast]
  );

  const adminLogout = useCallback(async () => {
    if (adminSessionToken) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminSessionToken}` },
      }).catch(() => null);
    }
    setAdminSessionToken(null);
    setAdminSessionInfo(null);
    setIsAdminDoc(false);
    setAdmin2faVerified(false);
    setAdminSessionsList([]);
    setIsAdminSandbox(false);
    if (firebaseUser) {
      await signOut(auth);
    }
    pushToast('info', 'Signed out of FleetMind Super Admin.');
  }, [adminSessionToken, firebaseUser, pushToast]);

  const writeAuditLog = useCallback(
    async (action: string, targetType: string, targetId: string, details: string) => {
      if (isAdminSandbox) {
        setAuditLogs((prev) => [
          {
            id: makeId('aud'),
            actorUid: 'sandbox-ceo-admin',
            action,
            targetType,
            targetId,
            details: details.slice(0, 290),
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        return;
      }
      if (!isAdmin || !firebaseUser) return;
      try {
        const ref = await addDoc(collection(db, 'auditLogs'), {
          actorUid: firebaseUser.uid,
          action,
          targetType,
          targetId,
          details: details.slice(0, 290),
          createdAt: serverTimestamp(),
        });
        setAuditLogs((prev) => [
          {
            id: ref.id,
            actorUid: firebaseUser.uid,
            action,
            targetType,
            targetId,
            details: details.slice(0, 290),
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'auditLogs');
      }
    },
    [isAdminSandbox, isAdmin, firebaseUser]
  );

  const adminVerifyTransporter = useCallback(
    async (transporterId: string, verified: boolean) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'transporters', transporterId), { verified });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `transporters/${transporterId}`);
        }
      }
      await writeAuditLog('VERIFY_TRANSPORTER', 'transporter', transporterId, `Set verified=${verified}`);
      setTransporters((prev) => prev.map((t) => (t.id === transporterId ? { ...t, verified } : t)));
      pushToast('success', `Transporter verification ${verified ? 'approved' : 'revoked'}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminVerifyTruck = useCallback(
    async (truckId: string, verified: boolean) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'trucks', truckId), { verified, updatedAt: serverTimestamp() });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `trucks/${truckId}`);
        }
      }
      await writeAuditLog('VERIFY_TRUCK', 'truck', truckId, `Set verified=${verified}`);
      setTrucks((prev) => prev.map((t) => (t.id === truckId ? { ...t, verified } : t)));
      pushToast('success', `Truck verification ${verified ? 'approved' : 'revoked'}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminRemoveSuspiciousTruck = useCallback(
    async (truckId: string, reason: string) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'trucks', truckId), {
            availabilityStatus: 'Inactive',
            verified: false,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `trucks/${truckId}`);
        }
      }
      await writeAuditLog('SUSPEND_VEHICLE', 'truck', truckId, `Marked Inactive: ${reason}`);
      setTrucks((prev) =>
        prev.map((t) => (t.id === truckId ? { ...t, availabilityStatus: 'Inactive', verified: false } : t))
      );
      pushToast('info', 'Vehicle suspended from active marketplace.');
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminToggleUserSuspension = useCallback(
    async (uid: string, suspended: boolean) => {
      if (!isEffectiveAdmin) return;
      const target = allUsers.find((u) => u.uid === uid);
      if (target?.role === 'super_admin') {
        pushToast('error', 'Primary CEO / Super Admin account cannot be suspended.');
        return;
      }
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'users', uid), { suspended, updatedAt: serverTimestamp() });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      }
      await writeAuditLog('USER_SUSPENSION', 'user', uid, `Set suspended=${suspended}`);
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, suspended } : u)));
      pushToast('info', `User account ${suspended ? 'suspended' : 'reactivated'}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, allUsers, writeAuditLog, pushToast]
  );

  const adminVerifyUser = useCallback(
    async (uid: string, status: 'verified' | 'rejected') => {
      if (!isEffectiveAdmin) return;
      const verified = status === 'verified';
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'users', uid), {
            verified,
            verificationStatus: status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      }
      await writeAuditLog('USER_VERIFICATION', 'user', uid, `Verification status set to ${status}`);
      setAllUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, verified, verificationStatus: status } : u))
      );
      pushToast('success', `User ${verified ? 'verified' : 'verification rejected'}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminUpdateUser = useCallback(
    async (
      uid: string,
      updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyName' | 'city' | 'state' | 'subscriptionPlan'>>
    ) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'users', uid), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      }
      await writeAuditLog('EDIT_USER', 'user', uid, `Updated permitted fields (${Object.keys(updates).join(', ')})`);
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u)));
      pushToast('success', 'User account updated.');
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminDeleteUser = useCallback(
    async (uid: string, reason: string) => {
      if (!isEffectiveAdmin) return;
      const target = allUsers.find((u) => u.uid === uid);
      if (target?.role === 'super_admin') {
        pushToast('error', 'Primary CEO / Super Admin account cannot be deleted.');
        return;
      }
      if (!isAdminSandbox) {
        try {
          await deleteDoc(doc(db, 'users', uid));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
        }
      }
      await writeAuditLog('DELETE_USER', 'user', uid, `Removed account. Reason: ${reason}`);
      setAllUsers((prev) => prev.filter((u) => u.uid !== uid));
      pushToast('info', 'User account permanently deleted.');
    },
    [isEffectiveAdmin, isAdminSandbox, allUsers, writeAuditLog, pushToast]
  );

  const adminVerifyDriverLicense = useCallback(
    async (driverId: string, verified: boolean) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'drivers', driverId), {
            licenseVerified: verified,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `drivers/${driverId}`);
        }
      }
      await writeAuditLog('VERIFY_DRIVER_LICENSE', 'driver', driverId, `License verified=${verified}`);
      setDrivers((prev) => prev.map((d) => (d.id === driverId ? { ...d, licenseVerified: verified } : d)));
      pushToast('success', `Driver license ${verified ? 'verified' : 'marked unverified'}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminToggleDriverReport = useCallback(
    async (driverId: string, reported: boolean, reason?: string) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'drivers', driverId), {
            reported,
            reportedReason: reason || '',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `drivers/${driverId}`);
        }
      }
      await writeAuditLog('DRIVER_REPORT_STATUS', 'driver', driverId, `reported=${reported} (${reason || 'resolved'})`);
      setDrivers((prev) =>
        prev.map((d) => (d.id === driverId ? { ...d, reported, reportedReason: reason || '' } : d))
      );
      pushToast('info', reported ? 'Driver flagged for safety investigation.' : 'Driver report cleared.');
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminLogPiiAccess = useCallback(
    async (targetType: string, targetId: string, summary: string) => {
      await writeAuditLog('PII_ACCESS', targetType, targetId, summary);
    },
    [writeAuditLog]
  );

  const adminResolveListingReport = useCallback(
    async (listingId: string, newStatus: 'open' | 'cancelled', reason?: string) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'cargoListings', listingId), {
            status: newStatus,
            ...(reason ? { reportedReason: reason } : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `cargoListings/${listingId}`);
        }
      }
      await writeAuditLog(
        'RESOLVE_LISTING_REPORT',
        'cargoListing',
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
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminUpdateTicketStatus = useCallback(
    async (ticketId: string, status: SupportTicket['status']) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'supportTickets', ticketId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticketId}`);
        }
      }
      await writeAuditLog('UPDATE_TICKET', 'supportTicket', ticketId, `Set status=${status}`);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status } : t)));
      pushToast('success', `Ticket updated to ${status.replace('_', ' ')}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminUpdateTicketDetails = useCallback(
    async (
      ticketId: string,
      updates: Partial<Pick<SupportTicket, 'status' | 'internalNotes' | 'adminResponse' | 'assignedTo'>>
    ) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'supportTickets', ticketId), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticketId}`);
        }
      }
      await writeAuditLog('UPDATE_TICKET_DETAILS', 'supportTicket', ticketId, `Updated ticket (${updates.status || 'notes'})`);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, ...updates } : t)));
      pushToast('success', 'Support ticket notes & status saved.');
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminUpdateSubscriptionStatus = useCallback(
    async (userId: string, status: SubscriptionState['status']) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'subscriptions', userId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${userId}`);
        }
      }
      await writeAuditLog('UPDATE_SUBSCRIPTION', 'subscription', userId, `Set status=${status}`);
      setAllSubscriptions((prev) => prev.map((s) => (s.userId === userId ? { ...s, status } : s)));
      pushToast('success', `Subscription status updated to ${status}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
  );

  const adminHandlePaymentRefund = useCallback(
    async (paymentId: string, action: 'approved' | 'rejected') => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox) {
        try {
          await updateDoc(doc(db, 'payments', paymentId), {
            refundStatus: action,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `payments/${paymentId}`);
        }
      }
      await writeAuditLog('PAYMENT_REFUND', 'payment', paymentId, `Refund ${action}`);
      setPayments((prev) => prev.map((p) => (p.id === paymentId ? { ...p, refundStatus: action } : p)));
      pushToast('success', `Refund request ${action}.`);
    },
    [isEffectiveAdmin, isAdminSandbox, writeAuditLog, pushToast]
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
      if (!isEffectiveAdmin) return 0;
      const recipients = allUsers.filter((u) => targetRole === 'all' || u.role === targetRole);
      const count = recipients.length;

      if (!isAdminSandbox) {
        await Promise.all(
          recipients.map((u) =>
            addDoc(collection(db, 'notifications'), {
              userId: u.uid,
              type,
              title,
              message,
              read: false,
              createdAt: serverTimestamp(),
            }).catch(() => null)
          )
        );
      }

      const created: AppNotification[] = recipients.map((u) => ({
        id: makeId('ntf'),
        userId: u.uid,
        type,
        title,
        message,
        read: false,
        createdAt: new Date().toISOString(),
      }));
      setNotifications((prev) => [...created, ...prev]);
      await writeAuditLog(
        'BROADCAST_NOTIFICATION',
        'notifications',
        targetRole,
        `Sent "${title}" (${type}) to ${count} user(s)`
      );
      pushToast('success', `Broadcast sent to ${count} ${targetRole === 'all' ? 'users' : targetRole.replace('_', ' ') + ' accounts'}.`);
      return count;
    },
    [isEffectiveAdmin, isAdminSandbox, allUsers, writeAuditLog, pushToast]
  );

  const adminUpdatePlatformConfig = useCallback(
    async (updates: Partial<Omit<PlatformConfig, 'id' | 'updatedAt'>>) => {
      if (!isEffectiveAdmin) return;
      const merged: PlatformConfig = {
        ...platformConfig,
        ...updates,
        updatedBy: firebaseUser?.email || ADMIN_EMAIL,
        updatedAt: new Date().toISOString(),
      };
      if (!isAdminSandbox) {
        try {
          await setDoc(doc(db, 'platformConfig', 'global'), {
            require2faForAdmins: merged.require2faForAdmins,
            maintenanceMode: merged.maintenanceMode,
            maxFreeTrucks: merged.maxFreeTrucks,
            autoVerifyDocuments: merged.autoVerifyDocuments,
            supportEmail: merged.supportEmail,
            updatedBy: merged.updatedBy,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'platformConfig/global');
        }
      }
      await writeAuditLog('UPDATE_PLATFORM_CONFIG', 'platformConfig', 'global', `Updated settings (${Object.keys(updates).join(', ')})`);
      setPlatformConfig(merged);
      pushToast('success', 'Platform configuration saved.');
    },
    [isEffectiveAdmin, isAdminSandbox, platformConfig, firebaseUser, writeAuditLog, pushToast]
  );

  const refreshAdminWorkspace = useCallback(async () => {
    if (isAdminSandbox) {
      pushToast('info', 'Clean preview uses zero sample records.');
      return;
    }
    if (!firebaseUser || !isAdmin) return;
    await loadUserWorkspaceFromFirestore(firebaseUser, true, profile?.role || 'super_admin');
    pushToast('success', 'Synchronized live Firestore platform metrics.');
  }, [isAdminSandbox, firebaseUser, isAdmin, profile, loadUserWorkspaceFromFirestore, pushToast]);

  const adminRecordExport = useCallback(
    async (reportType: string, rowCount: number) => {
      if (!isEffectiveAdmin) return;
      if (!isAdminSandbox && adminSessionToken) {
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
    [isEffectiveAdmin, isAdminSandbox, adminSessionToken, writeAuditLog, pushToast]
  );

  const adminResetPlatformDatabase = useCallback(
    async (confirmPhrase: string) => {
      if (!isEffectiveAdmin) {
        throw new Error('Authorized CEO session required.');
      }
      if (isAdminSandbox) {
        setAllUsers([]);
        setTransporters([]);
        setTrucks([]);
        setDrivers([]);
        setCargoListings([]);
        setBookings([]);
        setTrips([]);
        setExpenses([]);
        setFuelRecords([]);
        setDocuments([]);
        setNotifications([]);
        setAllSubscriptions([]);
        setPayments([]);
        setTickets([]);
        setAuditLogs([
          {
            id: makeId('aud'),
            actorUid: 'sandbox-ceo-admin',
            action: 'DATABASE_RESET',
            targetType: 'platform',
            targetId: 'all_operational_collections',
            details: 'Clean launch reset executed in preview state.',
            createdAt: new Date().toISOString(),
          },
        ]);
        pushToast('success', 'Workspace reset to clean launch state.');
        return { totalDeleted: 0 };
      }
      if (!firebaseUser || !adminSessionToken) {
        throw new Error('Verified CEO authentication session required.');
      }
      const idToken = await firebaseUser.getIdToken(true);
      const res = await fetch('/api/admin/database/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({ idToken, confirmPhrase }),
      });
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload.error || 'Database reset failed.';
        pushToast('error', msg);
        throw new Error(msg);
      }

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

      await loadUserWorkspaceFromFirestore(firebaseUser, true, profile?.role || 'super_admin');
      pushToast(
        'success',
        `Database reset complete (${payload.totalDeleted} record(s) removed). CEO configuration and plans preserved.`
      );
      return { totalDeleted: Number(payload.totalDeleted || 0) };
    },
    [isEffectiveAdmin, isAdminSandbox, firebaseUser, adminSessionToken, loadUserWorkspaceFromFirestore, profile, pushToast]
  );

  const value: FleetContextValue = {
    authReady,
    firebaseUser,
    emailVerified,
    profile,
    isDemoMode,
    isAdmin,
    loadingData,
    toasts,
    pushToast,
    dismissToast,
    loginWithGoogle,
    registerWithEmail,
    loginWithEmail,
    requestPasswordReset,
    resendVerification,
    refreshEmailVerification,
    logout,
    enterDemoMode,
    switchDemoRole,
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
    platformConfig,
    isAdminSandbox,
    isEffectiveAdmin,
    adminSessionToken,
    adminSessionInfo,
    admin2faEnabled,
    admin2faVerified,
    adminSessionsList,
    enterAdminSandbox,
    exitAdminSandbox,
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
