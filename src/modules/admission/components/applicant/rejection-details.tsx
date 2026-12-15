
import Link from "next/link";

type Props = {
  reason: string | null;
};

export default function RejectionDetails({ reason }: Props) {
  if (!reason) return null;

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-foreground">
        Rejection Reason
      </h2>

      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
        {reason}
      </p>

      <Link
        href="/admission/guidelines"
        className="mt-5 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
      >
        Apply Again
      </Link>
    </section>
  );
}
