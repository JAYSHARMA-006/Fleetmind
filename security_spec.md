# FleetMind Firestore Security Specification

## 1. Data Invariants
1. A `UserAccount` document at `/users/{userId}` can only be read or created by the matching authenticated user (`request.auth.uid == userId`) or an Admin, and users can NEVER self-assign `verified: true`, `suspended: true`, or admin privileges.
2. Every `Truck`, `Driver`, `Expense`, `FuelRecord`, and `VehicleDocument` must bind `ownerId == request.auth.uid` on creation and preserve `ownerId` immutably on update.
3. A `CargoListing` must bind `providerId == request.auth.uid` on creation; only the provider can edit/cancel it, any authenticated verified user can flag it as `reported`, and only Admins can clear/resolve reports.
4. A `Booking` requires both `truckOwnerId` and `providerId`; `truckOwnerId == request.auth.uid` on creation, and state transitions (`requested` -> `confirmed` / `rejected` / `cancelled` / `completed`) are scoped to the respective counterparty and locked once `completed` or `cancelled`.
5. A `Trip` belongs to `ownerId`, and an assigned `driverUid` can read the trip and ONLY update `status` and `deliveryProofNote` (never `revenueInr` or financial fields).
6. All `Notification`, `Subscription`, `Payment`, and `SupportTicket` documents are scoped to `userId == request.auth.uid` (or Admins). `AuditLog` is Admin-only.

## 2. Adversarial "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}` -> DENIED.
2. Non-owner reading `/users/otherUid` (PII email/phone leak) -> DENIED.
3. User creating `/users/{uid}` with `verified: true` or `suspended: true` -> DENIED.
4. User updating `/users/{uid}` to set `verified: true` or `subscriptionPlan: "business"` directly -> DENIED.
5. Shadow field injection (`{ ...validTruck, isAdmin: true }`) on `/trucks/{id}` -> DENIED via `hasOnly`.
6. Resource poisoning (`registrationNumber` > 24 chars or doc ID > 128 chars) -> DENIED.
7. Cross-tenant list scraping on `/expenses` without `ownerId == request.auth.uid` -> DENIED.
8. Driver attempting to update `revenueInr` on `/trips/{tripId}` -> DENIED via `affectedKeys().hasOnly`.
9. Client forging `createdAt` timestamp not equal to `request.time` -> DENIED.
10. Re-opening a terminal `cancelled` or `completed` booking as non-admin -> DENIED.
11. Unverified email (`email_verified: false`) writing to `/cargoListings` -> DENIED.
12. Non-admin reading or writing `/auditLogs` -> DENIED.
