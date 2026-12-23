# VyapaarMitra AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every subcollection document (`customers`, `appointments`, `orders`, `inventory`, `followups`, `campaigns`, `billing`, `members`) lives beneath `/businesses/{businessId}` and must carry matching `businessId`. Access is granted strictly to the workspace owner (`ownerId == request.auth.uid`), an active document in `/businesses/{businessId}/members/{request.auth.uid}`, or the verified platform owner admin.
2. **PII Isolation**: User emails/photos under `/users/{userId}` and customer phone/email records under `/businesses/{businessId}/customers/{customerId}` are never publicly readable or readable by other tenants.
3. **Public Lead Write-Only Boundary**: Unauthenticated visitors may `create` validated documents in `/demoRequests/{requestId}` with `status == 'new'`, but cannot `get`, `list`, `update`, or `delete` any demo requests. Only the verified platform owner (`lakshmipriyapadma120@gmail.com` with `email_verified == true`) can read/manage them.
4. **Immutable Ownership & Timestamps**: `ownerId`, `businessId`, `createdBy`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. **Verified Identity**: Write operations for authenticated users require `request.auth != null && request.auth.token.email_verified == true`.
6. **Plan Entitlement Integrity**: Business owners cannot elevate `planId` or alter `subscriptionStatus` directly via unrestricted fields without conforming to valid enum/update action gates.
7. **Terminal State Protection**: Cancelled/completed appointments and fulfilled/cancelled orders cannot be silently mutated back except by explicit owner/admin correction action rules where permitted.
8. **Size & Type Guards**: Every string field enforces strict `.size()` limits; `enabledModules` list enforces `.size() <= 8` and element type checks.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-Tenant Customer Read**: User B attempts `GET /businesses/bizA/customers/cust1` → `PERMISSION_DENIED`.
2. **Cross-Tenant List Scraping**: User B attempts `LIST /businesses` without `where('ownerId', '==', uidB)` → `PERMISSION_DENIED`.
3. **Shadow Field Injection on Customer**: User A creates customer with extra field `{ isAdmin: true }` → `PERMISSION_DENIED` (`hasOnly`).
4. **Owner Spoofing on Business Create**: User A creates `/businesses/bizX` with `ownerId: userB` → `PERMISSION_DENIED`.
5. **Timestamp Forgery**: User A creates customer with client `createdAt: 2020-01-01` → `PERMISSION_DENIED` (`== request.time`).
6. **Unverified Admin Spoof**: Token has `email: "lakshmipriyapadma120@gmail.com"` and `email_verified: false` reading `/demoRequests` → `PERMISSION_DENIED`.
7. **Public Demo Request Read Leak**: Anonymous visitor attempts `LIST /demoRequests` → `PERMISSION_DENIED`.
8. **Demo Request Status Tampering**: Visitor submits `/demoRequests/req1` with `status: "resolved"` → `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: User creates `/businesses/` + 200-char ID → `PERMISSION_DENIED` (`isValidId`).
10. **Value Poisoning on Update**: User updates customer `name` to a 5,000-char string → `PERMISSION_DENIED`.
11. **Member Role Self-Escalation**: Staff member attempts to update own `/businesses/bizA/members/staffUid` to `role: "owner"` → `PERMISSION_DENIED`.
12. **Unbounded Array Attack**: User writes `enabledModules` with 20 elements → `PERMISSION_DENIED`.
