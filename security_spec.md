# Security Specification: ARURA AI Assistant

## Data Invariants
1. **User Ownership**: All personal data under `/users/{userId}/` must belong to the authenticated user matching `{userId}`.
2. **Task Integrity**: A task must have a valid title, boolean completion state, and priority (`low`, `medium`, `high`).
3. **Project Security**: Projects can be published to `/published_projects/`. Only the original author can edit or delete their public project.
4. **Immutable Timestamps**: `createdAt` and `updatedAt` must be server-validated (`request.time`).
5. **Privilege Separation (RBAC)**: Only verified administrators (`/admins/{uid}` or verified bootstrapped admin `chanthan25c@gmail.com` with `email_verified == true`) can manage `admin_*` collections, assign roles, or view all users' accounts and payments.
6. **Self-Assigned Role Prevention**: Regular users creating or updating `/user_accounts/{userId}` are strictly restricted to `role == 'user'`, `status == 'active'`, and non-privileged profile fields.
7. **Telegram Identity Integrity**: Telegram user identity (`initData`) must always be verified server-side via HMAC-SHA256 (`TELEGRAM_BOT_TOKEN`); frontend-submitted user IDs are never trusted.
8. **Credential Safety**: `admin_credentials` stores only metadata and environment variable names (`envVarName`, `maskedHint`), never raw secret values.

## The "Dirty Dozen" Payloads (Attacker Strategy)
1. **Identity Spoofing**: Attempt to create a project or account record for another `userId`.
2. **Self-Promotion (Privilege Escalation)**: User creates `/user_accounts/{uid}` with `role: 'admin'` or updates `role` to `'admin'`.
3. **PII Leak**: Attempting to `list` or `get` `/user_accounts` or `/admin_payments` as a non-admin user.
4. **ID Poisoning**: Injecting a 2KB junk string as a document ID (`projectId`, `taskId`, `modelId`).
5. **Email Spoofing**: Attempting admin access with an unverified email (`email_verified == false`).
6. **Author Spoofing**: Overwriting `authorId` in `/published_projects/`.
7. **Type Mismatch**: Sending a string into `priceUsd` or `amountUsd` (number) or invalid enum values.
8. **Credential Exfiltration**: Attempting to read `/admin_credentials` or `/admin_api_providers` as a regular user.
9. **Update Gap**: Changing `createdAt` or `uid` on an existing `/user_accounts` or `/admin_payments` document.
10. **Payment Forgery**: User attempting to mark their own payment `status: 'paid'` on update.
11. **Shadow Field Injection**: Adding undocumented fields like `isSuperAdmin: true` into `/user_accounts/{uid}` or `/admin_ai_models/{id}`.
12. **Telegram Spoofing**: Submitting forged `initData` or fake `tgId` directly to `/api/telegram/verify` or `/api/admin/*`.
