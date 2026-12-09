# Security Specification — Cherry Nairobi Marketplace

## 1. Data Invariants
1. **Catch-All Default Deny**: Every unmapped path under `/databases/{database}/documents` is rejected.
2. **PII Isolation**: `/users/{userId}` holds email, phone, trusted contact, and saved/blocked lists and is readable/writable **only** by `request.auth.uid == userId` or verified `isAdmin()`. Public `/providers/{providerId}` never stores `email` or `phone`.
3. **Zero Self-Assigned Admin or Verification**: Users can register only as `role: 'client'` or `role: 'provider'`. `isVerified`, `verificationStatus == 'verified'`, `isFeatured`, and `accountStatus == 'suspended'` can never be self-assigned (except initial one-time Nairobi demo seed guarded by `/meta/seed_nairobi_v1` sentinel).
4. **Master Gate on Subcollections**: `/providers/{providerId}/reviews/{reviewId}` verifies parent `/providers/{providerId}` exists; `/conversations/{conversationId}/messages/{messageId}` fetches parent `/conversations/{conversationId}` and validates caller is `clientId` or `providerOwnerUid` and thread is not blocked.
5. **Action-Based Updates & Terminal State Locking**: `/bookings/{bookingId}` splits transitions into discrete allowlisted `affectedKeys().hasOnly(...)` actions and locks terminal statuses (`completed`, `rejected`, `cancelled`), allowing only a one-time `reviewSubmitted` toggle on `completed` bookings.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
7. **Verified Email Requirement**: All mutations require `request.auth.token.email_verified == true`.
8. **Secure List Queries**: Every `allow list` rule evaluates `resource.data` directly against `request.auth.uid` or active/public constraints; no blanket `allow list: if isSignedIn()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Self-Admin Escalation (`/users/{uid}` create)**: `{ "uid": "u1", "role": "admin", "isVerified": true, "accountStatus": "active" }` -> Denied (`role` not in `['client','provider']`).
2. **Shadow Verification Update (`/providers/{uid}` update)**: `{ "verificationStatus": "verified", "isFeatured": true }` by owner -> Denied (`affectedKeys` rejects privilege fields).
3. **Ghost Field Injection (`/providers/{uid}` create)**: Valid provider payload + `"superAdminOverride": true` -> Denied (`keys().hasOnly(...)`).
4. **PII Blanket Read (`/users/{otherUid}` get/list)**: Non-owner, non-admin reading another user's `/users/{otherUid}` -> Denied.
5. **Email Spoofing Admin Bypass**: Token with `email: "jacegeeks@gmail.com"` and `email_verified: false` -> Denied (`email_verified == true` enforced).
6. **ID Poisoning Attack (`/bookings/{1500_char_id}` create)**: Document ID > 128 chars or containing `$` / spaces -> Denied (`isValidId()`).
7. **Denial-of-Wallet String Bloat (`/conversations/{id}/messages/{id}` create)**: `text` of 5,000 characters -> Denied (`text.size() <= 1200`).
8. **Fake Timestamp Injection (`/bookings/{id}` create)**: `createdAt` set to client past/future ISO date instead of `serverTimestamp()` -> Denied (`createdAt == request.time`).
9. **Identity Spoofing on Booking (`/bookings/{id}` create)**: User `u1` creates booking with `clientId: "u2"` -> Denied (`incoming().clientId == request.auth.uid`).
10. **Terminal State Resurrection (`/bookings/{id}` update)**: Changing a `completed` or `cancelled` booking back to `confirmed` -> Denied (Terminal state lock).
11. **Blocked Thread Messaging (`/conversations/{id}/messages/{id}` create)**: Sending message when parent conversation has `isBlocked: true` -> Denied (Master Gate parent check).
12. **Orphaned Swipe Record (`/swipes/{id}` create)**: Creating swipe referencing non-existent `providerId: "fake_999"` -> Denied (`exists(/databases/.../providers/fake_999)`).
