CREATE TYPE "ExaminationStatus" AS ENUM ('DRAFT', 'OPEN', 'COMPLETED');

CREATE TYPE "StudentMarkOutcome" AS ENUM ('PERCENTAGE', 'ABSENT', 'EXEMPT');

ALTER TABLE "Examination"
ADD COLUMN "status" "ExaminationStatus" NOT NULL DEFAULT 'DRAFT';

ALTER TABLE "ExaminationSubject"
DROP COLUMN "maxMarks",
DROP COLUMN "passMarks";

ALTER TABLE "StudentMark"
RENAME COLUMN "obtainedMarks" TO "percentage";

ALTER TABLE "StudentMark"
ALTER COLUMN "percentage" DROP NOT NULL,
ALTER COLUMN "percentage" TYPE DECIMAL(5, 2),
ADD COLUMN "outcome" "StudentMarkOutcome" NOT NULL;

ALTER TABLE "StudentMark"
ADD CONSTRAINT "StudentMark_percentage_outcome_check"
CHECK (
  ("outcome" = 'PERCENTAGE' AND "percentage" IS NOT NULL AND "percentage" >= 0 AND "percentage" <= 100)
  OR ("outcome" IN ('ABSENT', 'EXEMPT') AND "percentage" IS NULL)
);
