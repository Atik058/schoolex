CREATE TYPE "CheckoutCreationState" AS ENUM (
    'IDLE',
    'CLAIMED',
    'CREATED',
    'FAILED',
    'UNKNOWN'
);

ALTER TABLE "AdmissionPayment"
ADD COLUMN "checkoutCreationState" "CheckoutCreationState",
ADD COLUMN "checkoutIdempotencyKey" UUID,
ADD COLUMN "checkoutClaimToken" UUID,
ADD COLUMN "checkoutClaimedAt" TIMESTAMP(3),
ADD COLUMN "checkoutClaimExpiresAt" TIMESTAMP(3),
ADD COLUMN "checkoutLastError" TEXT;

-- Preserve a stable key for every historical payment attempt.
UPDATE "AdmissionPayment"
SET "checkoutIdempotencyKey" =
    gen_random_uuid();

-- Existing rows with provider details are established as created. Rows without
-- provider details are conservatively treated as unknown because an earlier
-- provider call may have succeeded before the response was persisted. UNKNOWN
-- records require provider reconciliation or manual recovery and must not be
-- treated as permission to create another provider checkout.
UPDATE "AdmissionPayment"
SET "checkoutCreationState" =
    (
        CASE
            WHEN "providerReference" IS NOT NULL THEN 'CREATED'
            ELSE 'UNKNOWN'
        END
    )::"CheckoutCreationState";

ALTER TABLE "AdmissionPayment"
ALTER COLUMN "checkoutCreationState" SET DEFAULT 'IDLE',
ALTER COLUMN "checkoutCreationState" SET NOT NULL,
ALTER COLUMN "checkoutIdempotencyKey" SET DEFAULT gen_random_uuid(),
ALTER COLUMN "checkoutIdempotencyKey" SET NOT NULL;

CREATE UNIQUE INDEX "AdmissionPayment_checkoutIdempotencyKey_key"
ON "AdmissionPayment"("checkoutIdempotencyKey");

CREATE INDEX "AdmissionPayment_checkoutCreationState_checkoutClaimExpiresAt_idx"
ON "AdmissionPayment"("checkoutCreationState", "checkoutClaimExpiresAt");

ALTER TABLE "AdmissionPayment"
ADD CONSTRAINT "AdmissionPayment_checkoutClaimConsistency_check"
CHECK (
    (
        "checkoutCreationState" = 'CLAIMED'
        AND "checkoutClaimToken" IS NOT NULL
        AND "checkoutClaimedAt" IS NOT NULL
        AND "checkoutClaimExpiresAt" IS NOT NULL
    )
    OR (
        "checkoutCreationState" <> 'CLAIMED'
        AND "checkoutClaimToken" IS NULL
        AND "checkoutClaimedAt" IS NULL
        AND "checkoutClaimExpiresAt" IS NULL
    )
);
