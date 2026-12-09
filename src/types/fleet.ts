export type UserRole = 'transporter' | 'truck_owner' | 'driver' | 'cargo_provider';
export type AccountRole = UserRole | 'super_admin';

export type PlanId = 'free' | 'starter' | 'growth' | 'business' | 'enterprise';

export type TruckFuelType = 'Diesel' | 'CNG' | 'LNG' | 'Electric';

export type TruckAvailability = 'Available' | 'On Trip' | 'Maintenance' | 'Inactive';

export type DriverAvailability = 'Available' | 'On Duty' | 'Off Duty';

export type ExpenseCategory =
  | 'Diesel'
  | 'Toll'
  | 'Maintenance'
  | 'Driver Salary'
  | 'Insurance'
  | 'Repairs'
  | 'Other';

export type TripStatus = 'scheduled' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled';

export type BookingStatus = 'requested' | 'confirmed' | 'rejected' | 'cancelled' | 'completed';

export type CargoStatus = 'open' | 'booked' | 'in_transit' | 'delivered' | 'cancelled' | 'reported';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  companyName?: string;
  city?: string;
  state?: string;
  role: AccountRole;
  profileLabel?: string;
  verified: boolean;
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  suspended: boolean;
  subscriptionPlan: PlanId;
  isAdmin?: boolean;
  lastActiveAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TransporterDirectoryEntry {
  id: string;
  ownerId: string;
  companyName: string;
  city: string;
  state?: string;
  fleetSize: number;
  serviceCorridors?: string;
  verified: boolean;
  rating?: number;
  createdAt?: string;
}

export interface Truck {
  id: string;
  ownerId: string;
  registrationNumber: string;
  truckType: string;
  capacityTons: number;
  fuelType: TruckFuelType;
  driverId?: string;
  driverName?: string;
  currentLocation: string;
  availabilityStatus: TruckAvailability;
  insuranceExpiry: string;
  fitnessExpiry: string;
  verified: boolean;
  documentsCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Driver {
  id: string;
  ownerId: string;
  driverUid?: string;
  name: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  assignedTruckId?: string;
  availabilityStatus: DriverAvailability;
  licenseVerified?: boolean;
  reported?: boolean;
  reportedReason?: string;
  state?: string;
  totalTrips: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CargoListing {
  id: string;
  providerId: string;
  companyName: string;
  pickupLocation: string;
  deliveryLocation: string;
  cargoType: string;
  weightTons: number;
  requiredTruckType: string;
  pickupDate: string;
  offeredPriceInr: number;
  status: CargoStatus;
  reportedReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Booking {
  id: string;
  listingId: string;
  providerId: string;
  truckOwnerId: string;
  truckId: string;
  truckRegistration?: string;
  matchScore: number;
  offeredPriceInr: number;
  status: BookingStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Trip {
  id: string;
  ownerId: string;
  providerId?: string;
  truckId: string;
  truckRegistration?: string;
  driverId?: string;
  driverUid?: string;
  driverName?: string;
  origin: string;
  destination: string;
  cargoDescription?: string;
  revenueInr: number;
  distanceKm: number;
  etaHours?: number;
  status: TripStatus;
  deliveryProofNote?: string;
  deviationAlert?: boolean;
  pickupDate: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Expense {
  id: string;
  ownerId: string;
  truckId: string;
  truckRegistration?: string;
  tripId?: string;
  category: ExpenseCategory;
  amountInr: number;
  date: string;
  notes?: string;
  createdAt?: string;
}

export interface FuelRecord {
  id: string;
  ownerId: string;
  truckId: string;
  truckRegistration?: string;
  liters: number;
  costInr: number;
  odometerKm: number;
  distanceKm: number;
  date: string;
  station?: string;
  createdAt?: string;
}

export interface VehicleDocument {
  id: string;
  ownerId: string;
  truckId: string;
  docType: 'Insurance' | 'Fitness' | 'National Permit' | 'PUC' | 'RC' | 'Driver License';
  fileName: string;
  expiryDate: string;
  createdAt?: string;
}

export type AppNotificationType =
  | 'load_match'
  | 'booking'
  | 'trip'
  | 'maintenance'
  | 'expiry'
  | 'subscription'
  | 'announcement'
  | 'feature'
  | 'platform_update';

export interface AppNotification {
  id: string;
  userId: string;
  type: AppNotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt?: string;
}

export interface SubscriptionState {
  userId: string;
  planId: PlanId;
  status: 'active' | 'trial' | 'cancelled';
  billingCycle: 'monthly' | 'annual' | 'custom';
  amountInr: number;
  renewalDate?: string;
  updatedAt?: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  planId: PlanId;
  amountInr: number;
  mode: 'sandbox';
  status: 'pending' | 'sandbox_verified' | 'failed';
  refundStatus?: 'none' | 'requested' | 'approved' | 'rejected';
  referenceId: string;
  createdAt?: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: 'complaint' | 'fraud_report' | 'billing' | 'technical';
  description: string;
  status: 'open' | 'under_review' | 'resolved';
  internalNotes?: string;
  adminResponse?: string;
  assignedTo?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role?: string;
  message: string;
  createdAt?: string;
}

export interface PlatformConfig {
  id: string;
  require2faForAdmins: boolean;
  maintenanceMode: boolean;
  maxFreeTrucks: number;
  autoVerifyDocuments: boolean;
  supportEmail: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface AdminSessionInfo {
  sessionId: string;
  email: string;
  role?: 'super_admin';
  profileLabel?: string;
  twoFactorVerified: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  userAgent: string;
  current?: boolean;
}

export interface LoadMatchResult {
  listing: CargoListing;
  truck: Truck;
  score: number;
  isReturnLoad: boolean;
  reasons: string[];
}
