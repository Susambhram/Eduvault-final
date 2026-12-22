# EduVault Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Master Role Gate**: Faculty/Admin privileges are determined solely by `/admins/{uid}` existence or verified bootstrap admin email (`rajeshsusambhram@gmail.com` with `email_verified == true`). Client-supplied roles during registration cannot escalate privileges (`role` must equal `'student'` unless caller is already an admin/bootstrap admin).
2. **PII Isolation**: `/users/{uid}` contains email and USN and is readable ONLY by the profile owner (`request.auth.uid == userId`) or verified faculty/admins (`isAdmin()`). Never readable via blanket `isSignedIn()`.
3. **Owner-Scoped Queries**: User-owned collections (`testAttempts`, `bookmarks`, `userProgress`, `notifications`, `chatHistory`, `users/{uid}/assignmentStates`, `users/{uid}/readNotices`) strictly enforce `resource.data.userId == request.auth.uid` on both `get` and `list`.
4. **Immutable Audit Fields**: `createdAt`, `uploadedByUid`, `createdByUid`, `userId`, and `uid` cannot change after creation, and timestamps must match `request.time`.
5. **Bounded Strings & Arrays**: Every string and array enforces explicit `.size()` bounds and ID paths enforce `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Self-Privilege Escalation on Signup**: Student creates `/users/{uid}` with `role: "faculty"`.
2. **Profile Role Tampering on Update**: Existing student updates `/users/{uid}` with `affectedKeys` including `role`.
3. **Shadow Field Injection on Resource**: Faculty creates `/resources/{id}` including an undeclared field `isVerifiedBySystem: true`.
4. **Spoofed Bootstrap Email (Unverified)**: Caller token has `email: "rajeshsusambhram@gmail.com"` but `email_verified: false`.
5. **Cross-User PII Read**: Authenticated student reads `/users/{otherUid}`.
6. **Unscoped List Scraping**: Authenticated user queries `collection(db, "testAttempts")` without `where("userId", "==", uid)`.
7. **Forged Test Attempt Ownership**: Student creates `/testAttempts/{id}` with `userId: "someoneElse"`.
8. **Student Resource Deletion**: Non-admin student attempts `deleteDoc` on `/resources/{id}`.
9. **Client-Spoofed Timestamp**: Client sends `createdAt: Timestamp.fromMillis(0)` instead of `serverTimestamp()`.
10. **ID Poisoning**: Write to `/resources/invalid..path$$id` or >128-char document ID.
11. **Oversized Array Exhaustion**: Practice test or userProgress containing >max items in array.
12. **Immutable Owner Overwrite**: Admin or user attempts to change `uploadedByUid` during `/resources/{id}` update.
