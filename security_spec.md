# Security Specification — Finanças WCM

## 1. Data Invariants

1. **Authorized Household Boundary**: Only authenticated users with verified emails belonging to the authorized household list (`wendel_hai@hotmail.com`, `nathalialfgomes@hotmail.com`, `wendelcoelho10@gmail.com`) may read or write any document.
2. **Scoped List Queries**: Every collection (`expenses`, `incomes`, `balances`, `categories`) requires `resource.data.householdId == 'wcm'` on `list` and `get`, preventing blanket queries or cross-tenant scraping.
3. **Immutable Ownership & Temporal Integrity**: On `create`, `createdByUid == request.auth.uid`, `createdAt == request.time`, and `updatedAt == request.time`. On `update`, `createdByUid`, `createdAt`, and `householdId` are strictly immutable, and `updatedAt == request.time`.
4. **Strict Schema & Volumetric Bounds**: All fields are strictly typed, allowlisted via `hasAll` / `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, and all strings enforce explicit `.size()` and regex bounds matching `firebase-blueprint.json`.
5. **Path Variable Hardening**: Single-document operations (`get`, `create`, `update`, `delete`) validate document IDs with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length `<= 128`).
6. **Zero PII Storage**: User emails are never stored in Firestore documents; only display labels (`Wendel`, `Nathalia`) and UIDs are recorded.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. **Unauthenticated Read/Write**: Read `/expenses/exp_1` with `auth == null`.
2. **Unauthorized Email**: Signed-in user `intruder@example.com` (`email_verified: true`) attempting to read `/expenses`.
3. **Unverified Email Spoofing**: Signed-in user `wendel_hai@hotmail.com` with `email_verified: false` attempting to create an expense.
4. **Shadow/Ghost Field Injection**: Valid expense create payload with extra field `isAdmin: true`.
5. **Identity Spoofing on Create**: Wendel creating an expense with `createdByUid: "another_uid"`.
6. **Immutable Owner Mutation on Update**: Updating an existing expense to change `createdByUid`.
7. **Forged Server Timestamp**: Creating an income with client-forged `createdAt` instead of `request.time`.
8. **Oversized String / Resource Poisoning**: Creating an expense with `notes` > 1000 chars or `name` > 120 chars.
9. **Document ID Poisoning**: Creating `/expenses/invalid$id!with*spaces` or a 200-char ID.
10. **Invalid Enum Injection**: Creating an expense with `type: "Diária"` or income with `source: "Desconhecido"`.
11. **Value Poisoning on Update**: Updating `amount` to a negative number (`-50`) or string (`"100"`).
12. **Blanket List Without Household Scope**: Listing `/expenses` without `where('householdId', '==', 'wcm')`.
