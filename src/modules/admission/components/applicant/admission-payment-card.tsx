
import AdmissionPaymentButton from "./admission-payment-button";

type Props = {
  amount: string;
  currency: string;
};

export default function AdmissionPaymentCard({
  amount,
  currency,
}: Props) {
  const formattedAmount = new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-foreground">
        Admission Fee
      </h2>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Amount Due
          </p>

          <p className="mt-1 text-2xl font-semibold text-foreground">
            {formattedAmount}
          </p>
        </div>

        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
          Payment Pending
        </span>
      </div>

      <div className="mt-5">
        <AdmissionPaymentButton />
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Complete the admission fee payment to proceed with your admission.
      </p>
    </section>
  );
}
