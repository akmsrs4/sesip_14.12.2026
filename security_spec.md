# Security Specification & Invariants — SESIP Welfare Portal

## 1. Data Invariants
1. **Dynamic Region Isolation**: Every member, cycle, payment, expense, and audit log must belong to an existing `/regions/{regionId}` document (`exists(/databases/$(database)/documents/regions/$(regionId))`).
2. **No Self-Assigned Roles or Privilege Escalation**: A non-admin user cannot create or modify `/users/{uid}` to elevate `role`, `assignedRegionId`, `canViewAllRegions`, `canViewAllDistricts`, or `permissions`.
3. **Immutable Financial Ledger**: Financial fields (`amount`, `cycleId`, `paymentDate`, `entryType`, `receiptNo`, `recordedByUid`, `createdAt`) in `/regions/{regionId}/payments/{paymentId}` and entries in `/regions/{regionId}/auditLogs/{logId}` can NEVER be overwritten or deleted by staff (`allow update, delete: if false` on auditLogs; corrections must be new `reversal` entries). On `payments`, only verified member metadata (`memberName`, `memberMobile`, `memberDistrict`) matching the parent member document may be synced by authorized `canEditMembers` staff.
4. **District-Level Query Containment**: A `district_rep` without `canViewAllDistricts` or `canViewAllRegions` can ONLY list/get `members`, `payments`, district-scoped `expenses`, `district_to_region` `fundTransfers`, and `reportTokens` matching `user.assignedDistrict`.
5. **Expiring WhatsApp Report Token Enforcement**: Public access to `/reportTokens/{tokenId}` is allowed ONLY on single-document `get` (never unauthenticated `list`), ONLY when `revoked == false` AND `request.time < resource.data.expiresAt`.
6. **Temporal Integrity & String Bounds**: All `createdAt` / `updatedAt` timestamps must equal `request.time`, all IDs must match `^[a-zA-Z0-9_\-]+$`, and every string and array has strict upper size bounds.
7. **Strict Owner-Only Personal Ledger Isolation**: Entries in `/users/{uid}/personalExpenses/{entryId}` are readable and writable ONLY when `request.auth.uid == uid` and the user is either an active staff member or Super Admin; no other user (including Super Admin) can access another user's personal entries.

## 2. "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Identity Spoofing**: Unverified email claim spoofing `akmsrs4@gmail.com` with `email_verified: false`.
2. **Self-Role Escalation**: Authenticated `district_rep` attempting to update `/users/{ownUid}` with `{ role: 'super_admin' }`.
3. **Shadow Ghost Field**: Creating a member with an extra undeclared field `{ isVerifiedAdmin: true }`.
4. **Blanket User List Scraping**: A `district_rep` attempting `list` on `/users` to dump staff mobile numbers.
5. **Cross-Region Unauthorized Write**: Regional admin of `dhaka` trying to create a payment under `/regions/rangpur/payments/p1`.
6. **Cross-District Query Scraping**: A `district_rep` assigned to `দিনাজপুর` querying `/regions/rangpur/members` without `where('district', '==', 'দিনাজপুর')`.
7. **Ledger Tampering / Deletion**: Treasurer attempting `update` or `delete` on an existing `/regions/rangpur/payments/pay1` document.
8. **ID Poisoning**: Creating a document with a 1,500-character or slash-containing `memberId`.
9. **Timestamp Forgery**: Creating a payment with a backdated client `createdAt` instead of `request.time`.
10. **Expired Token Read**: Unauthenticated client calling `get` on `/reportTokens/{tokenId}` where `request.time >= resource.data.expiresAt`.
11. **Public Token Enumeration**: Unauthenticated client calling `list` on `/reportTokens` to harvest member summaries.
12. **Unbounded Array Bomb**: Creating a `ReportToken` with 100 items in `installments` instead of `<= 30`.
