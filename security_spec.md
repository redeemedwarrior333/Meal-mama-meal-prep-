# Security Specification & Red-Team Verification Matrix

## 1. Data Invariants
1. **User Profile Isolation (PII)**: Only the authenticated owner (`request.auth.uid == userId`) or a verified Owner/Admin (`godsredeemedwarrior@gmail.com` with `email_verified == true` or `/admins/{uid}`) may read or list `/users/{userId}`.
2. **No Self-Assigned Roles**: On `/users/{userId}` create, a non-admin user must set `role == 'member'` and cannot escalate `role` to `'owner'`.
3. **Subcollection Master Gate**: `/users/{userId}/mealPlans/{weekId}`, `/users/{userId}/groceryStates/{weekId}`, and `/users/{userId}/customDeals/{dealId}` verify parent `/users/{userId}` ownership (`request.auth.uid == userId`) and matching `userId` field.
4. **Recipe Ownership & Public Visibility**: Public recipes (`isPublic == true`) may be read by signed-in users; private recipes (`isPublic == false`) may only be read by `ownerId == request.auth.uid` or `isAdmin()`. Only `ownerId` or `isAdmin()` may update or delete a recipe.
5. **Temporal Integrity & Bounded Arrays**: All `createdAt` / `updatedAt` timestamps must equal `request.time`. All lists (`dietaryRestrictions`, `favoriteRecipeIds`, `clippedCouponIds`, `ingredients`, `steps`, `slots`, `checkedKeys`, `customItems`) have strict `.size()` upper bounds.
6. **Owner-Only Analytics Read**: Any authenticated verified user may append an `AnalyticsEvent` for their own `userId`, but ONLY `isAdmin()` may read or list `/analyticsEvents`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/u1`**: `auth = null` -> DENIED.
2. **Cross-user PII read `/users/u2` as `u1`**: `auth = u1` -> DENIED.
3. **Blanket list `/users` by non-admin `u1`**: `auth = u1` -> DENIED.
4. **Role escalation on user create**: `{ uid: 'u1', role: 'owner', ... }` as non-admin `u1` -> DENIED.
5. **Shadow ghost field on user update**: `{ isAdminVerified: true }` -> DENIED via `affectedKeys().hasOnly(...)`.
6. **ID Poisoning on `/recipes/<1500_char_id>`**: `isValidId(recipeId)` fails -> DENIED.
7. **Unverified email write**: `auth.token.email_verified = false` -> DENIED.
8. **Email spoofing admin check without verified email**: `email = 'godsredeemedwarrior@gmail.com', email_verified = false` -> DENIED.
9. **Client-forged `createdAt` timestamp**: `createdAt != request.time` -> DENIED.
10. **Recipe ownership hijack on update**: updating `ownerId` to another UID -> DENIED (`incoming().ownerId == existing().ownerId`).
11. **Unbounded array payload on `slots`**: `slots.size() > 60` -> DENIED.
12. **Non-admin listing `/analyticsEvents`**: `auth = u1` -> DENIED.
