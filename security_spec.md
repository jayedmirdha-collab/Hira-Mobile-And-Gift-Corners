# Security Specification — Hira Repairing Shop

## 1. Data Invariants
- Every document in `settings`, `customers`, `repairs`, `payments`, `inventory`, `stockLogs`, `expenses`, and `backups` MUST carry `ownerId == request.auth.uid` on creation and `ownerId` is immutable on update.
- All write operations require a signed-in user with `request.auth.token.email_verified == true`.
- PII Isolation: Customer phone numbers, emails, addresses, and device IMEI numbers can only be read (`get`/`list`) by their owning `ownerId` or a verified admin (`jayedmirdha@gmail.com` with `email_verified == true` or doc in `/admins/{uid}`).
- Terminal State Locking: Repair records in `Delivered` or `Cancelled` status cannot be modified by non-admin accounts except for balance payment settlement fields (`paidAmount`, `remainingBalance`, `updatedAt`). Verified admins can correct finalized records.
- Payment & Stock Log Integrity: `payments`, `stockLogs`, and `backups` are append-only audit ledgers (updates denied; deletes restricted to owner/admin for accidental cleanup).
- Temporal Integrity: `createdAt` and `updatedAt` MUST equal `request.time`.
- Referential Consistency: Creating a `repair` verifies the referenced `customerId` exists (and belongs to the same owner). Creating a `payment` verifies `repairId` exists (and belongs to the same owner). Creating a `stockLog` verifies `partId` exists (and belongs to the same owner).
- Volumetric & Schema Bounds: Every string enforces `.size()` limits, every ID enforces `^[a-zA-Z0-9_\-]+$` and length `<= 128`, `statusHistory` is strictly bounded to `<= 25` entries, and `hasAll` / `hasOnly` reject shadow/ghost keys.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read on `/repairs`**: `auth = null` -> DENIED.
2. **Unverified email spoofing as admin**: `email = 'jayedmirdha@gmail.com', email_verified = false` -> DENIED.
3. **Cross-user PII scrape (`list` `/customers`)**: User B queries `/customers` where `ownerId == userA` -> DENIED.
4. **Identity spoofing on repair create**: User A creates repair with `ownerId: 'userB'` -> DENIED.
5. **Shadow field injection on customer create**: Customer payload includes extra key `isAdmin: true` -> DENIED.
6. **ID poisoning attack**: Document ID length > 128 or containing `$` / spaces -> DENIED.
7. **Status array flooding**: Repair `statusHistory` list with 26 items -> DENIED.
8. **Negative financial poisoning**: Repair with `repairCost: -500` or `paidAmount: -10` -> DENIED.
9. **Client-forged timestamp**: Create repair with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> DENIED.
10. **Orphaned payment record**: Create payment referencing non-existent `repairId: 'ghost-repair'` -> DENIED.
11. **Terminal state overwrite**: Non-admin attempts to change `problemDescription` on a `Delivered` repair -> DENIED.
12. **Self-assigned admin escalation**: User attempts to `create` `/admins/{ownUid}` -> DENIED.

## 3. Red Team Audit Checklist
- Identity Spoofing: Blocked (`ownerId == request.auth.uid` and immutable on update).
- Email Spoofing: Blocked (`email_verified == true` enforced on every email check and write).
- Shadow Updates: Blocked (`hasOnly` on creates + `affectedKeys().hasOnly(...)` on every update branch).
- Value Poisoning: Blocked (`isValid[Entity](incoming())` wraps every `create` and `update`).
- Query Trust Leak: Blocked (every `allow list` verifies `resource.data.ownerId == request.auth.uid || isAdmin()`).
