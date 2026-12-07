import type {
  AppNotification,
  AuditLog,
  Booking,
  CargoListing,
  Driver,
  Expense,
  FuelRecord,
  PaymentRecord,
  PlanId,
  PlatformConfig,
  SubscriptionState,
  SupportTicket,
  TransporterDirectoryEntry,
  Trip,
  Truck,
  UserProfile,
  VehicleDocument,
} from '../types/fleet';

export interface SubscriptionPlanSpec {
  id: PlanId;
  name: string;
  audience: string;
  priceMonthlyInr: number | null;
  priceLabel: string;
  truckLimit: string;
  features: string[];
  highlighted?: boolean;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanSpec[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For individual owner-operators getting started',
    priceMonthlyInr: 0,
    priceLabel: '₹0',
    truckLimit: 'Up to 3 trucks',
    features: [
      'Basic fleet management',
      'Limited truck & load listings (3/mo)',
      'Basic expense tracking',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For growing regional transporters',
    priceMonthlyInr: 499,
    priceLabel: '₹499/mo',
    truckLimit: 'Up to 15 trucks',
    features: [
      'Full fleet & document management',
      'Driver management & license alerts',
      'Downloadable CSV expense reports',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    audience: 'For multi-corridor fleet operators',
    priceMonthlyInr: 999,
    priceLabel: '₹999/mo',
    truckLimit: 'Up to 50 trucks',
    highlighted: true,
    features: [
      'Advanced route & profit analytics',
      'AI return-load matching engine',
      'Fuel intelligence & mileage tracking',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For high-volume logistics enterprises',
    priceMonthlyInr: 2499,
    priceLabel: '₹2,499/mo',
    truckLimit: 'Up to 250 trucks',
    features: [
      'Advanced fleet profitability analytics',
      'FleetMind AI Assistant with live context',
      'Priority support & multi-branch roles',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    audience: 'For national logistics networks & 3PLs',
    priceMonthlyInr: null,
    priceLabel: 'Custom',
    truckLimit: 'Unlimited trucks',
    features: [
      'Large fleet & ERP/ELD integration',
      'Dedicated logistics success engineer',
      'Custom SLA & compliance workflows',
    ],
  },
];

export interface TestimonialItem {
  name: string;
  role: string;
  company: string;
  avatar: string;
  quote: string;
}

export const SAMPLE_TESTIMONIALS: TestimonialItem[] = [];

export const HERO_DEMO_METRICS = [
  { label: 'Trucks Managed', value: 0, suffix: '' },
  { label: 'Transporters Connected', value: 0, suffix: '' },
  { label: 'Trips Optimized', value: 0, suffix: '' },
  { label: 'Empty Trips Reduced', value: 0, suffix: '%' },
];

export const DEMO_USERS: UserProfile[] = [];
export const DEMO_TRANSPORTERS: TransporterDirectoryEntry[] = [];
export const DEMO_TRUCKS: Truck[] = [];
export const DEMO_DRIVERS: Driver[] = [];
export const DEMO_CARGO_LISTINGS: CargoListing[] = [];
export const DEMO_BOOKINGS: Booking[] = [];
export const DEMO_TRIPS: Trip[] = [];
export const DEMO_EXPENSES: Expense[] = [];
export const DEMO_FUEL_RECORDS: FuelRecord[] = [];
export const DEMO_DOCUMENTS: VehicleDocument[] = [];
export const DEMO_NOTIFICATIONS: AppNotification[] = [];

export const DEMO_SUBSCRIPTION: SubscriptionState = {
  userId: '',
  planId: 'free',
  status: 'active',
  billingCycle: 'monthly',
  amountInr: 0,
};

export const DEMO_ALL_SUBSCRIPTIONS: SubscriptionState[] = [];
export const DEMO_PAYMENTS: PaymentRecord[] = [];
export const DEMO_TICKETS: SupportTicket[] = [];
export const DEMO_AUDIT_LOGS: AuditLog[] = [];

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  id: 'global',
  require2faForAdmins: true,
  maintenanceMode: false,
  maxFreeTrucks: 3,
  autoVerifyDocuments: false,
  supportEmail: 'support@fleetmind.in',
  updatedBy: 'jay2182006@gmail.com',
  updatedAt: new Date().toISOString(),
};

export const DEMO_PLATFORM_CONFIG: PlatformConfig = DEFAULT_PLATFORM_CONFIG;
