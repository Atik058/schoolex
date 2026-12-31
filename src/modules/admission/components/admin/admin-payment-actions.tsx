"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";

import {
  reverifyAdmissionPaymentAction,
  resolveManualRefundAction,
  type AdminPaymentActionState,
} from "@/src/modules/payment/actions/admin-payment.actions";

const initialState: AdminPaymentActionState = {
  success: false,
  message: "",
};

type AdminPaymentActionsProps = {
  applicationId: string;
  paymentId: string;
  currency: string;
  defaultRefundAmount: string;
  canReverify: boolean;
  canResolveRefund: boolean;
};

function ReverifySubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary transition hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <RefreshCw size={14} />
      )}
      {pending ? "Re-verifying..." : "Re-verify with SSLCOMMERZ"}
    </button>
  );
}

function RefundSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-lg bg-success px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <CheckCircle2 size={14} />
      )}
      {pending ? "Saving..." : "Confirm Refunded"}
    </button>
  );
}

export default function AdminPaymentActions({
  applicationId,
  paymentId,
  currency,
  defaultRefundAmount,
  canReverify,
  canResolveRefund,
}: AdminPaymentActionsProps) {
  const router = useRouter();
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);

  const [reverifyState, reverifyAction] = useActionState(
    async (prevState: AdminPaymentActionState, formData: FormData) => {
      const nextState = await reverifyAdmissionPaymentAction(
        prevState,
        formData,
      );

      if (nextState.message) {
        if (nextState.success) {
          toast.success(nextState.message);
          router.refresh();
        } else {
          toast.error(nextState.message);
        }
      }

      return nextState;
    },
    initialState,
  );
  const [refundState, refundAction] = useActionState(
    async (prevState: AdminPaymentActionState, formData: FormData) => {
      const nextState = await resolveManualRefundAction(prevState, formData);

      if (nextState.message) {
        if (nextState.success) {
          toast.success(nextState.message);
          setRefundDialogOpen(false);
          router.refresh();
        } else {
          toast.error(nextState.message);
        }
      }

      return nextState;
    },
    initialState,
  );

  void reverifyState;

  if (!canReverify && !canResolveRefund) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {canReverify && (
        <form action={reverifyAction}>
          <input type="hidden" name="applicationId" value={applicationId} />
          <input type="hidden" name="paymentId" value={paymentId} />
          <ReverifySubmitButton />
        </form>
      )}

      {canResolveRefund && (
        <button
          type="button"
          onClick={() => setRefundDialogOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-medium text-warning transition hover:bg-warning/20"
        >
          <CheckCircle2 size={14} />
          Record Manual Refund
        </button>
      )}

      {refundDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`refund-dialog-title-${paymentId}`}
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3
                  id={`refund-dialog-title-${paymentId}`}
                  className="font-semibold text-foreground"
                >
                  Record Manual Refund
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Complete this only after issuing the refund manually in the
                  SSLCOMMERZ merchant panel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundDialogOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close refund dialog"
              >
                <X size={16} />
              </button>
            </div>

            <form action={refundAction} className="space-y-4">
              <input type="hidden" name="applicationId" value={applicationId} />
              <input type="hidden" name="paymentId" value={paymentId} />

              <div>
                <label
                  htmlFor={`refundReference-${paymentId}`}
                  className="mb-1.5 block text-xs font-medium text-foreground"
                >
                  Refund Reference
                </label>
                <input
                  id={`refundReference-${paymentId}`}
                  name="refundReference"
                  type="text"
                  required
                  maxLength={100}
                  placeholder="e.g. SSL-REF-20261231-001"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                {refundState.fieldErrors?.refundReference && (
                  <p className="mt-1 text-xs text-danger">
                    {refundState.fieldErrors.refundReference[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`refundAmount-${paymentId}`}
                  className="mb-1.5 block text-xs font-medium text-foreground"
                >
                  Refund Amount ({currency})
                </label>
                <input
                  id={`refundAmount-${paymentId}`}
                  name="refundAmount"
                  type="text"
                  inputMode="decimal"
                  required
                  defaultValue={defaultRefundAmount}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                {refundState.fieldErrors?.refundAmount && (
                  <p className="mt-1 text-xs text-danger">
                    {refundState.fieldErrors.refundAmount[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`auditNote-${paymentId}`}
                  className="mb-1.5 block text-xs font-medium text-foreground"
                >
                  Audit Note{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <textarea
                  id={`auditNote-${paymentId}`}
                  name="auditNote"
                  rows={2}
                  maxLength={500}
                  placeholder="Optional reference or note from merchant panel..."
                  className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                {refundState.fieldErrors?.auditNote && (
                  <p className="mt-1 text-xs text-danger">
                    {refundState.fieldErrors.auditNote[0]}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRefundDialogOpen(false)}
                  className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  Cancel
                </button>
                <RefundSubmitButton />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
