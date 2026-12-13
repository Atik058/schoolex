
import { z } from "zod";

export const admissionReviewSchema = z
  .object({
    applicationId: z.uuid("Invalid admission application ID."),

    decision: z.enum(["APPROVE", "REJECT"], {
      error: "Please select a valid review decision.",
    }),

    rejectionReason: z
      .string()
      .trim()
      .max(1000, "Rejection reason cannot exceed 1000 characters.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECT" && !data.rejectionReason) {
      ctx.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "Rejection reason is required.",
      });
    }
  });

export type AdmissionReviewInput = z.infer<
  typeof admissionReviewSchema
>;
