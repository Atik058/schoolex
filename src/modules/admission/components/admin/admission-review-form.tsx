
"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Loader2, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

import {
  reviewAdmissionAction,
  type AdminAdmissionActionState,
} from "@/src/modules/admission/actions/admin-admission.actions";

const initialState: AdminAdmissionActionState = {
  success: false,
  message: "",
};

type ReviewDecision = "APPROVE" | "REJECT";

function ConfirmButton({
  decision,
}: {
  decision: ReviewDecision;
}) {
  const { pending } = useFormStatus();

  const isApprove = decision === "APPROVE";

  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
        isApprove
          ? "bg-success hover:opacity-90"
          : "bg-danger hover:opacity-90"
      }`}
    >
      {pending ? (
        <Loader2 size={16} className="animate-spin" />
      ) : isApprove ? (
        <Check size={16} />
      ) : (
        <X size={16} />
      )}

      {pending
        ? "Processing..."
        : isApprove
          ? "Confirm Approval"
          : "Confirm Rejection"}
    </button>
  );
}

export default function AdmissionReviewForm({
  applicationId,
}: {
  applicationId: string;
}) {
  const router = useRouter();

  const [state, formAction] = useActionState(
    reviewAdmissionAction,
    initialState,
  );

  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      setDecision(null);
      setRejectionReason("");
      router.refresh();
    } else {
      toast.error(state.message);
    }
  }, [state, router]);

  function openConfirmation(nextDecision: ReviewDecision) {
    setDecision(nextDecision);
  }

  function closeConfirmation() {
    setDecision(null);
  }

  return (
    <>
      <form action={formAction} className="space-y-4">
        <input
          type="hidden"
          name="applicationId"
          value={applicationId}
        />

        <input
          type="hidden"
          name="decision"
          value={decision ?? ""}
        />

        <div>
          <label
            htmlFor="rejectionReason"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Rejection Reason
            <span className="ml-1 text-muted-foreground">
              (required when rejecting)
            </span>
          </label>

          <textarea
            id="rejectionReason"
            name="rejectionReason"
            value={rejectionReason}
            onChange={(event) =>
              setRejectionReason(event.target.value)
            }
            rows={3}
            maxLength={1000}
            placeholder="Explain why this application is being rejected..."
            className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
          />

          {state.fieldErrors?.rejectionReason && (
            <p className="mt-1 text-xs text-danger">
              {state.fieldErrors.rejectionReason[0]}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => openConfirmation("APPROVE")}
            className="inline-flex items-center gap-2 rounded-lg bg-success px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            <Check size={16} />
            Approve Application
          </button>

          <button
            type="button"
            onClick={() => openConfirmation("REJECT")}
            className="inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            <X size={16} />
            Reject Application
          </button>
        </div>

        {/* Confirmation dialog */}
        {decision && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="review-dialog-title"
              className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl"
            >
              <div className="mb-4 flex items-center gap-3">
                <div
                  className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
                    decision === "APPROVE"
                      ? "bg-success/10 text-success"
                      : "bg-danger/10 text-danger"
                  }`}
                >
                  <AlertTriangle size={22} />
                </div>

                <div>
                  <h3
                    id="review-dialog-title"
                    className="font-semibold text-foreground"
                  >
                    {decision === "APPROVE"
                      ? "Approve Application?"
                      : "Reject Application?"}
                  </h3>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Please confirm your decision.
                  </p>
                </div>
              </div>

              <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
                {decision === "APPROVE"
                  ? "This application will be approved, allowing the applicant to proceed with admission fee payment. You cannot review it again."
                  : "This application will be rejected. The applicant will need to submit a new application if they wish to apply again."}
              </p>

              {decision === "REJECT" && !rejectionReason.trim() && (
                <p className="mb-4 text-sm text-danger">
                  Please provide a rejection reason before continuing.
                </p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeConfirmation}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
                >
                  Cancel
                </button>

                <ConfirmButton decision={decision} />
              </div>
            </div>
          </div>
        )}
      </form>
    </>
  );
}
