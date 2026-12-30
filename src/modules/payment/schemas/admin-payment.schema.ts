import { z } from "zod";

const decimalAmountPattern = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

export const adminReverifyPaymentSchema = z.object({
  applicationId: z.string().uuid("Invalid application ID."),
  paymentId: z.string().uuid("Invalid payment ID."),
});

export const adminResolveRefundSchema = z.object({
  applicationId: z.string().uuid("Invalid application ID."),
  paymentId: z.string().uuid("Invalid payment ID."),
  refundReference: z
    .string()
    .trim()
    .min(1, "Refund reference is required.")
    .max(100, "Refund reference must be 100 characters or fewer."),
  refundAmount: z
    .string()
    .trim()
    .regex(
      decimalAmountPattern,
      "Enter a valid amount with up to 2 decimal places.",
    )
    .refine((value) => Number(value) > 0, {
      message: "Refund amount must be greater than zero.",
    }),
  auditNote: z
    .string()
    .trim()
    .max(500, "Audit note must be 500 characters or fewer.")
    .optional(),
});

export type AdminReverifyPaymentInput = z.infer<
  typeof adminReverifyPaymentSchema
>;
export type AdminResolveRefundInput = z.infer<typeof adminResolveRefundSchema>;
