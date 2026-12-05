# AudienceOS Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}/creatorAccounts/{accountId}` and `/users/{userId}/audienceClones/{cloneId}` must belong strictly to `{userId}` (`ownerId == request.auth.uid == userId`).
2. Writes are permitted only for authenticated users with `request.auth.token.email_verified == true`.
3. Every `create` must set `createdAt == request.time` and `updatedAt == request.time`.
4. Every `update` must preserve immutable `ownerId` and `createdAt`, set `updatedAt == request.time`, and restrict changes strictly to allowlisted mutable fields via `affectedKeys().hasOnly(...)`.
5. Unrecognized/ghost fields are blocked on both `create` and `update` via `keys().hasOnly(...)` inside `isValidCreatorAccount` and `isValidAudienceClone`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1/creatorAccounts/acc1`
2. Cross-user read (`uid2` reading `/users/uid1/creatorAccounts/acc1`)
3. Unscoped list (`uid2` listing `/users/uid1/creatorAccounts`)
4. Owner spoofing (`uid1` creating doc with `ownerId: "uid2"`)
5. Shadow field injection (`isAdmin: true` added to `CreatorAccount` payload)
6. Unverified email write (`email_verified: false` attempting `create`)
7. Client timestamp spoofing (`createdAt` set to past/future client timestamp)
8. Immutable `createdAt` mutation during `update`
9. Immutable `ownerId` mutation during `update`
10. Oversized string DoS (`accountName` > 80 chars or `notes` > 240 chars)
11. Invalid enum injection (`platform: "MaliciousPlatform"` or `cloneScope: "RootAccess"`)
12. Path ID poisoning (`accountId` exceeding 128 chars or containing invalid characters)
