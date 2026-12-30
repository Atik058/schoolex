# Payment Implementation Plan (SSLCOMMERZ Admission Payments)

> **Status:** Phases 1–6 completed (unit/integration verified; live sandbox session/IPN/popup pending credentials & tunnel) — Phase 7 remaining  
> **Scope:** Admission fee payment lifecycle for Schoolex (single school, <500 users)  
> **Target Gateway:** SSLCOMMERZ Sandbox Easy Checkout (embedded popup) with safe redirect fallback  
> **Development Gateway:** `MOCK` (retained for local development and automated tests; disabled in production)  
> **Out of Scope:** Stripe, automated Refund API, automated background cron reconciliation, and `Enrollment` creation during payment finalization

---

## 1. Current Implementation Status

Status legend:
- **Implemented and verified** — code exists and passed relevant checks during inspection.
- **Implemented but partially verified** — code exists, but DB-backed integration tests or live sandbox verification have not been run yet.
- **Partially implemented** — foundational pieces exist, but required behavior is incomplete.
- **Not implemented** — not present in the codebase.
- **Not applicable** — explicitly out of scope for Schoolex.

| # | Evaluation Area | Status | Evidence & Notes |
|---|---|---|---|
| 1 | Database-level protection & payment state consistency | **Implemented but partially verified** | `AdmissionPayment` has `AdmissionPaymentStatus` (incl. `EXPIRED`, `REFUND_PENDING`, `REFUNDED`), `PaymentGateway` (`MOCK`, `SSLCOMMERZ`), `CheckoutCreationState`, partial unique index `AdmissionPayment_one_active_per_application_key` (`PENDING`/`INITIATED`), `CHECK` constraint `AdmissionPayment_checkoutClaimConsistency_check`, and unique indexes on `transactionId`, `sessionKey`, `validationId`, `providerReference`, `providerSessionId`, `providerTransactionId`, `checkoutIdempotencyKey` ([schema.prisma](../../../prisma/schema.prisma#L574-L717)). Local Docker DB (`schoolex-test-postgres`, `localhost:5433/schoolex_test`) is up to date with all 15 migrations (verified read-only via `prisma migrate status`). **Gap:** no DB constraint enforcing at most one `PAID` payment per `applicationId`; legacy columns (`transactionId`, `sessionKey`, `gatewayResponseCode`) coexist with `provider*` columns; production Supabase is missing `20261229230000_add_admission_payment_checkout_claim` (observed read-only during Phase 1; must be deployed as a prerequisite before prod rollout). |
| 2 | Transaction & concurrency protection | **Implemented and verified (baseline)** | `createOrReusePaymentRecord` and `markPaymentAsPaid` use `Serializable` transactions, `lockAdmissionApplication` (`FOR UPDATE`), and P2034 retry loops (limit 3) ([payment.repository.ts](../../../src/modules/payment/repositories/payment.repository.ts), [admission-payment-lock.repository.ts](../../../src/modules/admission/repositories/admission-payment-lock.repository.ts)). `npm run test:integration` passes `11/11` (6 concurrency + 5 repository tests) against `localhost:5433/schoolex_test`. **Gap:** `acquireCheckoutCreationClaim` locks only `AdmissionPayment`, not `AdmissionApplication` (acceptable for single-row claim, but worth confirming alongside expiration). |
| 3 | Checkout creation idempotency & uncertain outcomes | **Implemented and verified** | Persisted `checkoutIdempotencyKey`, claim/lease (`acquireCheckoutCreationClaim`, `completeCheckoutCreation`, `recordCheckoutCreationFailure`), and `resolveCheckoutRecovery` are implemented ([payment.service.ts](../../../src/modules/payment/services/payment.service.ts), [checkout-recovery.ts](../../../src/modules/payment/services/checkout-recovery.ts)). Unit tests pass (`19/19` with `--conditions=react-server`) and DB-backed integration tests verify claim acquisition, concurrent double-claim rejection, `FAILED`/`UNKNOWN` transitions, and lease expiry reclaim ([payment-phase2.integration.test.ts](../../../tests/integration/payment/payment-phase2.integration.test.ts)). `SSLCommerzPaymentProvider.reconcileCheckout` queries `merchantTransIDvalidationAPI.php` by `tran_id` (unit-tested with mocked `fetch`). |
| 4 | Trusted server-side payment verification | **Implemented (unit/DB verified; live sandbox pending)** | `VerifyProviderPaymentInput` supports optional `validationId` (`val_id`) and `callbackContext`; `verifyPaymentService` and `verifyPaymentForFinalizationService` accept `providerOverride` and `verificationContext`. `SSLCommerzPaymentProvider.verifyPayment` validates via `validationserverAPI.php` (when `val_id` is present) or falls back to `merchantTransIDvalidationAPI.php` by `tran_id`, accepting only `VALID` / `VALIDATED`. Unit-tested with mocked `fetch`. |
| 5 | Amount, currency, payment identity & transaction reference validation | **Implemented and verified** | `assertVerificationMatchesPayment` in [payment.service.ts](../../../src/modules/payment/services/payment.service.ts) enforces exact `providerReference`, case-insensitive trimmed `currency`, and `Prisma.Decimal` equality for `amount` (avoiding floating-point bugs). `markPaymentAsPaid` and `finalizeAdmissionAfterPayment` persist `validationId` and `bankTranId`. Verified by DB integration tests. |
| 6 | Duplicate & out-of-order notifications | **Implemented (unit/DB verified; live sandbox IPN pending)** | Public POST route handlers implemented at `/api/payment/sslcommerz/ipn`, `/success`, `/fail`, and `/cancel` backed by [sslcommerz-notification.service.ts](../../../src/modules/payment/services/sslcommerz-notification.service.ts) and [sslcommerz-callback.utils.ts](../../../src/modules/payment/services/sslcommerz-callback.utils.ts). `src/proxy.ts` uses `clerkMiddleware()` with no global `auth.protect()`, so these routes accept unauthenticated gateway POSTs (matching `/api/webhooks/clerk`). Browser callbacks never act as proof of payment; duplicate/out-of-order IPNs are handled idempotently and never downgrade `PAID`/`REFUND_PENDING`. Fixed nested Prisma 7 `40001` serialization conflict retry detection in [admission-finalization.repository.ts](../../../src/modules/admission/repositories/admission-finalization.repository.ts). |
| 7 | Atomic & idempotent admission finalization | **Implemented and verified** | `finalizeAdmissionAfterPayment` runs in a `Serializable` transaction with `FOR UPDATE` on `AdmissionApplication`, checks idempotency for `PAYMENT_COMPLETED`, transitions payment to `PAID`, creates/reuses `User` (`GUARDIAN`), `Guardian`, creates `Student` (unique `admissionApplicationId`), links `StudentGuardian`, and sets `AdmissionApplication.status = PAYMENT_COMPLETED` ([admission-finalization.repository.ts](../../../src/modules/admission/repositories/admission-finalization.repository.ts)). Verified by DB integration test confirming no `Enrollment` is created and retries are idempotent. |
| 8 | Expired attempts & late successful payments | **Implemented and verified (backend)** | `expireOverduePaymentAttempts` lazily marks `PENDING`/`INITIATED` rows with `checkoutExpiresAt <= now` and `checkoutCreationState != 'CLAIMED'` as `EXPIRED`. Late verified payment of an `EXPIRED` attempt succeeds and finalizes admission (verified by DB integration test). `SSLCommerzPaymentProvider` sets `expiresAt` using configurable `SSLCOMMERZ_CHECKOUT_TTL_MINUTES` (default `30` min; to confirm against a live sandbox response once credentials are provided). |
| 9 | Multiple successful attempts & duplicate-charge handling | **Implemented and verified (app-level)** | Under Option A, if a second attempt is independently verified after another attempt already finalized the admission, `finalizeAdmissionAfterPayment` marks it `REFUND_PENDING`, persists `validationId`, `bankTranId`, `providerTransactionId`, `providerResponseCode`, `gatewayResponseCode`, `paidAt`, and `checkoutLastError`, does **not** re-finalize or create duplicate records, and returns `{ alreadyFinalized: true, duplicateCharge: true }`. Retries are idempotent. Verified by DB integration test. **Deferred:** optional DB partial unique index `WHERE "status" = 'PAID'` on `"applicationId"` (not added). |
| 10 | Recovery, reconciliation & manual resolution | **Implemented and verified (unit/DB; live sandbox pending)** | `checkoutCreationState` (`UNKNOWN`, `FAILED`, `CLAIMED`), `checkoutLastError`, `SSLCommerzPaymentProvider.reconcileCheckout` (by `tran_id`), admin **Payments** section inside admission details, server-side **Re-verify with SSLCOMMERZ** action, and manual refund resolution (`REFUND_PENDING` → `REFUNDED`) with audit trail are implemented and verified by unit/DB tests. |
| 11 | SSLCOMMERZ Easy Checkout (embedded popup) | **Implemented (unit/DB verified; live sandbox popup pending)** | `SSLCommerzPaymentProvider`, Zod-validated config, IPN/callback routes (Phase 4), `SSLCommerzCheckoutButton`, `POST /api/payment/sslcommerz/checkout-session`, gateway branching on [page.tsx](../../../src/app/admission/payment/%5BpaymentId%5D/page.tsx), status banners on [status/page.tsx](../../../src/app/admission/status/page.tsx), and `getApplicantAdmissionPaymentService` support (blocking `MOCK` in production) are implemented and verified by unit/DB tests. Live browser sandbox popup verification pending credentials. |
| 12 | Sandbox testing, production config, logging & deployment | **Partially implemented** | `MOCK` is blocked when `NODE_ENV === "production"`. **Gap:** no SSLCOMMERZ env vars in `.env.local` or env validation, no structured payment logging helper, no production Supabase migration verification, and no local IPN tunnel/staging decision yet. |

---

## 2. Existing Architecture & Important Decisions

### Verified Architecture to Reuse
- **Provider abstraction:** `PaymentProvider` interface and `getPaymentProvider()` factory in [payment-provider.types.ts](../../../src/modules/payment/providers/payment-provider.types.ts) and [payment-provider.factory.ts](../../../src/modules/payment/providers/payment-provider.factory.ts).
- **Checkout claim & recovery:** `acquireCheckoutCreationClaim`, `completeCheckoutCreation`, `recordCheckoutCreationFailure` in [payment.repository.ts](../../../src/modules/payment/repositories/payment.repository.ts) and `resolveCheckoutRecovery` in [checkout-recovery.ts](../../../src/modules/payment/services/checkout-recovery.ts).
- **Application locking:** `lockAdmissionApplication(tx, applicationId)` in [admission-payment-lock.repository.ts](../../../src/modules/admission/repositories/admission-payment-lock.repository.ts).
- **Admission finalization:** `finalizeAdmissionAfterPayment` in [admission-finalization.repository.ts](../../../src/modules/admission/repositories/admission-finalization.repository.ts) and `finalizeApplicantAdmissionService` in [admission-finalization.service.ts](../../../src/modules/admission/services/admission-finalization.service.ts).
- **Isolated test DB harness:** [test-database.ts](../../../tests/integration/helpers/test-database.ts), [setup.ts](../../../tests/integration/setup.ts), [admission-fixtures.ts](../../../tests/integration/helpers/admission-fixtures.ts), and `npm run test:integration`.

### Confirmed Product & Policy Decisions
1. **Gateway:** **SSLCOMMERZ** (Sandbox Easy Checkout embedded popup) is the target gateway. **Stripe is out of scope** (note: [SRS.md](../../../docs/specs/SRS.md#L120-L121) has an outdated Stripe reference that should be updated).
2. **`MOCK` provider:** Remains available for local development and automated tests; stays disabled when `NODE_ENV === "production"`.
3. **No `Enrollment` on payment:** Admission finalization creates/reuses `User` (`GUARDIAN`), `Guardian`, `Student`, and `StudentGuardian` only. `Enrollment` remains a separate administrator-managed workflow.
4. **Duplicate successful charges (Option A):**
   - Only one verified payment completes the admission.
   - If a second attempt is independently verified as successful, record the verified payment and its references, do **not** finalize the admission again, and flag the duplicate charge for administrator review and manual refund handling (e.g., via `REFUND_PENDING` / `REFUNDED`).
   - Do **not** implement the automated SSLCOMMERZ Refund API in this scope.
5. **Manual resolution over cron:** A minimal admin view and manual server-side re-verification/resolution workflow is sufficient. Do **not** add background cron reconciliation.
6. **Prisma schema changes:** Targeted, minimal migrations are acceptable only when technically necessary and **must be approved before editing `schema.prisma` or running migrations**. No speculative event/audit table unless existing columns cannot safely express required behavior.

---

## 3. Remaining Implementation Phases (Dependency Order)

```mermaid
flowchart LR
  P1["Phase 1: Local DB & Baseline Verification"] --> P2["Phase 2: Verification & Finalization Hardening"]
  P2 --> P3["Phase 3: SSLCOMMERZ Provider & Validation"]
  P3 --> P4["Phase 4: IPN & Callback Route Handlers"]
  P4 --> P5["Phase 5: Easy Checkout Popup UI & Fallback"]
  P5 --> P6["Phase 6: Admin Payment View & Manual Resolution"]
  P6 --> P7["Phase 7: Sandbox E2E, Logging & Deployment Readiness"]
```

---

### Phase 1: Local Docker Test DB Verification & Baseline Tests — **Completed (2026-12-30)**

**Objective:** Verify the local PostgreSQL test database schema matches all committed migrations and establish a green integration test baseline before modifying code.

**Environment (manually managed container — no Compose file):**
- Container: `schoolex-test-postgres` (PostgreSQL `17.12`, Docker `29.10.2`)
- Database / User: `schoolex_test` / `schoolex_test`
- Host port: `5433`
- Volume: `schoolex-test-data`

**Completed tasks & results:**
1. Verified Docker Desktop is available (`29.10.2`) and `schoolex-test-postgres` is running and mapped to `0.0.0.0:5433->5432/tcp`.
2. Checked migration status read-only with `prisma migrate status`:
   - **Important note:** [prisma7.config.ts](../../../prisma7.config.ts) reads `POSTGRES_URL_NON_POOLING` (via `dotenv.config({ path: ".env.local" })`). Both `DATABASE_URL` and `POSTGRES_URL_NON_POOLING` must be overridden to `localhost:5433/schoolex_test` when running Prisma CLI commands against the local test DB.
   - Local test DB (`localhost:5433/schoolex_test`): `15 migrations found in prisma/migrations — Database schema is up to date!`
   - Accidental read-only check before overriding `POSTGRES_URL_NON_POOLING` also observed that the configured Supabase database has 1 pending migration: `20261229230000_add_admission_payment_checkout_claim`. No writes were performed against Supabase.
3. Ran existing unit tests (`npx --no-install tsx --conditions=react-server --test src/modules/payment/providers/mock/mock-payment.provider.test.ts src/modules/payment/services/checkout-recovery.test.ts`): **6/6 passed** (2 suites, 0 failed, `98.76ms`).
4. Ran existing integration tests (`npm run test:integration` with `DATABASE_URL` set to `localhost:5433/schoolex_test`): **11/11 passed** (2 suites: `payment concurrency integration` 6/6, `basic payment repository integration` 5/5, 0 failed, `416.66ms`).
5. Updated the outdated Stripe reference in [SRS.md](../../../docs/specs/SRS.md#L120-L121) to reflect SSLCOMMERZ (doc-only change).

**Files involved:**
- Reused: [test-database.ts](../../../tests/integration/helpers/test-database.ts), [run-tests.ts](../../../tests/integration/run-tests.ts), existing payment test files.
- Updated: [SRS.md](../../../docs/specs/SRS.md#L120-L121), this plan document.
- Not changed (kept optional): `package.json` (`test:unit` script not added to keep Phase 1 diff minimal).

**Completion criteria:**
- [x] `schoolex-test-postgres` migration status matches `prisma/migrations/` (15/15 up to date).
- [x] All 6 unit tests and all 11 existing payment integration tests pass against `localhost:5433/schoolex_test`.
- [x] Outdated Stripe reference in `SRS.md` updated to SSLCOMMERZ.

**Remaining work:** Phases 2–7.

---

### Phase 2: Core Verification, Finalization & Duplicate-Charge Hardening — **Completed (2026-12-30)**

**Objective:** Close backend gaps in verification, amount/currency checking, duplicate-charge handling, and integration test coverage *before* wiring SSLCOMMERZ.

**Expected behavior:**
1. **Strict verification input & result contract:**
   - Extend `VerifyProviderPaymentInput` with optional `validationId` (`val_id`) and callback context so server-side validation works cleanly for SSLCOMMERZ.
   - Extend `VerifyProviderPaymentResult` to return verified `amount`, `currency`, `providerReference` (echoed `tran_id`), `status` (`VALID`/`VALIDATED`/etc.), `providerTransactionId`, `validationId`, `bankTranId`, and `responseCode`.
   - Enforce exact server-side matching in `payment.service.ts`:
     - `verified.providerReference === payment.providerReference`
     - `verified.currency === payment.currency`
     - Numeric/decimal equality between `verified.amount` and `payment.amount` (no floating-point equality bugs — compare parsed decimal/fixed-2 representation or `Prisma.Decimal`).
2. **Testable provider injection:**
   - Add optional `providerOverride?: PaymentProvider` parameter to `verifyPaymentService` and `verifyPaymentForFinalizationService` (matching `initiatePaymentService`).
3. **Duplicate successful payment handling (Option A):**
   - When `finalizeAdmissionAfterPayment` encounters an application that is **already** `PAYMENT_COMPLETED`:
     - If the incoming `paymentId` is the **same** payment already marked `PAID`, return `{ alreadyFinalized: true }` (idempotent retry).
     - If the incoming `paymentId` is a **different** attempt that has just been independently verified as successful (e.g., an `EXPIRED` attempt paid late after a replacement succeeded):
       - Mark that payment as `REFUND_PENDING` (or `PAID` + duplicate-charge indicator — see targeted schema note below).
       - Persist `validationId`, `bankTranId`, `providerTransactionId`, `providerResponseCode`, `paidAt`.
       - Do **not** create duplicate `User`/`Guardian`/`Student`/`StudentGuardian` records.
       - Return a distinct result (e.g., `{ duplicateCharge: true, alreadyFinalized: true }`) so callers/UI/logs surface it clearly.
4. **Targeted schema proposal (requires explicit approval before editing):**
   - **Recommended minimal option (no new table):**
     - Reuse existing `AdmissionPaymentStatus.REFUND_PENDING` for a verified duplicate charge awaiting manual refund, with `paidAt`, `validationId`, `bankTranId`, `providerTransactionId`, `gatewayResponseCode`, and `checkoutLastError` (or a small nullable note field if desired) preserving verification evidence.
     - *Optional:* add a partial unique index `WHERE "status" = 'PAID'` on `"applicationId"` so PostgreSQL itself guarantees at most one primary `PAID` payment per application while allowing a duplicate verified charge to be recorded as `REFUND_PENDING`.
     - *Trade-off:* Cleanly enforces one primary `PAID` payment in PostgreSQL without adding any new table, enum, or event log. Needs a clear admin label distinguishing `REFUND_PENDING` (duplicate verified charge needing manual refund) from an unpaid `EXPIRED` attempt.
   - Do **not** remove legacy columns (`transactionId`, `sessionKey`, `gatewayResponseCode`) in this phase unless needed — simply map SSLCOMMERZ values consistently into `providerReference` / `providerSessionId` / `providerTransactionId` / `validationId` / `bankTranId`.

**Files likely to change:**
- [payment-provider.types.ts](../../../src/modules/payment/providers/payment-provider.types.ts)
- [payment.service.ts](../../../src/modules/payment/services/payment.service.ts)
- [payment.repository.ts](../../../src/modules/payment/repositories/payment.repository.ts)
- [admission-finalization.repository.ts](../../../src/modules/admission/repositories/admission-finalization.repository.ts)
- [admission-finalization.service.ts](../../../src/modules/admission/services/admission-finalization.service.ts)
- Optional (only after approval): [schema.prisma](../../../prisma/schema.prisma) + one small migration.

**Essential tests (local Docker DB):**
- Checkout claim acquisition, concurrent double-claim rejection, lease expiry reclaim, `FAILED` and `UNKNOWN` recording.
- `verifyPaymentService` rejects mismatched amount, currency, or `providerReference`.
- `finalizeAdmissionAfterPayment` creates `User`, `Guardian`, `Student`, `StudentGuardian` atomically and does **not** create `Enrollment`.
- Repeated finalization for the same `PAID` payment is idempotent (`alreadyFinalized: true`, no duplicate records).
- Late verified payment of an `EXPIRED` attempt when admission is not yet completed succeeds and finalizes admission.
- Late verified payment of a *second* attempt after another attempt already finalized the admission records the duplicate verified charge (`REFUND_PENDING`), preserves references, and does **not** re-finalize or duplicate records.

**Completed changes (no Prisma schema/migration edits made):**
- Extended `VerifyProviderPaymentInput` (`validationId`, `callbackContext`) and `VerifyProviderPaymentResult` (`providerReference`, `amount`, `currency`, `status`) in [payment-provider.types.ts](../../../src/modules/payment/providers/payment-provider.types.ts).
- Updated [mock-payment.provider.ts](../../../src/modules/payment/providers/mock/mock-payment.provider.ts) to return echoed `providerReference`, `amount`, `currency`, and `status: "VALID"`.
- Added `assertVerificationMatchesPayment` (`Prisma.Decimal` amount equality, case-insensitive trimmed `currency`, exact `providerReference`) plus optional `providerOverride` and `verificationContext` parameters to `verifyPaymentService` and `verifyPaymentForFinalizationService` in [payment.service.ts](../../../src/modules/payment/services/payment.service.ts).
- Extended `findPaymentForVerification` and `markPaymentAsPaid` in [payment.repository.ts](../../../src/modules/payment/repositories/payment.repository.ts) to select and persist `validationId` and `bankTranId`.
- Implemented Option A duplicate-charge handling in [admission-finalization.repository.ts](../../../src/modules/admission/repositories/admission-finalization.repository.ts): records a second independently verified payment on an already `PAYMENT_COMPLETED` application as `REFUND_PENDING` with gateway references, `paidAt`, and `checkoutLastError`, without re-finalizing or duplicating records, returning `{ alreadyFinalized: true, duplicateCharge: true }`. Retries on both `PAID` and `REFUND_PENDING` are idempotent.
- Passed optional `providerOverride` and `verificationContext` through [admission-finalization.service.ts](../../../src/modules/admission/services/admission-finalization.service.ts).
- Added [payment-phase2.integration.test.ts](../../../tests/integration/payment/payment-phase2.integration.test.ts) covering all 5 Phase 2 integration scenarios.

**Test results (2026-12-30):**
- Unit tests (`mock-payment.provider.test.ts`, `checkout-recovery.test.ts`): **6/6 passed** (2 suites, `213.91ms`).
- Local PostgreSQL integration tests (`npm run test:integration` against `localhost:5433/schoolex_test`): **16/16 passed** (3 suites: `payment concurrency integration` 6/6, `payment phase 2 verification and finalization integration` 5/5, `basic payment repository integration` 5/5, `631.30ms`).
- TypeScript check (`npx --no-install tsc --noEmit`): **passed** (0 errors).
- ESLint on modified/new Phase 2 files: **passed** (0 errors/warnings).

**Completion criteria:**
- [x] All new and existing unit/integration tests pass on `schoolex-test-postgres`.
- [ ] Optional DB partial unique index `WHERE "status" = 'PAID'` on `"applicationId"` deferred pending explicit user approval (app-level `FOR UPDATE` + `Serializable` locking already active).

**Remaining work:** Phases 3–7.

---

### Phase 3: SSLCOMMERZ Provider Implementation — **Completed (2026-12-30; live sandbox call pending credentials)**

**Objective:** Implement `SSLCommerzPaymentProvider` against the current official SSLCOMMERZ Session API v4, Order Validation API, and Transaction Query API.

**Official SSLCOMMERZ endpoints (verify against merchant docs during implementation):**
- **Session API (v4):**
  - Sandbox: `https://sandbox.sslcommerz.com/gwprocess/v4/api.php`
  - Live: `https://securepay.sslcommerz.com/gwprocess/v4/api.php`
- **Order Validation API (by `val_id`):**
  - Sandbox: `https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php`
  - Live: `https://securepay.sslcommerz.com/validator/api/validationserverAPI.php`
- **Transaction Query API (by `tran_id`):**
  - Sandbox: `https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php`
  - Live: `https://securepay.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php`
- **Easy Checkout Embed Script:**
  - Sandbox: `https://sandbox.sslcommerz.com/embed.min.js`
  - Live: `https://seamless-epay.sslcommerz.com/embed.min.js`

**Design details:**
1. **New provider module:** `src/modules/payment/providers/sslcommerz/`
   - `sslcommerz.config.ts` — Zod-validated env config (`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_ENV`: `"sandbox" | "live"`, optional `SSLCOMMERZ_CHECKOUT_TTL_MINUTES`).
   - `sslcommerz.provider.ts` — implements `PaymentProvider`:
     - `name: "SSLCOMMERZ"`
     - `checkoutCreationCapabilities`:
       - `createIsIdempotent: false` (SSLCOMMERZ sessions are not idempotent retries — never blindly re-create on ambiguous failure)
       - `reconciliation: "provider_transaction_id"` (can query `merchantTransIDvalidationAPI.php` using `tran_id`)
       - `safeToCreateAfterDefiniteNotFound: false` (keep conservative recovery until sandbox behavior is verified)
     - `createPayment(input)`:
       - Generates a deterministic, unique `tran_id` (e.g., derived from `paymentId` or `checkoutIdempotencyKey`, within SSLCOMMERZ's length limit — verify exact limit in docs).
       - Sends server-to-server `POST` (form-encoded per SSLCOMMERZ API) with `store_id`, `store_passwd`, `total_amount`, `currency`, `tran_id`, `success_url`, `fail_url`, `cancel_url`, `ipn_url`, customer fields, and product metadata.
       - Never runs inside a DB transaction; uses a sensible request timeout (`AbortSignal.timeout`).
       - Classifies definite rejections (`FAILED`) vs. timeouts/5xx/network errors (`AMBIGUOUS` -> `UNKNOWN`).
       - Returns `providerReference: tran_id`, `sessionId: sessionkey`, `checkoutUrl: GatewayPageURL`, and `expiresAt`.
     - `verifyPayment(input)`:
       - Uses `validationserverAPI.php` when `val_id` is available; falls back to `merchantTransIDvalidationAPI.php` by `tran_id` when re-verifying without a `val_id` (e.g., admin manual re-verify or missing IPN).
       - Treats payment as verified **only** when SSLCOMMERZ returns `status === "VALID"` or `"VALIDATED"`, and passes back `amount`, `currency`, `tran_id`, `val_id`, `bank_tran_id`, and `status`/`responseCode`.
     - `reconcileCheckout(input)`:
       - Queries `merchantTransIDvalidationAPI.php` by `tran_id` when recovering `UNKNOWN` claims.
2. **Checkout expiry (`checkoutExpiresAt`):**
   - Standard SSLCOMMERZ Session API v4 responses do **not** document a guaranteed explicit `expires_at` timestamp (verify against an actual sandbox response during Phase 3).
   - **Recommended fallback if no provider expiry is returned:** add a configurable `SSLCOMMERZ_CHECKOUT_TTL_MINUTES` env var (default **30 minutes**).
     - *Trade-offs:* Too short (e.g., 5–10 min) prematurely expires applicants paying via slow bank/MFS OTP flows, increasing late-payment edge cases. Too long (e.g., 24h) blocks an applicant from retrying cleanly after an abandoned/failed popup. 30 minutes balances user experience and retry hygiene; any late payment after expiry is still safely handled by verification + Option A duplicate-charge protection.
3. **Factory registration:**
   - Enable `case "SSLCOMMERZ":` in [payment-provider.factory.ts](../../../src/modules/payment/providers/payment-provider.factory.ts).
4. **Update `CreateProviderPaymentInput`:**
   - Add `ipnUrl?: string` (or construct from `NEXT_PUBLIC_APP_URL` inside `initiateApplicantAdmissionPaymentService` so SSLCOMMERZ always receives `ipn_url`).

**Essential tests:**
- Unit tests with mocked `fetch` covering:
  - Session creation success, explicit rejection (`FAILED`), timeout/network error (`AMBIGUOUS`).
  - Order validation success (`VALID`/`VALIDATED`), non-valid status (`FAILED`/`CANCELLED`), mismatched amount/currency/tran_id.
  - Transaction query (`merchantTransIDvalidationAPI.php`) returning found vs. not found vs. error.

**Completed changes (no Prisma schema/migration edits made; optional Phase 2 partial unique index deferred):**
- Created [sslcommerz.config.ts](../../../src/modules/payment/providers/sslcommerz/sslcommerz.config.ts) with Zod-validated env config (`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_ENV`, optional `SSLCOMMERZ_CHECKOUT_TTL_MINUTES` defaulting to `30`) and official sandbox/live endpoint mapping.
- Created [sslcommerz.provider.ts](../../../src/modules/payment/providers/sslcommerz/sslcommerz.provider.ts) implementing `SSLCommerzPaymentProvider`:
  - `createIsIdempotent: false`, `reconciliation: "provider_transaction_id"`, `safeToCreateAfterDefiniteNotFound: false`.
  - Deterministic `buildSSLCommerzTranId` (`SC-<24 hex chars>`, 27 chars total, safely within SSLCOMMERZ's 30-char v4 limit).
  - `createPayment`: form-encoded server-to-server POST to `gwprocess/v4/api.php` with `AbortSignal.timeout(15_000)`, classifying explicit rejections/4xx as `rejected` (`FAILED`) and timeouts/network/5xx/invalid JSON/missing `GatewayPageURL` as `ProviderCheckoutError("AMBIGUOUS")` (`UNKNOWN`). Sets `expiresAt` from `SSLCOMMERZ_CHECKOUT_TTL_MINUTES` (default `30` min).
  - `verifyPayment`: uses `validationserverAPI.php` when `validationId` (`val_id`) is provided, falling back to `merchantTransIDvalidationAPI.php` by `tran_id`; accepts only `VALID` or `VALIDATED`.
  - `reconcileCheckout`: queries `merchantTransIDvalidationAPI.php` by `tran_id`.
- Registered `case "SSLCOMMERZ":` in [payment-provider.factory.ts](../../../src/modules/payment/providers/payment-provider.factory.ts).
- Added optional `ipnUrl?: string` to `CreateProviderPaymentInput` in [payment-provider.types.ts](../../../src/modules/payment/providers/payment-provider.types.ts) and forwarded it through [payment.service.ts](../../../src/modules/payment/services/payment.service.ts) and [admission.service.ts](../../../src/modules/admission/services/admission.service.ts) (`/api/payment/sslcommerz/ipn`).
- Added unit tests with mocked `fetch` in [sslcommerz.provider.test.ts](../../../src/modules/payment/providers/sslcommerz/sslcommerz.provider.test.ts).

**Test results (2026-12-30):**
- Unit tests (`mock-payment.provider.test.ts`, `checkout-recovery.test.ts`, `sslcommerz.provider.test.ts`): **19/19 passed** (4 suites, 0 failed, `222.41ms`).
- Local PostgreSQL integration tests (`npm run test:integration` against `localhost:5433/schoolex_test`): **16/16 passed** (3 suites: `payment concurrency integration` 6/6, `payment phase 2 verification and finalization integration` 5/5, `basic payment repository integration` 5/5, `654.93ms`).
- TypeScript check (`npx --no-install tsc --noEmit`): **passed** (0 errors).
- ESLint on all modified/created Phase 3 files: **passed** (0 errors, 0 warnings).

**Completion criteria:**
- [x] Unit tests pass without network access.
- [ ] One manual sandbox call confirms actual SSLCOMMERZ session response shape (including whether any expiry field is returned) — **pending:** `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and `SSLCOMMERZ_ENV` are not yet present in `.env.local`.

**Remaining work:** Manual sandbox session verification once credentials are added, plus Phases 4–7.

---

### Phase 4: SSLCOMMERZ IPN & Callback Route Handlers — **Completed (2026-12-30; live sandbox IPN pending credentials & tunnel)**

**Objective:** Add secure server-side endpoints for SSLCOMMERZ IPN and browser return callbacks without trusting client-supplied statuses.

**Routes added:**
1. **`POST /api/payment/sslcommerz/ipn`** (authoritative server-to-server notification):
   - Public route (`src/proxy.ts` uses `clerkMiddleware()` without `auth.protect()`, matching `/api/webhooks/clerk`).
   - Parses `application/x-www-form-urlencoded` body via `request.formData()` and Zod validation (`parseSSLCommerzFormData`).
   - Looks up `AdmissionPayment` by `providerReference = tran_id` (`findPaymentByProviderReference`).
   - Returns `200` without leaking internals if the payment record is missing.
   - Fast-paths already `PAID` (with `PAYMENT_COMPLETED` application) / `REFUND_PENDING` / terminal rows with `200` idempotently.
   - Always verifies server-side via `verifyPaymentForFinalizationService` (never trusts incoming `status` alone).
   - Runs atomic `finalizeAdmissionAfterPayment` on verification success.
   - Conservatively marks `PENDING`/`INITIATED` rows `FAILED`/`CANCELLED` (`recordNonFinalPaymentStatus`) **only** when incoming status is `FAILED`/`CANCELLED` and server-side validation fails with `PAYMENT_VERIFICATION_FAILED`; returns `502` on transient provider errors so SSLCOMMERZ retries.
   - Rejects forged `status=VALID` payloads with `400` without mutating the payment.
2. **Return callback routes** (SSLCOMMERZ sends POST to `success_url`, `fail_url`, `cancel_url`):
   - `POST /api/payment/sslcommerz/success` — attempts server-side verification & idempotent finalization (safe concurrently with IPN), then `303 See Other` redirects to `/admission/status?payment=success`.
   - `POST /api/payment/sslcommerz/fail` — does not trust browser callback; `303 See Other` redirects to `/admission/status?payment=failed`.
   - `POST /api/payment/sslcommerz/cancel` — does not trust browser callback; `303 See Other` redirects to `/admission/status?payment=cancelled`.

**Completed changes (no Prisma schema/migration edits made):**
- Added `findPaymentByProviderReference` and `recordNonFinalPaymentStatus` in [payment.repository.ts](../../../src/modules/payment/repositories/payment.repository.ts).
- Created [sslcommerz-callback.utils.ts](../../../src/modules/payment/services/sslcommerz-callback.utils.ts) (pure Zod form parser and safe `303` redirect URL builder).
- Created [sslcommerz-notification.service.ts](../../../src/modules/payment/services/sslcommerz-notification.service.ts) (`handleSSLCommerzIpnService`, `handleSSLCommerzSuccessCallbackService`).
- Created route handlers:
  - [src/app/api/payment/sslcommerz/ipn/route.ts](../../../src/app/api/payment/sslcommerz/ipn/route.ts)
  - [src/app/api/payment/sslcommerz/success/route.ts](../../../src/app/api/payment/sslcommerz/success/route.ts)
  - [src/app/api/payment/sslcommerz/fail/route.ts](../../../src/app/api/payment/sslcommerz/fail/route.ts)
  - [src/app/api/payment/sslcommerz/cancel/route.ts](../../../src/app/api/payment/sslcommerz/cancel/route.ts)
- Updated `successUrl`, `cancelUrl`, and `failureUrl` in [admission.service.ts](../../../src/modules/admission/services/admission.service.ts) to point to `/api/payment/sslcommerz/{success,cancel,fail}`.
- Fixed serialization conflict retry detection in [admission-finalization.repository.ts](../../../src/modules/admission/repositories/admission-finalization.repository.ts) to recognize nested Prisma 7 `@prisma/adapter-pg` `40001` errors (`meta.driverAdapterError.cause.originalCode`), caught by the concurrent `success` + `ipn` integration test.
- Added [sslcommerz-notification.service.test.ts](../../../src/modules/payment/services/sslcommerz-notification.service.test.ts) (unit) and [payment-phase4.integration.test.ts](../../../tests/integration/payment/payment-phase4.integration.test.ts) (local PostgreSQL integration).

**Test results (2026-12-30):**
- Unit tests (`mock-payment.provider.test.ts`, `checkout-recovery.test.ts`, `sslcommerz.provider.test.ts`, `sslcommerz-notification.service.test.ts`): **23/23 passed** (6 suites, 0 failed, `263.12ms`).
- Local PostgreSQL integration tests (`npm run test:integration` against `localhost:5433/schoolex_test`): **21/21 passed** (4 suites: `payment concurrency integration` 6/6, `payment phase 2 verification and finalization integration` 5/5, `payment phase 4 sslcommerz ipn and callback integration` 5/5, `basic payment repository integration` 5/5, `918.77ms`).
- TypeScript check (`npx --no-install tsc --noEmit`): **passed** (0 errors).
- ESLint on all modified/created Phase 4 files: **passed** (0 errors, 0 warnings).

**Completion criteria:**
- [x] Route handlers and notification services verified with unit and local PostgreSQL integration tests.
- [ ] Live SSLCOMMERZ sandbox IPN delivery verification — **pending:** requires SSLCOMMERZ sandbox credentials and a public tunnel/staging URL.

**Remaining work:** Live sandbox session/IPN verification once credentials and tunnel/staging URL are configured, plus Phases 5–7.

---

### Phase 5: Easy Checkout Embedded Popup UI & Safe Fallback — **Completed (2026-12-30; live sandbox popup pending credentials)**

**Objective:** Allow applicants to pay via SSLCOMMERZ Easy Checkout embedded popup on `/admission/payment/[paymentId]` with a safe fallback when the popup is blocked or closed.

**Completed changes (no Prisma schema/migration edits made):**
1. Created [sslcommerz-checkout.utils.ts](../../../src/modules/payment/services/sslcommerz-checkout.utils.ts) with pure helpers:
   - `isSafeSSLCommerzCheckoutUrl`: allows only `https:` URLs on `sslcommerz.com` or `*.sslcommerz.com`.
   - `getSSLCommerzCheckoutViewState`: maps payment state to `ready`, `awaiting_finalization`, `expired`, `unknown`, `failed`, `claimed`, or `unavailable`.
   - `getPaymentStatusBanner`: generates status banners for `/admission/status?payment=success|failed|cancelled`, explicitly reminding users that final confirmation depends on server-side verification rather than the redirect query param.
2. Extended `findApplicantAdmissionPayment` in [admission.repository.ts](../../../src/modules/admission/repositories/admission.repository.ts) to select `providerReference`, `providerSessionId`, `checkoutUrl`, `checkoutCreationState`, `checkoutExpiresAt`, `checkoutLastError`, and `paidAt`.
3. Updated `getApplicantAdmissionPaymentService` in [admission.service.ts](../../../src/modules/admission/services/admission.service.ts) to allow `SSLCOMMERZ` in addition to `MOCK`, while blocking `MOCK` when `NODE_ENV === "production"`.
4. Created authenticated `POST /api/payment/sslcommerz/checkout-session` ([route.ts](../../../src/app/api/payment/sslcommerz/checkout-session/route.ts)) for Easy Checkout `embed.min.js`: returns `{ status: "success", data: checkoutUrl, logo: "" }` only for the authenticated applicant's active, unexpired, safe `SSLCOMMERZ` session, and **never** creates a new `AdmissionPayment` row.
5. Created [sslcommerz-checkout-button.tsx](../../../src/modules/admission/components/applicant/sslcommerz-checkout-button.tsx): mounts `#sslczPayBtn`, loads `embed.min.js` for the configured environment, tracks load errors, reuses the existing active payment attempt on close/reopen, and always provides a validated direct fallback link (`Open payment page directly`).
6. Updated [src/app/admission/payment/[paymentId]/page.tsx](../../../src/app/admission/payment/%5BpaymentId%5D/page.tsx) to branch cleanly on `payment.gateway` (`MOCK` vs. `SSLCOMMERZ`), pass server-resolved `embedScriptUrl` without leaking credentials, and render clear messages for `expired`, `unknown`, `claimed`, `failed`, `awaiting_finalization`, and `unavailable` states.
7. Updated [src/app/admission/status/page.tsx](../../../src/app/admission/status/page.tsx) to read async `searchParams` and display payment banners derived from `getPaymentStatusBanner`.
8. Added unit tests in [sslcommerz-checkout.utils.test.ts](../../../src/modules/payment/services/sslcommerz-checkout.utils.test.ts) and local PostgreSQL integration tests in [payment-phase5.integration.test.ts](../../../tests/integration/payment/payment-phase5.integration.test.ts).

**Test results (2026-12-30):**
- Unit tests (`mock-payment.provider.test.ts`, `checkout-recovery.test.ts`, `sslcommerz.provider.test.ts`, `sslcommerz-notification.service.test.ts`, `sslcommerz-checkout.utils.test.ts`): **33/33 passed** (10 suites, 0 failed, `318.18ms`).
- Local PostgreSQL integration tests (`npm run test:integration` against `localhost:5433/schoolex_test` after starting exited `schoolex-test-postgres`): **23/23 passed** (5 suites: `payment concurrency integration` 6/6, `payment phase 2` 5/5, `payment phase 4` 5/5, `payment phase 5` 2/2, `basic payment repository` 5/5, `930.04ms`).
- TypeScript check (`npx --no-install tsc --noEmit`): **passed** (0 errors).
- ESLint on all modified/created Phase 5 files: **passed** (0 errors; 2 pre-existing unused-var warnings in `admission.repository.ts`).

**Completion criteria:**
- [x] Popup UI, fallback link, status banners, and reuse endpoint implemented and verified by unit/DB tests.
- [ ] Live browser sandbox Easy Checkout popup verification — **pending:** requires SSLCOMMERZ sandbox credentials in `.env.local` and tunnel/staging URL for IPN delivery.

**Remaining work:** Live sandbox session/IPN/popup verification once credentials and tunnel/staging URL are configured, plus Phases 6–7.

---

### Phase 6: Minimal Admin Payment View & Manual Resolution — **Completed (2026-12-31; live sandbox pending credentials)**

**Objective:** Give administrators simple visibility and safe manual recovery tools proportional to a single school (<500 users).

**Completed changes (no Prisma schema/migration edits made):**
1. Added Zod validation schemas in [admin-payment.schema.ts](../../../src/modules/payment/schemas/admin-payment.schema.ts) (`adminReverifyPaymentSchema`, `adminResolveRefundSchema`).
2. Added pure helpers in [admin-payment.utils.ts](../../../src/modules/payment/services/admin-payment.utils.ts) (`getAdminPaymentAttentionState`, `formatRefundAuditNote`).
3. Extended [payment.repository.ts](../../../src/modules/payment/repositories/payment.repository.ts) with `findPaymentForAdminAction` and transactional row-locked `markPaymentAsRefunded` (`REFUND_PENDING` → `REFUNDED`, preserving `checkoutLastError` with appended audit info and rejecting excess amounts or invalid statuses).
4. Added [admin-payment.service.ts](../../../src/modules/payment/services/admin-payment.service.ts) (`reverifyAdminAdmissionPaymentService` reusing `verifyPaymentForFinalizationService` + `finalizeAdmissionAfterPayment`, and `resolveAdminManualRefundService`).
5. Added admin-authorized Server Actions in [admin-payment.actions.ts](../../../src/modules/payment/actions/admin-payment.actions.ts) (`reverifyAdmissionPaymentAction`, `resolveManualRefundAction`) guarded by `requireAdmin()`.
6. Extended `getAdminAdmissionById` in [admin-admission.repository.ts](../../../src/modules/admission/repositories/admin-admission.repository.ts) to select `payments` (ordered newest first).
7. Created [admin-payment-actions.tsx](../../../src/modules/admission/components/admin/admin-payment-actions.tsx) (`Re-verify with SSLCOMMERZ` and `Record Manual Refund` dialog) and updated [admin-admission-details.tsx](../../../src/modules/admission/components/admin/admin-admission-details.tsx) with a **Payments** section displaying status/attention badges (`UNKNOWN`, `EXPIRED`, `REFUND_PENDING`, `PAID` not yet finalized), gateway, amount/currency, timestamps, references, refund details, and notes/audit trail.
8. Added unit tests in [admin-payment.utils.test.ts](../../../src/modules/payment/services/admin-payment.utils.test.ts) and local PostgreSQL integration tests in [payment-phase6.integration.test.ts](../../../tests/integration/payment/payment-phase6.integration.test.ts).

**Test results (2026-12-31):**
- Unit tests (`mock-payment.provider.test.ts`, `checkout-recovery.test.ts`, `sslcommerz.provider.test.ts`, `sslcommerz-notification.service.test.ts`, `sslcommerz-checkout.utils.test.ts`, `admin-payment.utils.test.ts`): **41/41 passed** (13 suites, 0 failed, `258.42ms`).
- Local PostgreSQL integration tests (`npm run test:integration` against `localhost:5433/schoolex_test`): **26/26 passed** (6 suites: `payment concurrency integration` 6/6, `payment phase 2` 5/5, `payment phase 4` 5/5, `payment phase 5` 2/2, `payment phase 6` 3/3, `basic payment repository` 5/5, `1111.18ms`).
- TypeScript check (`npx --no-install tsc --noEmit`): **passed** (0 errors).
- ESLint on all modified/created Phase 6 files: **passed** (0 errors; 1 pre-existing unused-var warning on `studentName` in `admin-admission-details.tsx`; fixed React 19 `react-hooks/set-state-in-effect` in `admin-payment-actions.tsx` by handling toast/dialog close inside the `useActionState` action wrapper).

**Optional deferred enhancement:**
- List-page filter/highlight badge on [src/app/(dashboard)/management/admission/page.tsx](../../../src/app/(dashboard)/management/admission/page.tsx) was left untouched to keep Phase 6 minimal.

**Completion criteria:**
- [x] Admin can view all payment attempts, statuses, references, and audit notes inside admission details.
- [x] Admin can trigger server-side re-verification and record manual refund resolution (`REFUND_PENDING` → `REFUNDED`).
- [x] Server Actions enforce `requireAdmin()` and validate all inputs with Zod and service/repository guards.
- [x] Unit and DB-backed integration tests pass.
- [ ] Live SSLCOMMERZ sandbox verification — **pending:** requires SSLCOMMERZ sandbox credentials and tunnel/staging URL.

**Remaining work:** Live sandbox session/IPN/popup/re-verify verification once credentials and tunnel/staging URL are configured, plus Phase 7.

---

### Phase 7: Sandbox E2E Testing, Logging & Deployment Readiness

**Objective:** Validate the complete flow end to end in SSLCOMMERZ Sandbox and prepare clean production configuration.

**Tasks:**
1. **Structured logging (no secrets/card data):**
   - Log payment lifecycle transitions (`paymentId`, `applicationId`, `gateway`, `tran_id`, `val_id`, previous/new status, outcome) for: checkout creation, `UNKNOWN`/recovery, IPN receipt, verification failure/mismatch, duplicate charge (`REFUND_PENDING`), and admission finalization.
   - Never log `store_passwd`, full raw sensitive headers, or personal secrets.
2. **Environment & deployment checklist:**
   - Configure env vars (see Section 4 below) in hosting environment.
   - Ensure `PAYMENT_PROVIDER=SSLCOMMERZ` in production (never `MOCK`).
   - Verify **production Supabase migrations** have all committed migrations applied (especially `20261228202800`, `20261228205553`, `20261229230000`, and any approved Phase 2 migration) before deploying.
   - Confirm merchant live credentials, callback/IPN URLs, and domain whitelisting in the SSLCOMMERZ merchant portal before switching `SSLCOMMERZ_ENV` from `sandbox` to `live`.
3. **End-to-end sandbox scenarios:**
   - Successful Easy Checkout popup payment → IPN verifies → admission finalized (`User`, `Guardian`, `Student`, `StudentGuardian`, no `Enrollment`).
   - Popup closed / blocked → resumed via `GatewayPageURL` fallback → single active payment reused.
   - Failed and cancelled payments → safe retry allowed after failure/expiry.
   - Duplicate IPN delivery → idempotent `200 OK`, no duplicate records.
   - Late payment of an `EXPIRED` attempt (when unpaid) → verifies & finalizes.
   - Duplicate verified charge (when already `PAYMENT_COMPLETED`) → recorded as `REFUND_PENDING`, admin resolves manually to `REFUNDED`.

**Completion criteria:**
- All sandbox E2E scenarios verified and documented.
- Production deployment prerequisite checklist completed.

---

## 4. External Prerequisites & Required Configuration

### Environment Variables to Add
| Variable | Environment | Purpose |
|---|---|---|
| `PAYMENT_PROVIDER` | Already exists | `"MOCK"` (dev/test only) or `"SSLCOMMERZ"` |
| `NEXT_PUBLIC_APP_URL` | Already exists | Base URL for `success_url`, `fail_url`, `cancel_url`, `ipn_url` |
| `SSLCOMMERZ_STORE_ID` | New (Sandbox & Live) | SSLCOMMERZ merchant store ID (server-only) |
| `SSLCOMMERZ_STORE_PASSWORD` | New (Sandbox & Live) | SSLCOMMERZ merchant store password (server-only) |
| `SSLCOMMERZ_ENV` | New | `"sandbox"` or `"live"` |
| `SSLCOMMERZ_CHECKOUT_TTL_MINUTES` | New (optional fallback) | Default session expiry window if provider does not return one (recommended: `30`) |

### Deployment Prerequisites
- **Production Supabase migration verification:** Read-only check on 2026-12-30 (before overriding `POSTGRES_URL_NON_POOLING`) showed `20261229230000_add_admission_payment_checkout_claim` is **not yet applied** on the configured Supabase database. Apply pending migrations to Supabase separately as a deployment prerequisite before deploying code that depends on them.
- **SSLCOMMERZ merchant portal:** Verify sandbox store credentials, enable IPN, and register callback domains/URLs.

---

## 5. Risks, Open Decisions & Operational Considerations

| Item | Type | Impact / Mitigation |
|---|---|---|
| **Local IPN delivery mechanism** | Open operational decision | SSLCOMMERZ cannot reach `localhost:3000`. Before Phase 4 live sandbox testing, choose either a tunnel (e.g., Cloudflare Tunnel / ngrok) or a staging/preview deployment URL. |
| **SSLCOMMERZ session expiry response** | To verify in Phase 3 | Confirm from an actual sandbox Session API v4 response whether an expiry timestamp is returned; if not, use `SSLCOMMERZ_CHECKOUT_TTL_MINUTES` (recommended default `30` minutes). |
| **Production Supabase migration state** | Deployment prerequisite | Read-only check observed `20261229230000_add_admission_payment_checkout_claim` is not yet applied on Supabase. Must be applied before deploying code relying on those columns/constraints. |
| **Schema approval for `ONE_PAID` partial unique index** | Requires approval before Phase 2 migration | Without a DB partial unique index `WHERE "status" = 'PAID'`, uniqueness of the primary `PAID` payment relies solely on app-level `FOR UPDATE` locking. |
| **Outdated Stripe mention in `SRS.md`** | Resolved (Phase 1) | Updated [SRS.md](../../../docs/specs/SRS.md#L120-L121) to reflect SSLCOMMERZ. |
| **Popup blocked / mobile in-app browsers** | UX risk | Mitigated by always rendering a `GatewayPageURL` fallback link/button. |
| **SSLCOMMERZ non-idempotent session creation** | Integration risk | Mitigated by existing claim/lease mechanism (`checkoutCreationState`) and conservative `UNKNOWN` handling (manual re-verify rather than blind re-create). |
| **Manual refund workflow** | Operational risk | Acceptable for <500 users; duplicate verified charges are flagged `REFUND_PENDING` in admin view so none go unnoticed. |
