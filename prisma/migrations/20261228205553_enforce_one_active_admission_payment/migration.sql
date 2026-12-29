CREATE UNIQUE INDEX "AdmissionPayment_one_active_per_application_key"
ON "AdmissionPayment" ("applicationId")
WHERE "status" IN ('PENDING', 'INITIATED');
