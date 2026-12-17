
"use client";

import Link from "next/link";
import { Eye } from "lucide-react";

type AdmissionActionsProps = {
  applicationId: string;
};

export default function AdmissionActions({
  applicationId,
}: AdmissionActionsProps) {
  return (
    <div className="flex items-center justify-end gap-2">
      <Link
        href={`/management/admission/${applicationId}`}
        title="View admission application"
        aria-label="View admission application"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/10 hover:text-primary"
      >
        <Eye className="h-4 w-4" />
      </Link>
    </div>
  );
}
