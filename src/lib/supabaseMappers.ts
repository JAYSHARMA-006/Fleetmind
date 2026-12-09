import type {
  AccountRole,
  AppNotification,
  AuditLog,
  Booking,
  CargoListing,
  ContactInquiry,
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

type Row = Record<string, unknown>;

function str(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : val == null ? fallback : String(val);
}

function optStr(val: unknown): string | undefined {
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function bool(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function mapProfileRow(row: Row, isAdminFlag = false): UserProfile {
  return {
    uid: str(row.id || row.uid),
    email: str(row.email),
    displayName: str(row.display_name || row.displayName, 'FleetMind User'),
    phone: optStr(row.phone),
    companyName: optStr(row.company_name ?? row.companyName),
    city: optStr(row.city),
    state: optStr(row.state),
    role: str(row.role, 'transporter') as AccountRole,
    profileLabel: optStr(row.profile_label ?? row.profileLabel),
    verified: bool(row.verified, false),
    verificationStatus: (optStr(row.verification_status ?? row.verificationStatus) ||
      'pending') as UserProfile['verificationStatus'],
    suspended: bool(row.suspended, false),
    subscriptionPlan: str(row.subscription_plan ?? row.subscriptionPlan, 'free') as PlanId,
    isAdmin: isAdminFlag || row.role === 'super_admin',
    lastActiveAt: optStr(row.last_active_at ?? row.lastActiveAt),
    createdAt: optStr(row.created_at ?? row.createdAt),
    updatedAt: optStr(row.updated_at ?? row.updatedAt),
  };
}

export function mapTransporterRow(row: Row): TransporterDirectoryEntry {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    companyName: str(row.company_name),
    city: str(row.city, 'Delhi'),
    state: optStr(row.state),
    fleetSize: num(row.fleet_size, 0),
    serviceCorridors: optStr(row.service_corridors),
    verified: bool(row.verified, false),
    rating: row.rating != null ? num(row.rating) : undefined,
    createdAt: optStr(row.created_at),
  };
}

export function mapTruckRow(row: Row): Truck {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    registrationNumber: str(row.registration_number),
    truckType: str(row.truck_type),
    capacityTons: num(row.capacity_tons, 0),
    fuelType: str(row.fuel_type, 'Diesel') as Truck['fuelType'],
    driverId: optStr(row.driver_id),
    driverName: optStr(row.driver_name),
    currentLocation: str(row.current_location),
    availabilityStatus: str(row.availability_status, 'Available') as Truck['availabilityStatus'],
    insuranceExpiry: str(row.insurance_expiry),
    fitnessExpiry: str(row.fitness_expiry),
    verified: bool(row.verified, false),
    documentsCount: num(row.documents_count, 0),
    createdAt: optStr(row.created_at),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapDriverRow(row: Row): Driver {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    driverUid: optStr(row.driver_uid),
    name: str(row.name),
    phone: str(row.phone),
    licenseNumber: str(row.license_number),
    licenseExpiry: str(row.license_expiry),
    assignedTruckId: optStr(row.assigned_truck_id),
    availabilityStatus: str(row.availability_status, 'Available') as Driver['availabilityStatus'],
    licenseVerified: bool(row.license_verified, false),
    reported: bool(row.reported, false),
    reportedReason: optStr(row.reported_reason),
    state: optStr(row.state),
    totalTrips: num(row.total_trips, 0),
    createdAt: optStr(row.created_at),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapLoadRow(row: Row): CargoListing {
  return {
    id: str(row.id),
    providerId: str(row.provider_id),
    companyName: str(row.company_name),
    pickupLocation: str(row.pickup_location),
    deliveryLocation: str(row.delivery_location),
    cargoType: str(row.cargo_type),
    weightTons: num(row.weight_tons, 0),
    requiredTruckType: str(row.required_truck_type),
    pickupDate: str(row.pickup_date),
    offeredPriceInr: num(row.offered_price_inr, 0),
    status: str(row.status, 'open') as CargoListing['status'],
    reportedReason: optStr(row.reported_reason),
    createdAt: optStr(row.created_at),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapBookingRow(row: Row): Booking {
  return {
    id: str(row.id),
    listingId: str(row.listing_id),
    providerId: str(row.provider_id),
    truckOwnerId: str(row.truck_owner_id),
    truckId: str(row.truck_id),
    truckRegistration: optStr(row.truck_registration),
    matchScore: num(row.match_score, 0),
    offeredPriceInr: num(row.offered_price_inr, 0),
    status: str(row.status, 'requested') as Booking['status'],
    notes: optStr(row.notes),
    createdAt: optStr(row.created_at),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapTripRow(row: Row): Trip {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    providerId: optStr(row.provider_id),
    truckId: str(row.truck_id),
    truckRegistration: optStr(row.truck_registration),
    driverId: optStr(row.driver_id),
    driverUid: optStr(row.driver_uid),
    driverName: optStr(row.driver_name),
    origin: str(row.origin),
    destination: str(row.destination),
    cargoDescription: optStr(row.cargo_description),
    revenueInr: num(row.revenue_inr, 0),
    distanceKm: num(row.distance_km, 0),
    etaHours: row.eta_hours != null ? num(row.eta_hours) : undefined,
    status: str(row.status, 'scheduled') as Trip['status'],
    deliveryProofNote: optStr(row.delivery_proof_note),
    deviationAlert: bool(row.deviation_alert, false),
    pickupDate: str(row.pickup_date),
    createdAt: optStr(row.created_at),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapExpenseRow(row: Row): Expense {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    truckId: str(row.truck_id),
    truckRegistration: optStr(row.truck_registration),
    tripId: optStr(row.trip_id),
    category: str(row.category, 'Other') as Expense['category'],
    amountInr: num(row.amount_inr, 0),
    date: str(row.date),
    notes: optStr(row.notes),
    createdAt: optStr(row.created_at),
  };
}

export function mapFuelRecordRow(row: Row): FuelRecord {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    truckId: str(row.truck_id),
    truckRegistration: optStr(row.truck_registration),
    liters: num(row.liters, 0),
    costInr: num(row.cost_inr, 0),
    odometerKm: num(row.odometer_km, 0),
    distanceKm: num(row.distance_km, 0),
    date: str(row.date),
    station: optStr(row.station),
    createdAt: optStr(row.created_at),
  };
}

export function mapVehicleDocumentRow(row: Row): VehicleDocument {
  return {
    id: str(row.id),
    ownerId: str(row.owner_id),
    truckId: str(row.truck_id),
    docType: str(row.doc_type, 'Insurance') as VehicleDocument['docType'],
    fileName: str(row.file_name),
    expiryDate: str(row.expiry_date),
    createdAt: optStr(row.created_at),
  };
}

export function mapNotificationRow(row: Row): AppNotification {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    type: str(row.type, 'announcement') as AppNotification['type'],
    title: str(row.title),
    message: str(row.message),
    read: bool(row.read, false),
    createdAt: optStr(row.created_at),
  };
}

export function mapSubscriptionRow(row: Row): SubscriptionState {
  return {
    userId: str(row.user_id),
    planId: str(row.plan_id, 'free') as PlanId,
    status: str(row.status, 'active') as SubscriptionState['status'],
    billingCycle: str(row.billing_cycle, 'monthly') as SubscriptionState['billingCycle'],
    amountInr: num(row.amount_inr, 0),
    renewalDate: optStr(row.renewal_date),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapPaymentRow(row: Row): PaymentRecord {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    planId: str(row.plan_id, 'free') as PlanId,
    amountInr: num(row.amount_inr, 0),
    mode: 'sandbox',
    status: str(row.status, 'pending') as PaymentRecord['status'],
    refundStatus: (optStr(row.refund_status) || 'none') as PaymentRecord['refundStatus'],
    referenceId: str(row.reference_id),
    createdAt: optStr(row.created_at),
  };
}

export function mapSupportTicketRow(row: Row): SupportTicket {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    subject: str(row.subject),
    category: str(row.category, 'technical') as SupportTicket['category'],
    description: str(row.description),
    status: str(row.status, 'open') as SupportTicket['status'],
    internalNotes: optStr(row.internal_notes),
    adminResponse: optStr(row.admin_response),
    assignedTo: optStr(row.assigned_to),
    createdAt: optStr(row.created_at),
    updatedAt: optStr(row.updated_at),
  };
}

export function mapAuditLogRow(row: Row): AuditLog {
  return {
    id: str(row.id),
    actorUid: str(row.actor_uid),
    action: str(row.action),
    targetType: str(row.target_type),
    targetId: str(row.target_id),
    details: str(row.details),
    createdAt: optStr(row.created_at),
  };
}

export function mapContactInquiryRow(row: Row): ContactInquiry {
  return {
    id: str(row.id),
    name: str(row.name),
    email: str(row.email),
    phone: optStr(row.phone),
    role: optStr(row.role),
    message: str(row.message),
    createdAt: optStr(row.created_at),
  };
}

export function mapPlatformConfigRow(row: Row): PlatformConfig {
  return {
    id: str(row.id, 'global'),
    require2faForAdmins: bool(row.require_2fa_for_admins, true),
    maintenanceMode: bool(row.maintenance_mode, false),
    maxFreeTrucks: num(row.max_free_trucks, 3),
    autoVerifyDocuments: bool(row.auto_verify_documents, false),
    supportEmail: str(row.support_email, 'support@fleetmind.in'),
    updatedBy: optStr(row.updated_by),
    updatedAt: optStr(row.updated_at),
  };
}
